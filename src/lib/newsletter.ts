import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { publicClient } from "@/lib/supabase/public";
import { serverEnv, isEmailConfigured } from "@/lib/server-env";
import { publicEnv } from "@/lib/env";
import { sanitizeRichText } from "@/lib/html";
import { emailLayout } from "@/lib/email/templates";
import { sendBatchOnce, type EmailMessage } from "@/lib/email/resend";
import { getSiteSettings } from "@/lib/data/public";
import { BRAND } from "@/lib/brand";

export function signLink(campaignId: string, url: string) {
  return createHmac("sha256", serverEnv.serverSecret || "dev").update(`${campaignId}|${url}`).digest("hex").slice(0, 32);
}

export function verifyLink(campaignId: string, url: string, sig: string) {
  const expected = Buffer.from(signLink(campaignId, url));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function trackLinks(html: string, campaignId: string) {
  return html.replace(/href="(https?:\/\/[^"]+)"/g, (_m, url: string) => {
    const decoded = url.replace(/&amp;/g, "&");
    const href = `${publicEnv.siteUrl}/api/newsletter/click?c=${campaignId}&u=${encodeURIComponent(decoded)}&s=${signLink(campaignId, decoded)}`;
    return `href="${href.replace(/&/g, "&amp;")}"`;
  });
}

interface Campaign { id: string; subject: string; preheader: string | null; content_html: string; sponsor_ad_id: string | null }
interface SponsorAd { headline: string | null; body: string | null; image_url: string | null; cta_label: string | null; advertiser_name: string | null; ad_id: string }

export async function renderCampaign(c: Campaign, sponsor?: SponsorAd | null) {
  const settings = await getSiteSettings();
  let body = sanitizeRichText(c.content_html);
  if (sponsor) {
    const click = `${publicEnv.siteUrl}/api/ads/click?ad=${sponsor.ad_id}&p=newsletter_sponsor`;
    body += `<div style="margin-top:28px;padding:18px;border:1px solid ${BRAND.ice};border-radius:12px;background:${BRAND.white};font-family:Arial,sans-serif">
<p style="margin:0;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:${BRAND.navy}">Sponsored · ${sponsor.advertiser_name ?? ""}</p>
${sponsor.image_url ? `<img src="${sponsor.image_url}" alt="" style="max-width:100%;border-radius:8px;margin-top:10px">` : ""}
${sponsor.headline ? `<p style="margin:10px 0 4px;font-size:16px;color:${BRAND.navy}"><strong>${sponsor.headline}</strong></p>` : ""}
${sponsor.body ? `<p style="margin:0;font-size:14px;color:${BRAND.navy}">${sponsor.body}</p>` : ""}
<p style="margin:10px 0 0"><a href="${click}" rel="sponsored nofollow" style="color:${BRAND.navy}">${sponsor.cta_label ?? "Learn more"} →</a></p></div>`;
  }
  return { settings, body: trackLinks(body, c.id) };
}

/** How long one run may keep sending before it hands the rest back to the queue (Vercel Hobby max is 300 s). */
export const RUN_BUDGET_MS = 240_000;
const BATCH_SIZE = 100;
/** Pause between provider requests (Resend's default rate limit is a few requests per second). */
const BATCH_PAUSE_MS = 600;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Same recipients + same campaign ⇒ same key, so a retried request is never delivered twice. */
export function batchIdempotencyKey(campaignId: string, subscriberIds: string[]) {
  const digest = createHash("sha256").update([...subscriberIds].sort().join(",")).digest("hex").slice(0, 40);
  return `workmint-campaign/${campaignId}/${digest}`;
}

export interface DeliveryResult { sent: number; failed: number; error?: string; complete?: boolean; released?: boolean }

/**
 * Sends one claimed campaign, resumably. Recipients come from a per-campaign ledger
 * (internal.newsletter_deliveries), each batch is recorded as sent/failed straight
 * after the provider answers, and every request carries an idempotency key. A run
 * that stops early (time budget, crash, timeout) is safely continued by the next run.
 */
