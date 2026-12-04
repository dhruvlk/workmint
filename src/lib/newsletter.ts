import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { publicClient } from "@/lib/supabase/public";
import { serverEnv, isEmailConfigured } from "@/lib/server-env";
import { publicEnv } from "@/lib/env";
import { sanitizeRichText } from "@/lib/html";
import { emailLayout } from "@/lib/email/templates";
import { sendBatch, type EmailMessage } from "@/lib/email/resend";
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

/** Sends one campaign to all active subscribers via the secret-protected RPCs. */
export async function deliverCampaign(c: Campaign) {
  const secret = serverEnv.serverSecret;
  if (!isEmailConfigured()) {
    await publicClient().rpc("server_finish_campaign", { p_secret: secret, p_campaign_id: c.id, p_recipients: 0, p_sent: 0, p_failed: 0, p_error: "Email provider not configured (RESEND_API_KEY / EMAIL_FROM)" });
    return { sent: 0, failed: 0, error: "Email provider not configured" };
  }
  const { data: recipients, error } = await publicClient().rpc("server_campaign_recipients", { p_secret: secret, p_campaign_id: c.id });
  if (error) throw new Error(error.message);
  let sponsor: SponsorAd | null = null;
  if (c.sponsor_ad_id) {
    const { data } = await publicClient().rpc("get_ads_for_placements", { p_keys: ["newsletter_sponsor"], p_category_id: null, p_path: null });
    sponsor = ((data ?? []) as SponsorAd[]).find((a) => a.ad_id === c.sponsor_ad_id) ?? null;
  }
  const { settings, body } = await renderCampaign(c, sponsor);
  const from = settings.newsletter.from_email ? `${settings.newsletter.from_name} <${settings.newsletter.from_email}>` : undefined;
  const list = (recipients ?? []) as { email: string; name: string | null; unsubscribe_token: string }[];
  const messages: EmailMessage[] = list.map((r) => {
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
  const result = messages.length ? await sendBatch(messages) : { sent: 0, failed: 0 };
  await publicClient().rpc("server_finish_campaign", {
    p_secret: secret, p_campaign_id: c.id, p_recipients: list.length, p_sent: result.sent, p_failed: result.failed,
    p_error: "error" in result ? (result.error ?? null) : null,
  });
  return result;
}

/** Picks up every scheduled campaign whose time has come (cron + "send now"). */
export async function processDueCampaigns() {
  const { data, error } = await publicClient().rpc("server_due_campaigns", { p_secret: serverEnv.serverSecret });
  if (error) throw new Error(error.message);
  const results = [];
  for (const c of (data ?? []) as Campaign[]) results.push({ id: c.id, ...(await deliverCampaign(c)) });
  return results;
}
