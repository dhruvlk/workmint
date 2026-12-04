"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAction } from "@/lib/auth";
import { logActivity } from "@/lib/admin/activity";
import { fail, handleError, type ActionResult } from "@/lib/admin/result";
import { sanitizeRichText } from "@/lib/html";
import { processDueCampaigns, renderCampaign } from "@/lib/newsletter";
import { publicClient } from "@/lib/supabase/public";
import { sendEmail } from "@/lib/email/resend";
import { emailLayout } from "@/lib/email/templates";
import { isEmailConfigured, serverEnv } from "@/lib/server-env";
import { serverSecretConfigured } from "@/lib/security";
import { publicEnv } from "@/lib/env";

const schema = z.object({
  subject: z.string().trim().min(3, "Subject is required").max(200),
  preheader: z.string().trim().max(200).optional().transform((v) => v || null),
  content_html: z.string().max(400_000).transform(sanitizeRichText),
  sponsor_ad_id: z.union([z.guid(), z.literal(""), z.null()]).optional().transform((v) => v || null),
});

export async function saveCampaignAction(id: string | null, values: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { staff, supabase } = await requireAction("newsletter.manage");
    const parsed = schema.safeParse(values);
    if (!parsed.success) return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
    if (id) {
      z.guid().parse(id);
      const { data: cur } = await supabase.from("newsletter_campaigns").select("status").eq("id", id).single();
      if (cur && ["sending", "sent"].includes(cur.status)) return fail("Sent campaigns can’t be edited. Duplicate it instead.");
      const { error } = await supabase.from("newsletter_campaigns").update(parsed.data).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { data, error } = await supabase.from("newsletter_campaigns").insert({ ...parsed.data, created_by: staff.id }).select("id").single();
      if (error) throw new Error(error.message);
      id = data.id as string;
      await logActivity(supabase, staff, "create", "newsletter_campaign", id, `created newsletter “${parsed.data.subject}”`);
    }
    revalidatePath("/admin/newsletter");
    return { ok: true, message: "Campaign saved.", data: { id: id! } };
  } catch (e) {
    return handleError(e);
  }
}

export async function scheduleCampaignAction(id: string, when: string | null): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("newsletter.manage");
    z.guid().parse(id);
    if (when === null) {
      const { error } = await supabase.from("newsletter_campaigns").update({ status: "draft", scheduled_at: null }).eq("id", id).eq("status", "scheduled");
      if (error) throw new Error(error.message);
      revalidatePath("/admin/newsletter");
      return { ok: true, message: "Schedule cancelled — campaign is a draft again." };
    }
    const d = new Date(when);
    if (Number.isNaN(d.getTime()) || d.getTime() < Date.now() + 60_000) return fail("Pick a time at least one minute in the future.");
    const { error } = await supabase.from("newsletter_campaigns").update({ status: "scheduled", scheduled_at: d.toISOString() }).eq("id", id).in("status", ["draft", "scheduled", "failed"]);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "schedule", "newsletter_campaign", id, `scheduled a newsletter for ${d.toISOString()}`);
    revalidatePath("/admin/newsletter");
    return { ok: true, message: "Scheduled. It will be sent by the newsletter cron job at or after that time." };
  } catch (e) {
    return handleError(e);
  }
}

export async function sendCampaignNowAction(id: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("newsletter.manage");
    z.guid().parse(id);
    if (!isEmailConfigured()) return fail("Email isn’t configured. Add RESEND_API_KEY and EMAIL_FROM first.");
    if (!serverSecretConfigured()) return fail("WORKMINT_SERVER_SECRET is not configured.");
    const { data: queued, error } = await supabase.from("newsletter_campaigns").update({ status: "scheduled", scheduled_at: new Date().toISOString() }).eq("id", id).in("status", ["draft", "scheduled", "failed"]).select("id");
    if (error) throw new Error(error.message);
    if (!queued?.length) return fail("This campaign is already being sent or has been sent.");
    // Resuming a failed campaign: give its failed recipients another try (people already reached are never re-sent).
    await publicClient().rpc("server_reset_failed_deliveries", { p_secret: serverEnv.serverSecret, p_campaign_id: id });
    const results = await processDueCampaigns();
    const mine = results.find((r) => r.id === id);
    await logActivity(supabase, staff, "send", "newsletter_campaign", id, `sent a newsletter to ${mine?.sent ?? 0} subscribers`);
    revalidatePath("/admin/newsletter");
    if (!mine) return fail("The campaign wasn’t picked up — refresh and check its status.");
    if (mine.failed && !mine.sent) return fail(`Sending failed: ${mine.error ?? "unknown error"}. It will be retried automatically.`);
    const more = mine.complete ? "" : " The rest will go out on the next scheduled run.";
    return { ok: true, message: `Sent to ${mine.sent} subscriber(s)${mine.failed ? `, ${mine.failed} failed (retried automatically)` : ""}.${more}` };
  } catch (e) {
    return handleError(e);
  }
}

export async function sendTestAction(id: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("newsletter.manage");
    z.guid().parse(id);
    if (!isEmailConfigured()) return fail("Email isn’t configured. Add RESEND_API_KEY and EMAIL_FROM first.");
    const { data: c } = await supabase.from("newsletter_campaigns").select("id,subject,preheader,content_html,sponsor_ad_id").eq("id", id).single();
    if (!c) return fail("Campaign not found.");
    const { settings, body } = await renderCampaign(c);
    const res = await sendEmail({
      to: staff.email,
      subject: `[TEST] ${c.subject}`,
      html: emailLayout({ siteName: settings.general.site_name, siteUrl: publicEnv.siteUrl, preheader: c.preheader ?? "", body, unsubscribeUrl: `${publicEnv.siteUrl}/newsletter/unsubscribe` }),
    });
    return res.ok ? { ok: true, message: `Test sent to ${staff.email}.` } : fail(res.error);
  } catch (e) {
    return handleError(e);
  }
}

export async function duplicateCampaignAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const { staff, supabase } = await requireAction("newsletter.manage");
    z.guid().parse(id);
    const { data: c } = await supabase.from("newsletter_campaigns").select("subject,preheader,content_html,sponsor_ad_id").eq("id", id).single();
    if (!c) return fail("Not found.");
    const { data, error } = await supabase.from("newsletter_campaigns").insert({ ...c, subject: `${c.subject} (copy)`, created_by: staff.id }).select("id").single();
    if (error) throw new Error(error.message);
    revalidatePath("/admin/newsletter");
    return { ok: true, message: "Duplicated.", data: { id: data.id } };
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteCampaignAction(id: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("newsletter.manage");
    z.guid().parse(id);
    const { error } = await supabase.from("newsletter_campaigns").delete().eq("id", id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "delete", "newsletter_campaign", id, "deleted a newsletter campaign");
    revalidatePath("/admin/newsletter");
    return { ok: true, message: "Campaign deleted." };
  } catch (e) {
    return handleError(e);
  }
}

// Exposed for completeness: re-deliver a failed campaign directly.
export async function retryCampaignAction(id: string): Promise<ActionResult> {
  try {
    await requireAction("newsletter.manage");
    z.guid().parse(id);
    const { supabase } = await requireAction("newsletter.manage");
    const { data: c } = await supabase.from("newsletter_campaigns").select("id,status").eq("id", id).single();
    if (!c || c.status !== "failed") return fail("Only failed campaigns can be retried.");
    return sendCampaignNowAction(id);
  } catch (e) {
    return handleError(e);
  }
}
