"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAction } from "@/lib/auth";
import { logActivity } from "@/lib/admin/activity";
import { fail, handleError, type ActionResult } from "@/lib/admin/result";
import { stripTags } from "@/lib/html";

const uuid = z.guid();

// ---- advertiser inquiries ------------------------------------------------------
export async function updateInquiryAction(id: string, patch: { status?: string; admin_notes?: string }): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("advertisers.manage");
    uuid.parse(id);
    const data: Record<string, unknown> = {};
    if (patch.status) data.status = z.enum(["new", "reviewing", "approved", "rejected", "converted"]).parse(patch.status);
    if (patch.admin_notes !== undefined) data.admin_notes = patch.admin_notes.slice(0, 8000) || null;
    const { error } = await supabase.from("advertiser_inquiries").update(data).eq("id", id);
    if (error) throw new Error(error.message);
    if (patch.status) await logActivity(supabase, staff, "update", "advertiser_inquiry", id, `marked an inquiry as ${patch.status}`);
    revalidatePath("/admin/inquiries");
    return { ok: true, message: "Inquiry updated." };
  } catch (e) {
    return handleError(e);
  }
}

export async function convertInquiryAction(id: string): Promise<ActionResult<{ advertiserId: string }>> {
  try {
    const { staff, supabase } = await requireAction("advertisers.manage");
    uuid.parse(id);
    const { data, error } = await supabase.rpc("convert_inquiry_to_advertiser", { p_inquiry_id: id });
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "convert", "advertiser_inquiry", id, "converted an inquiry into an advertiser");
    revalidatePath("/admin/inquiries");
    revalidatePath("/admin/advertisers");
    return { ok: true, message: "Advertiser created from inquiry.", data: { advertiserId: data as string } };
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteInquiryAction(id: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("advertisers.manage");
    uuid.parse(id);
    const { error } = await supabase.from("advertiser_inquiries").delete().eq("id", id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "delete", "advertiser_inquiry", id, "deleted an advertiser inquiry");
    revalidatePath("/admin/inquiries");
    return { ok: true, message: "Inquiry deleted." };
  } catch (e) {
    return handleError(e);
  }
}

// ---- contact messages ------------------------------------------------------------
export async function setMessageStatusAction(id: string, status: string): Promise<ActionResult> {
  try {
    const { supabase } = await requireAction("contact.manage");
    uuid.parse(id);
    const { error } = await supabase.from("contact_messages").update({ status: z.enum(["new", "read", "replied", "archived"]).parse(status) }).eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/admin/messages");
    return { ok: true, message: "Updated." };
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteMessageAction(id: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("contact.manage");
    uuid.parse(id);
    const { error } = await supabase.from("contact_messages").delete().eq("id", id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "delete", "contact_message", id, "deleted a contact message");
    revalidatePath("/admin/messages");
    return { ok: true, message: "Message deleted." };
  } catch (e) {
    return handleError(e);
  }
}

// ---- comments --------------------------------------------------------------------
export async function moderateCommentsAction(ids: string[], status: "approved" | "rejected" | "spam" | "pending"): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("comments.moderate");
    const list = z.array(uuid).min(1).max(200).parse(ids);
    z.enum(["approved", "rejected", "spam", "pending"]).parse(status);
    const { error } = await supabase.from("comments").update({ status, ...(status === "approved" ? { report_count: 0 } : {}) }).in("id", list);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "moderate", "comment", list.length === 1 ? list[0] : null, `marked ${list.length} comment(s) as ${status}`);
    revalidatePath("/admin/comments");
    revalidatePath("/articles/[slug]", "page");
    return { ok: true, message: `${list.length} comment${list.length === 1 ? "" : "s"} ${status}.` };
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteCommentsAction(ids: string[]): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("comments.moderate");
    const list = z.array(uuid).min(1).max(200).parse(ids);
    const { error } = await supabase.from("comments").delete().in("id", list);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "delete", "comment", null, `deleted ${list.length} comment(s)`);
    revalidatePath("/admin/comments");
    revalidatePath("/articles/[slug]", "page");
    return { ok: true, message: "Deleted." };
  } catch (e) {
    return handleError(e);
  }
}

export async function replyToCommentAction(parentId: string, content: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("comments.moderate");
    uuid.parse(parentId);
    const text = stripTags(content).trim();
    if (text.length < 2) return fail("Write a reply first.");
    const { data: parent } = await supabase.from("comments").select("article_id,parent_id").eq("id", parentId).single();
    if (!parent) return fail("Comment not found.");
    const { error } = await supabase.from("comments").insert({
      article_id: parent.article_id,
      parent_id: parent.parent_id ?? parentId, // replies stay one level deep
      author_name: staff.name,
      author_email: staff.email,
      content: text.slice(0, 5000),
      status: "approved",
      is_staff_reply: true,
      user_id: staff.id,
    });
    if (error) throw new Error(error.message);
    await supabase.from("comments").update({ status: "approved" }).eq("id", parentId).eq("status", "pending");
    await logActivity(supabase, staff, "reply", "comment", parentId, "replied to a comment");
    revalidatePath("/admin/comments");
    revalidatePath("/articles/[slug]", "page");
    return { ok: true, message: "Reply published." };
  } catch (e) {
    return handleError(e);
  }
}

// ---- subscribers ---------------------------------------------------------------------
export async function setSubscriberStatusAction(id: string, status: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("subscribers.manage");
    uuid.parse(id);
    const s = z.enum(["active", "unsubscribed", "bounced", "pending"]).parse(status);
    const { error } = await supabase.from("subscribers").update({ status: s, ...(s === "unsubscribed" ? { unsubscribed_at: new Date().toISOString() } : {}) }).eq("id", id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "update", "subscriber", id, `set a subscriber to ${s}`);
    revalidatePath("/admin/subscribers");
    return { ok: true, message: "Subscriber updated." };
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteSubscriberAction(id: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("subscribers.manage");
    uuid.parse(id);
    const { error } = await supabase.from("subscribers").delete().eq("id", id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "delete", "subscriber", id, "permanently deleted a subscriber (erasure request)");
    revalidatePath("/admin/subscribers");
    return { ok: true, message: "Subscriber permanently deleted." };
  } catch (e) {
    return handleError(e);
  }
}
