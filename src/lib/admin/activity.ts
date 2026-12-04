import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Staff } from "@/lib/auth";

export async function logActivity(
  supabase: SupabaseClient,
  staff: Staff,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  details: Record<string, unknown> = {},
) {
  const { error } = await supabase.from("activity_logs").insert({
    actor_id: staff.id, action, entity_type: entityType, entity_id: entityId, summary: summary.slice(0, 300), details,
  });
  if (error) console.error("[activity]", error.message);
}