export async function deliverCampaign(c: Campaign, opts: { deadline?: number } = {}): Promise<DeliveryResult> {
  const secret = serverEnv.serverSecret;
  const db = publicClient();
  if (!isEmailConfigured()) {
    await db.rpc("server_finish_campaign", { p_secret: secret, p_campaign_id: c.id, p_recipients: 0, p_sent: 0, p_failed: 0, p_error: "Email provider not configured (RESEND_API_KEY / EMAIL_FROM)" });
    return { sent: 0, failed: 0, error: "Email provider not configured" };
  }
  const deadline = opts.deadline ?? Date.now() + RUN_BUDGET_MS;

  const prep = await db.rpc("server_prepare_campaign", { p_secret: secret, p_campaign_id: c.id });
  if (prep.error) throw new Error(`prepare failed: ${prep.error.message}`);

  let sponsor: SponsorAd | null = null;
  if (c.sponsor_ad_id) {
    const { data } = await db.rpc("get_ads_for_placements", { p_keys: ["newsletter_sponsor"], p_category_id: null, p_path: null });
    sponsor = ((data ?? []) as SponsorAd[]).find((a) => a.ad_id === c.sponsor_ad_id) ?? null;
  }
  const { settings, body } = await renderCampaign(c, sponsor);
  const from = settings.newsletter.from_email ? `${settings.newsletter.from_name} <${settings.newsletter.from_email}>` : undefined;

  let sent = 0;
  let failed = 0;
  let lastError: string | undefined;
  let exhausted = false;
  while (Date.now() < deadline) {
    const { data, error } = await db.rpc("server_campaign_batch", { p_secret: secret, p_campaign_id: c.id, p_limit: BATCH_SIZE });
    if (error) throw new Error(`batch lookup failed: ${error.message}`);
    const batch = (data ?? []) as { subscriber_id: string; email: string; name: string | null; unsubscribe_token: string }[];
    if (!batch.length) { exhausted = true; break; }
    const messages: EmailMessage[] = batch.map((r) => {
      const unsubscribeUrl = `${publicEnv.siteUrl}/newsletter/unsubscribe?token=${r.unsubscribe_token}`;
      const pixel = `<img src="${publicEnv.siteUrl}/api/newsletter/open?c=${c.id}" width="1" height="1" alt="" style="display:block">`;
      return {
        to: r.email,
        from,
        replyTo: settings.newsletter.reply_to || undefined,
        subject: c.subject,
        html: emailLayout({ siteName: settings.general.site_name, siteUrl: publicEnv.siteUrl, preheader: c.preheader ?? "", body: body + pixel, unsubscribeUrl }),
        headers: {
          "List-Unsubscribe": `<${publicEnv.siteUrl}/api/newsletter/unsubscribe?token=${r.unsubscribe_token}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      };
    });
    const ids = batch.map((r) => r.subscriber_id);
    const res = await sendBatchOnce(messages, batchIdempotencyKey(c.id, ids));
    if (res.ok) sent += ids.length;
    else { failed += ids.length; lastError = res.error; }
    const mark = await db.rpc("server_mark_deliveries", { p_secret: secret, p_campaign_id: c.id, p_subscriber_ids: ids, p_ok: res.ok, p_error: res.ok ? null : res.error });
    if (mark.error) throw new Error(`could not record delivery: ${mark.error.message}`);
    await sleep(BATCH_PAUSE_MS);
  }

  await db.rpc("server_finish_campaign", {
    p_secret: secret, p_campaign_id: c.id, p_recipients: Number(prep.data ?? 0), p_sent: sent, p_failed: failed, p_error: lastError ?? null,
  });
  return { sent, failed, error: lastError, complete: exhausted };
}

/**
 * Picks up every scheduled campaign whose time has come (cron, external scheduler and "Send now").
 * Safe to call concurrently: each campaign is claimed by exactly one run.
 */
export async function processDueCampaigns(opts: { deadline?: number } = {}) {
  if (!isEmailConfigured()) return [] as ({ id: string } & DeliveryResult)[]; // leave campaigns queued until email works
  const deadline = opts.deadline ?? Date.now() + RUN_BUDGET_MS;
  const secret = serverEnv.serverSecret;
  const { data, error } = await publicClient().rpc("server_due_campaigns", { p_secret: secret });
  if (error) throw new Error(error.message);
  const results: ({ id: string } & DeliveryResult)[] = [];
  for (const c of (data ?? []) as Campaign[]) {
    if (Date.now() >= deadline) {
      await publicClient().rpc("server_release_campaign", { p_secret: secret, p_campaign_id: c.id });
      results.push({ id: c.id, sent: 0, failed: 0, released: true });
      continue;
    }
    try {
      results.push({ id: c.id, ...(await deliverCampaign(c, { deadline })) });
    } catch (e) {
      // The lease expires and the next run resumes from the ledger.
      results.push({ id: c.id, sent: 0, failed: 0, error: e instanceof Error ? e.message : "error" });
    }
  }
  return results;
}

/** Scheduled posts: flips due ones to "published" and reports how many changed. */
export async function publishDueArticles() {
  const { data, error } = await publicClient().rpc("server_publish_due_articles", { p_secret: serverEnv.serverSecret });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}
