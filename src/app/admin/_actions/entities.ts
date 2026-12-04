"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAction } from "@/lib/auth";
import { ENTITIES } from "@/lib/admin/schemas";
import type { EntityKey } from "@/lib/admin/fields";
import { logActivity } from "@/lib/admin/activity";
import { fail, handleError, type ActionResult } from "@/lib/admin/result";

const entityKey = z.enum(Object.keys(ENTITIES) as [EntityKey, ...EntityKey[]]);
const id = z.guid();

function revalidate(paths: string[], listPath: string) {
  revalidatePath(listPath);
  // Public pages are ISR-cached; anything that affects them refreshes the whole site tree.
  if (paths.length) revalidatePath("/", "layout");
}

export async function saveEntityAction(entity: string, rawId: string | null, values: Record<string, unknown>): Promise<ActionResult<{ id: string }>> {
  try {
    const key = entityKey.parse(entity);
    const cfg = ENTITIES[key];
    const { staff, supabase } = await requireAction(cfg.permission);
    const parsed = cfg.schema.safeParse(values);
    if (!parsed.success) return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
    const data = { ...parsed.data } as Record<string, unknown>;
    const placementIds = data.placement_ids as string[] | undefined;
    for (const v of cfg.virtual ?? []) delete data[v];
    if (key === "advertisements" && !rawId) data.campaign_id = (parsed.data as { campaign_id: string | null }).campaign_id;

    let savedId = rawId;
    if (rawId) {
      id.parse(rawId);
      const { error } = await supabase.from(cfg.table).update(data).eq("id", rawId);
      if (error) throw new Error(error.message);
    } else {
      const { data: row, error } = await supabase.from(cfg.table).insert(data).select("id").single();
      if (error) throw new Error(error.message);
      savedId = row.id as string;
    }

    if (key === "advertisements" && savedId && placementIds) {
      const { error: delErr } = await supabase.from("ad_assignments").delete().eq("advertisement_id", savedId);
      if (delErr) throw new Error(delErr.message);
      if (placementIds.length) {
        const { error: insErr } = await supabase.from("ad_assignments").insert(placementIds.map((p) => ({ advertisement_id: savedId, placement_id: p })));
        if (insErr) throw new Error(insErr.message);
      }
    }

    const title = String(data[cfg.titleField] ?? "");
    await logActivity(supabase, staff, rawId ? "update" : "create", key, savedId, `${rawId ? "updated" : "created"} ${cfg.label} “${title}”`);
    revalidate(cfg.revalidate, cfg.listPath);
    return { ok: true, message: `${cfg.label[0].toUpperCase()}${cfg.label.slice(1)} saved.`, data: { id: savedId! } };
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteEntityAction(entity: string, rawId: string): Promise<ActionResult> {
  try {
    const key = entityKey.parse(entity);
    const cfg = ENTITIES[key];
    const { staff, supabase } = await requireAction(cfg.permission);
    id.parse(rawId);
    const { data: before } = await supabase.from(cfg.table).select(cfg.titleField).eq("id", rawId).maybeSingle();
    const { error, count } = await supabase.from(cfg.table).delete({ count: "exact" }).eq("id", rawId);
    if (error) throw new Error(error.message);
    if (!count) return fail("Nothing was deleted — it may already be gone, or you lack permission.");
    await logActivity(supabase, staff, "delete", key, rawId, `deleted ${cfg.label} “${String((before as Record<string, unknown> | null)?.[cfg.titleField] ?? rawId)}”`);
    revalidate(cfg.revalidate, cfg.listPath);
    return { ok: true, message: "Deleted." };
  } catch (e) {
    return handleError(e);
  }
}

const TOGGLABLE: Partial<Record<EntityKey, string[]>> = {
  categories: ["status"],
  authors: ["is_featured", "status"],
  navigation_items: ["is_active"],
  ad_placements: ["is_active"],
  advertisements: ["is_active"],
  pages: ["status"],
};

export async function setFieldAction(entity: string, rawId: string, field: string, value: boolean | string): Promise<ActionResult> {
  try {
    const key = entityKey.parse(entity);
    const cfg = ENTITIES[key];
    if (!TOGGLABLE[key]?.includes(field)) return fail("That field can’t be changed here.");
    const { staff, supabase } = await requireAction(cfg.permission);
    id.parse(rawId);
    if (field === "status" && typeof value === "string" && !["active", "inactive", "draft", "published"].includes(value)) return fail("Invalid status.");
    const { error } = await supabase.from(cfg.table).update({ [field]: value }).eq("id", rawId);
    if (error) throw new Error(error.message);
    await logActivity(supabase, staff, "update", key, rawId, `set ${field} to ${String(value)} on a ${cfg.label}`);
    revalidate(cfg.revalidate, cfg.listPath);
    return { ok: true, message: "Updated." };
  } catch (e) {
    return handleError(e);
  }
}

export async function moveEntityAction(entity: "categories" | "navigation_items", rawId: string, direction: "up" | "down"): Promise<ActionResult> {
  try {
    const key = entityKey.parse(entity) as "categories" | "navigation_items";
    const cfg = ENTITIES[key];
    const { staff, supabase } = await requireAction(cfg.permission);
    id.parse(rawId);
    const { data: row } = await supabase.from(cfg.table).select("*").eq("id", rawId).single();
    if (!row) return fail("Not found.");
    let q = supabase.from(cfg.table).select("id,sort_order").order("sort_order").order("id");
    if (key === "navigation_items") q = q.eq("location", row.location);
    const { data: siblings } = await q;
    const list = (siblings ?? []) as { id: string; sort_order: number }[];
    const idx = list.findIndex((s) => s.id === rawId);
    const swap = direction === "up" ? idx - 1 : idx + 1;
    if (idx < 0 || swap < 0 || swap >= list.length) return { ok: true, message: "Already at the edge." };
    [list[idx], list[swap]] = [list[swap], list[idx]];
    // Re-number sequentially so ties never get stuck.
    for (let i = 0; i < list.length; i++) {
      const { error } = await supabase.from(cfg.table).update({ sort_order: i * 10 }).eq("id", list[i].id);
      if (error) throw new Error(error.message);
    }
    await logActivity(supabase, staff, "reorder", key, rawId, `reordered a ${cfg.label}`);
    revalidate(cfg.revalidate, cfg.listPath);
    return { ok: true, message: "Order updated." };
  } catch (e) {
    return handleError(e);
  }
}
