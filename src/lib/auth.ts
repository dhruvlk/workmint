import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export const PERMISSIONS = [
  "dashboard.view", "articles.create", "articles.edit_own", "articles.edit_any", "articles.publish", "articles.delete",
  "categories.manage", "tags.manage", "authors.manage", "media.upload", "media.manage", "comments.moderate",
  "subscribers.manage", "newsletter.manage", "ads.manage", "advertisers.manage", "sponsored.manage", "seo.manage",
  "settings.manage", "navigation.manage", "pages.manage", "users.manage", "analytics.view", "contact.manage", "activity.view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];
export type Role = "super_admin" | "admin" | "editor" | "author" | "marketing_manager";

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  editor: "Editor",
  author: "Author",
  marketing_manager: "Marketing Manager",
};

export interface Staff {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  roles: Role[];
  permissions: Set<Permission>;
}

/**
 * Resolves the signed-in staff member from the verified session.  Roles and
 * permissions always come from the database — never from client state.
 */
export const getStaff = cache(async (): Promise<Staff | null> => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return null;
  const [{ data: roles }, { data: perms }, { data: profile }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", user.id),
    supabase.rpc("my_permissions"),
    supabase.from("profiles").select("full_name,avatar_url,email").eq("id", user.id).maybeSingle(),
  ]);
  const roleList = (roles ?? []).map((r) => r.role as Role);
  if (!roleList.length) return null;
  return {
    id: user.id,
    email: user.email ?? profile?.email ?? "",
    name: profile?.full_name || user.email?.split("@")[0] || "Staff",
    avatarUrl: profile?.avatar_url ?? null,
    roles: roleList,
    permissions: new Set(((perms ?? []) as string[]).filter((p): p is Permission => (PERMISSIONS as readonly string[]).includes(p))),
  };
});

export function can(staff: Staff | null, ...perms: Permission[]) {
  return !!staff && perms.some((p) => staff.permissions.has(p));
}

/** Page guard: redirects to login or to the dashboard with an access notice. */
export async function requirePage(...perms: Permission[]) {
  const staff = await getStaff();
  if (!staff) redirect("/login?error=no-access");
  if (perms.length && !can(staff, ...perms)) redirect("/admin?denied=1");
  return staff;
}

export class AuthError extends Error {
  constructor(message = "You don’t have permission to do that.") {
    super(message);
  }
}

/** Action guard: returns the session client + staff, or throws AuthError. */
export async function requireAction(...perms: Permission[]) {
  const staff = await getStaff();
  if (!staff) throw new AuthError("Your session has expired. Please sign in again.");
  if (perms.length && !can(staff, ...perms)) throw new AuthError();
  const supabase = await createClient();
  return { staff, supabase };
}
