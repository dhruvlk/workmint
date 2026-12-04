"use server";

import { revalidatePath } from "next/cache";
import { publicClient } from "@/lib/supabase/public";
import { getSiteSettings } from "@/lib/data/public";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/server-env";
import { ConfigError, countLinks, ipHash, isBot, rateLimit, requestMeta, requireServerSecret } from "@/lib/security";
import { sendEmail } from "@/lib/email/resend";
import { confirmEmail, notificationEmail, welcomeEmail } from "@/lib/email/templates";
import { stripTags } from "@/lib/html";
import {
  commentSchema, contactSchema, inquirySchema, looksAutomated, subscribeSchema, zodErrors, type FormState,
} from "@/lib/validation";
import { isEmailConfigured } from "@/lib/server-env";

const genericError: FormState = { ok: false, message: "Something went wrong. Please try again in a moment." };
const rateLimited: FormState = { ok: false, message: "You’re doing that a little too often. Please wait a few minutes." };

function configFailure(e: unknown): FormState {
  if (e instanceof ConfigError) {
    console.error("[config]", e.message);
    return { ok: false, message: "This form isn’t available yet — the site owner needs to finish setup." };
  }
  console.error(e);
  return genericError;
}

async function notifyAdmin(title: string, lines: [string, string][], adminPath: string) {
  if (!serverEnv.adminNotificationEmail) return;
  const settings = await getSiteSettings();
  const mail = notificationEmail({
    siteName: settings.general.site_name, siteUrl: publicEnv.siteUrl, title, lines, adminUrl: `${publicEnv.siteUrl}${adminPath}`,
  });
  await sendEmail({ to: serverEnv.adminNotificationEmail, ...mail });
}

// ---------------------------------------------------------------------------
// Newsletter
// ---------------------------------------------------------------------------
export async function subscribeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = subscribeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: zodErrors(parsed.error) };
  if (looksAutomated(parsed.data)) return { ok: true, message: "Thanks! Please check your inbox." };

  try {
    const secret = requireServerSecret();
    const { ip, userAgent } = await requestMeta();
    if (isBot(userAgent)) return { ok: true, message: "Thanks! Please check your inbox." };
    if (!(await rateLimit(`subscribe:${ipHash(ip)}`, 5, 3600))) return rateLimited;

    const settings = await getSiteSettings();
    if (!settings.newsletter.enabled) return { ok: false, message: "Newsletter sign-ups are currently paused." };

    // Double opt-in only when we can actually deliver the confirmation email.
    const doubleOptIn = settings.newsletter.double_opt_in && isEmailConfigured();
    const { data, error } = await publicClient().rpc("subscribe_email", {
      p_secret: secret,
      p_email: parsed.data.email,
      p_name: parsed.data.name,
      p_source: parsed.data.source,
      p_double_opt_in: doubleOptIn,
      p_consent_text: settings.newsletter.consent_text,
    });
    if (error) throw new Error(error.message);
    const r = data as { state: string; confirm_token?: string; unsubscribe_token?: string };

    if (r.state === "already_active") return { ok: true, message: "You’re already subscribed — thank you for reading!" };

    const site = { siteName: settings.general.site_name, siteUrl: publicEnv.siteUrl };
    const from = settings.newsletter.from_email
      ? `${settings.newsletter.from_name} <${settings.newsletter.from_email}>`
      : undefined;
    if (r.state === "pending" && r.confirm_token) {
      const mail = confirmEmail({ ...site, confirmUrl: `${publicEnv.siteUrl}/newsletter/confirm?token=${r.confirm_token}` });
      const sent = await sendEmail({ to: parsed.data.email, from, ...mail });
      if (!sent.ok) console.error("[newsletter] confirmation email failed:", sent.error);
      return { ok: true, message: "Almost there — check your inbox to confirm your subscription." };
    }
    if (settings.newsletter.welcome_enabled && r.unsubscribe_token) {
      const unsubscribeUrl = `${publicEnv.siteUrl}/newsletter/unsubscribe?token=${r.unsubscribe_token}`;
      const mail = welcomeEmail({ ...site, unsubscribeUrl });
      await sendEmail({
        to: parsed.data.email, from, ...mail,
        headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      });
    }
    return { ok: true, message: "You’re subscribed. Welcome to Workmint!" };
  } catch (e) {
    return configFailure(e);
  }
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------
export async function submitCommentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = commentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check your comment.", errors: zodErrors(parsed.error) };
  if (looksAutomated(parsed.data)) return { ok: true, message: "Thanks! Your comment is awaiting moderation." };

  try {
    const secret = requireServerSecret();
    const { ip, userAgent } = await requestMeta();
    const settings = await getSiteSettings();
    if (!settings.comments.enabled) return { ok: false, message: "Comments are currently closed." };
    if (!(await rateLimit(`comment:${ipHash(ip)}`, 6, 600))) return rateLimited;

    const content = stripTags(parsed.data.content);
    const lower = content.toLowerCase();
    const blocked = settings.comments.blocked_words.some((w) => w && lower.includes(w.toLowerCase()));
    const tooManyLinks = countLinks(content) > settings.comments.max_links;
    const status = blocked || tooManyLinks || isBot(userAgent)
      ? "spam"
      : settings.comments.moderation === "auto_approve" ? "approved" : "pending";

    const { error } = await publicClient().rpc("submit_comment", {
      p_secret: secret,
      p_article_id: parsed.data.article_id,
      p_parent_id: parsed.data.parent_id,
      p_name: stripTags(parsed.data.name),
      p_email: parsed.data.email,
      p_content: content,
      p_ip_hash: ipHash(ip),
      p_user_agent: userAgent,
      p_status: status,
    });
    if (error) {
      if (/closed/.test(error.message)) return { ok: false, message: "Comments are closed for this article." };
      throw new Error(error.message);
    }
    if (status === "approved") {
      revalidatePath("/articles/[slug]", "page");
      return { ok: true, message: "Thanks! Your comment has been published." };
    }
    if (status === "pending") {
      await notifyAdmin("New comment awaiting moderation", [["From", parsed.data.name], ["Comment", content.slice(0, 280)]], "/admin/comments");
    }
    return { ok: true, message: "Thanks! Your comment is awaiting moderation." };
  } catch (e) {
    return configFailure(e);
  }
}

