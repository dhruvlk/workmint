"use server";

import { publicClient } from "@/lib/supabase/public";
import { getSiteSettings } from "@/lib/data/public";
import { publicEnv } from "@/lib/env";
import { sendEmail } from "@/lib/email/resend";
import { welcomeEmail } from "@/lib/email/templates";
import type { FormState } from "@/lib/validation";

const tokenOk = (t: unknown): t is string => typeof t === "string" && /^[a-f0-9]{32,96}$/.test(t);

export async function confirmSubscriptionAction(_p: FormState, fd: FormData): Promise<FormState> {
  const token = fd.get("token");
  if (!tokenOk(token)) return { ok: false, message: "This confirmation link is invalid." };
  const { data, error } = await publicClient().rpc("confirm_subscription", { p_token: token });
  const r = data as { ok: boolean; email?: string; unsubscribe_token?: string } | null;
  if (error || !r?.ok) return { ok: false, message: "This link has expired or was already used." };
  const settings = await getSiteSettings();
  if (settings.newsletter.welcome_enabled && r.email && r.unsubscribe_token) {
    const unsubscribeUrl = `${publicEnv.siteUrl}/newsletter/unsubscribe?token=${r.unsubscribe_token}`;
    await sendEmail({
      to: r.email,
      from: settings.newsletter.from_email ? `${settings.newsletter.from_name} <${settings.newsletter.from_email}>` : undefined,
      ...welcomeEmail({ siteName: settings.general.site_name, siteUrl: publicEnv.siteUrl, unsubscribeUrl }),
      headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
  }
  return { ok: true, message: "You’re confirmed! Welcome to the newsletter." };
}

export async function unsubscribeAction(_p: FormState, fd: FormData): Promise<FormState> {
  const token = fd.get("token");
  if (!tokenOk(token)) return { ok: false, message: "This unsubscribe link is invalid." };
  const { data, error } = await publicClient().rpc("unsubscribe_email", { p_token: token });
  const r = data as { ok: boolean } | null;
  if (error || !r?.ok) return { ok: false, message: "We couldn’t find that subscription. You may already be unsubscribed." };
  return { ok: true, message: "You’ve been unsubscribed. We’re sorry to see you go." };
}
