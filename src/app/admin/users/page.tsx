import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { adminAuthClient } from "@/lib/supabase/admin";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { InviteUser, RoleToggles } from "@/components/admin/user-admin";
import { AuthorAvatar } from "@/components/site/article-cards";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Users & roles" };

const MATRIX = [
  ["Super Admin", "Everything, including granting Super Admin and removing sample content."],
  ["Admin", "All site operations and user management (except Super Admin grants)."],
  ["Editor", "Write, edit and publish any article; categories, tags, authors, media, comments, pages."],
  ["Author", "Write and edit their own drafts and upload images. Cannot publish."],
  ["Marketing Manager", "Ads, campaigns, advertisers, sponsored content, SEO, subscribers, newsletter, analytics."],
];

export default async function UsersAdmin() {
  const staff = await requirePage("users.manage");
  const supabase = await createClient();
  const [{ data: profiles }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("id,full_name,email,avatar_url,created_at").order("created_at"),
    supabase.from("user_roles").select("user_id,role"),
  ]);
  const byUser = new Map<string, string[]>();
  for (const r of roles ?? []) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.role]);
  const isSuper = staff.roles.includes("super_admin");
  return (
    <>
      <AdminPageTitle title="Users & roles" description="Permissions are enforced by Postgres row-level security, not just the interface." actions={<InviteUser canGrantSuper={isSuper} enabled={Boolean(adminAuthClient())} />} />
      <DataTable head={["User", "Joined", "Roles"]} empty={!profiles?.length && <TableEmpty>No users.</TableEmpty>}>
        {(profiles ?? []).map((p) => (
          <tr key={p.id}>
            <Td>
              <div className="flex items-center gap-3">
                <AuthorAvatar src={p.avatar_url} name={p.full_name ?? p.email ?? "?"} size={34} />
                <div><p className="font-medium text-ink">{p.full_name ?? "—"} {p.id === staff.id && <span className="text-xs text-subtle">(you)</span>}</p><p className="text-xs text-muted">{p.email}</p></div>
              </div>
            </Td>
            <Td className="text-xs text-muted">{formatDate(p.created_at)}</Td>
            <Td><RoleToggles userId={p.id} roles={byUser.get(p.id) ?? []} canGrantSuper={isSuper} /></Td>
          </tr>
        ))}
      </DataTable>
      <section className="mt-10 max-w-3xl">
        <h2 className="mb-3 text-sm font-semibold text-ink">What each role can do</h2>
        <dl className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
          {MATRIX.map(([r, d]) => <div key={r} className="grid gap-1 p-4 sm:grid-cols-[180px_1fr]"><dt className="text-sm font-medium text-ink">{r}</dt><dd className="text-sm text-muted">{d}</dd></div>)}
        </dl>
        <p className="mt-3 text-xs text-muted">Users with no role can sign in but cannot access the dashboard. Disable public sign-ups in Supabase Auth settings.</p>
      </section>
    </>
  );
}