export async function reportCommentAction(commentId: string): Promise<FormState> {
  try {
    const secret = requireServerSecret();
    const { ip } = await requestMeta();
    if (!/^[0-9a-f-]{36}$/i.test(commentId)) return genericError;
    if (!(await rateLimit(`report:${ipHash(ip)}`, 10, 3600))) return rateLimited;
    const { error } = await publicClient().rpc("report_comment", { p_secret: secret, p_comment_id: commentId });
    if (error) throw new Error(error.message);
    return { ok: true, message: "Thanks — our moderators will review this comment." };
  } catch (e) {
    return configFailure(e);
  }
}

// ---------------------------------------------------------------------------
// Contact & pitches
// ---------------------------------------------------------------------------
export async function submitContactAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: zodErrors(parsed.error) };
  if (looksAutomated(parsed.data)) return { ok: true, message: "Thanks — we’ll be in touch soon." };
  try {
    const secret = requireServerSecret();
    const { ip, userAgent } = await requestMeta();
    if (isBot(userAgent)) return { ok: true, message: "Thanks — we’ll be in touch soon." };
    if (!(await rateLimit(`contact:${ipHash(ip)}`, 4, 3600))) return rateLimited;
    const { error } = await publicClient().rpc("submit_contact_message", {
      p_secret: secret,
      p_kind: parsed.data.kind,
      p_name: stripTags(parsed.data.name),
      p_email: parsed.data.email,
      p_subject: stripTags(parsed.data.subject),
      p_message: stripTags(parsed.data.message),
      p_ip_hash: ipHash(ip),
    });
    if (error) throw new Error(error.message);
    await notifyAdmin(parsed.data.kind === "pitch" ? "New writer pitch" : "New contact message",
      [["From", `${parsed.data.name} <${parsed.data.email}>`], ["Subject", parsed.data.subject]], "/admin/messages");
    return { ok: true, message: parsed.data.kind === "pitch" ? "Pitch received — we reply to every pitch within two weeks." : "Thanks — we’ll get back to you within two working days." };
  } catch (e) {
    return configFailure(e);
  }
}

// ---------------------------------------------------------------------------
// Advertiser inquiries
// ---------------------------------------------------------------------------
export async function submitInquiryAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = inquirySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please check the form.", errors: zodErrors(parsed.error) };
  if (looksAutomated(parsed.data)) return { ok: true, message: "Thank you — our partnerships team will be in touch." };
  try {
    const secret = requireServerSecret();
    const { ip, userAgent } = await requestMeta();
    if (isBot(userAgent)) return { ok: true, message: "Thank you — our partnerships team will be in touch." };
    if (!(await rateLimit(`inquiry:${ipHash(ip)}`, 3, 3600))) return rateLimited;
    const d = parsed.data;
    const { error } = await publicClient().rpc("submit_advertiser_inquiry", {
      p_secret: secret,
      p_company: stripTags(d.company_name),
      p_contact: stripTags(d.contact_person),
      p_email: d.email,
      p_phone: d.phone,
      p_website: d.website,
      p_industry: d.industry,
      p_budget: d.budget_range,
      p_campaign_type: d.campaign_type,
      p_message: stripTags(d.message),
      p_ip_hash: ipHash(ip),
    });
    if (error) throw new Error(error.message);
    await notifyAdmin("New advertiser inquiry", [["Company", d.company_name], ["Contact", `${d.contact_person} <${d.email}>`], ["Budget", d.budget_range ?? "—"]], "/admin/inquiries");
    return { ok: true, message: "Thank you — our partnerships team will reply within two working days." };
  } catch (e) {
    return configFailure(e);
  }
}
