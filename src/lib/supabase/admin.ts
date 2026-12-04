import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/server-env";

/**
 * Optional privileged client.  Only used for Auth admin operations (inviting
 * users).  Returns null when SUPABASE_SECRET_KEY is not configured.
 */
export function adminAuthClient() {
  if (!serverEnv.supabaseSecretKey || !publicEnv.supabaseUrl) return null;
  return createClient(publicEnv.supabaseUrl, serverEnv.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin;
}
