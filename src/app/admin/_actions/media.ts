"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAction } from "@/lib/auth";
import { logActivity } from "@/lib/admin/activity";
import { fail, handleError, type ActionResult } from "@/lib/admin/result";

export async function updateMediaAction(id: string, values: { alt_text?: string; caption?: string }): Promise<ActionResult> {
  try {
    const { supabase } = await requireAction("media.upload", "media.manage");
    z.guid().parse(id);
    const { error } = await supabase
      .from("media")
      .update({ alt_text: values.alt_text?.trim().slice(0, 300) || null, caption: values.caption?.trim().slice(0, 500) || null })
      .eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/admin/media");
    return { ok: true, message: "Saved." };
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteMediaAction(id: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("media.upload", "media.manage");
    z.guid().parse(id);
    const { data: row } = await supabase.from("media").select("path,bucket,file_name").eq("id", id).maybeSingle();
    if (!row) return fail("Not found or not permitted.");
    const { error: sErr } = await supabase.storage.from(row.bucket).remove([row.path]);
    if (sErr) throw new Error(sErr.message);
    const { error } = await supabase.from("media").delete().eq("id", id);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "delete", "media", id, `deleted image “${row.file_name}”`);
    revalidatePath("/admin/media");
    return { ok: true, message: "Image deleted. Any article still using it will show a broken image until updated." };
  } catch (e) {
    return handleError(e);
  }
}
