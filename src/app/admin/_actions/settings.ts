"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { can, requireAction, type Role } from "@/lib/auth";
import { logActivity } from "@/lib/admin/activity";
import { fail, handleError, type ActionResult } from "@/lib/admin/result";
import { settingsSchemas, type SettingsKey } from "@/lib/settings";
import { adminAuthClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";

export async function saveSettingsAction(key: string, value: unknown): Promise<ActionResult> {
  try {
    if (!(key in settingsSchemas)) return fail("Unknown settings group.");
    const k = key as SettingsKey;
    const { staff, supabase } = await requireAction(k === "integrations" ? "seo.manage" : "settings.manage");
    if (k === "integrations" && !can(staff, "seo.manage", "settings.manage")) return fail("Permission denied.");
    const parsed = (settingsSchemas[k] as z.ZodType<Record<string, unknown>>).safeParse(value);
    if (!parsed.success) return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
    const { error } = await supabase.from("site_settings").upsert({ key: k, value: parsed.data, updated_by: staff.id, is_public: true });
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "update", "settings", k, `updated ${k} settings`);
    revalidatePath("/", "layout");
    return { ok: true, message: "Settings saved. The live site refreshes within a minute." };
  } catch (e) {
    return handleError(e);
  }
}

const optUrl = z.union([z.literal(""), z.null(), z.string().trim().url()]).transform((v) => v || null);
const seoSchema = z.object({
  site_title: z.string().trim().min(2).max(80),
  title_template: z.string().trim().max(80).refine((v) => v.includes("%s"), "Must contain %s where the page title goes"),
  site_description: z.string().trim().max(300),
  default_keywords: z.array(z.string().trim().max(60)).max(30),
  default_og_image: optUrl,
  canonical_base_url: optUrl,
  home_seo_title: z.string().trim().max(120).nullable().transform((v) => v || null),
  home_meta_description: z.string().trim().max(300).nullable().transform((v) => v || null),
  twitter_handle: z.string().trim().max(30).nullable().transform((v) => (v ? (v.startsWith("@") ? v : `@${v}`) : null)),
  organization_name: z.string().trim().min(2).max(120),
  organization_logo: optUrl,
  google_verification: z.string().trim().max(120).nullable().transform((v) => v || null),
  bing_verification: z.string().trim().max(120).nullable().transform((v) => v || null),
  index_site: z.boolean(),
});

export async function saveSeoAction(value: unknown): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("seo.manage");
    const parsed = seoSchema.safeParse(value);
    if (!parsed.success) return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
    const { error } = await supabase.from("seo_settings").update({ ...parsed.data, updated_by: staff.id }).eq("id", 1);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "update", "seo_settings", "1", "updated global SEO settings");
    revalidatePath("/", "layout");
    revalidatePath("/sitemap.xml");
    revalidatePath("/robots.txt");
    return { ok: true, message: "SEO settings saved." };
  } catch (e) {
    return handleError(e);
  }
}

// ---- users & roles ----------------------------------------------------------------
const ROLES = ["super_admin", "admin", "editor", "author", "marketing_manager"] as const;

export async function setRoleAction(userId: string, role: string, enabled: boolean): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("users.manage");
    z.guid().parse(userId);
    const r = z.enum(ROLES).parse(role) as Role;
    if (userId === staff.id && !enabled && (r === "super_admin" || r === "admin")) return fail("You can’t remove your own admin access.");
    const { error } = await supabase.rpc("set_user_role", { p_user_id: userId, p_role: r, p_enabled: enabled });
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, enabled ? "grant" : "revoke", "user_role", userId, `${enabled ? "granted" : "revoked"} ${r}`);
    revalidatePath("/admin/users");
    return { ok: true, message: `${enabled ? "Granted" : "Revoked"} ${r.replace("_", " ")}.` };
  } catch (e) {
    return handleError(e);
  }
}

export async function inviteUserAction(email: string, role: string, name: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("users.manage");
    const e = z.email().parse(email.trim().toLowerCase());
    const r = z.enum(ROLES).parse(role);
    if (r === "super_admin" && !staff.roles.includes("super_admin")) return fail("Only a Super Admin can invite another Super Admin.");
    const admin = adminAuthClient();
    if (!admin) return fail("Inviting from the dashboard needs SUPABASE_SECRET_KEY. Alternatively, add the user in Supabase → Authentication → Users, then assign a role here.");
    const { data, error } = await admin.inviteUserByEmail(e, { redirectTo: `${publicEnv.siteUrl}/auth/callback?next=/reset-password`, data: { full_name: name.trim().slice(0, 120) } });
    if (error) throw new Error(error.message);
    const { error: roleErr } = await supabase.rpc("set_user_role", { p_user_id: data.user.id, p_role: r, p_enabled: true });
    if (roleErr) throw new Error(roleErr.message);
    await logActivity(supabase, staff, "invite", "user", data.user.id, `invited ${e} as ${r}`);
    revalidatePath("/admin/users");
    return { ok: true, message: `Invitation sent to ${e}.` };
  } catch (err) {
    return handleError(err);
  }
}

export async function updateProfileAction(values: { full_name: string; avatar_url: string | null }): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction();
    const full_name = z.string().trim().min(2).max(120).parse(values.full_name);
    const avatar_url = values.avatar_url && /^(https?:\/\/|\/)/.test(values.avatar_url) ? values.avatar_url : null;
    const { error } = await supabase.from("profiles").update({ full_name, avatar_url }).eq("id", staff.id);
    if (error) throw new Error(error.message);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Profile updated." };
  } catch (e) {
    return handleError(e);
  }
}

export async function removeSampleContentAction(): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("settings.manage");
    if (!staff.roles.includes("super_admin")) return fail("Only a Super Admin can remove sample content.");
    const { data, error } = await supabase.rpc("remove_sample_content");
    if (error) throw new Error(error.message);
    const r = data as Record<string, number>;
    await logActivity(supabase, staff, "delete", "sample_content", null, "removed all sample content", r);
    revalidatePath("/", "layout");
    return { ok: true, message: `Removed ${r.articles} articles, ${r.categories} categories, ${r.tags} tags and ${r.authors} authors.` };
  } catch (e) {
    return handleError(e);
  }
}
