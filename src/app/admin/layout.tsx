import type { Metadata } from "next";
import { Suspense } from "react";
import { requirePage, can } from "@/lib/auth";
import { ADMIN_NAV } from "@/components/admin/nav-config";
import { AdminSidebar } from "@/components/admin/sidebar";
import { AdminTopbar } from "@/components/admin/topbar";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Workmint Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requirePage("dashboard.view");
  const groups = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(staff, ...i.perms)) })).filter((g) => g.items.length);

  // Real pending counts for sidebar badges (only those the user can see).
  const supabase = await createClient();
  const badges: Record<string, number> = {};
  const counts = await Promise.all([
    can(staff, "comments.moderate") ? supabase.from("comments").select("id", { count: "exact", head: true }).eq("status", "pending") : null,
    can(staff, "advertisers.manage") ? supabase.from("advertiser_inquiries").select("id", { count: "exact", head: true }).eq("status", "new") : null,
    can(staff, "contact.manage") ? supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new") : null,
  ]);
  if (counts[0]?.count) badges["/admin/comments"] = counts[0].count;
  if (counts[1]?.count) badges["/admin/inquiries"] = counts[1].count;
  if (counts[2]?.count) badges["/admin/messages"] = counts[2].count;

  return (
    <div className="min-h-dvh bg-bg">
      <Suspense fallback={null}><AdminSidebar groups={groups} badges={badges} /></Suspense>
      <div className="lg:pl-[16rem]">
        <AdminTopbar staff={staff} />
        <main id="main" className="mx-auto max-w-[1400px] px-4 pb-20 pt-6 sm:px-6 lg:px-10 lg:pt-8">{children}</main>
      </div>
    </div>
  );
}
