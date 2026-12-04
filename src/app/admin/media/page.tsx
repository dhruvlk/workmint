import { requirePage, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { MediaLibrary } from "@/components/admin/media-library";
import { FilterBar } from "@/components/admin/filter-bar";
import { Pagination, parsePage } from "@/components/site/pagination";

export const metadata = { title: "Media library" };
const PER = 48;

export default async function MediaAdmin({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const staff = await requirePage("media.upload", "media.manage");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const supabase = await createClient();
  let q = supabase.from("media").select("id,url,file_name,alt_text,caption,width,height,size_bytes,mime_type,created_at,uploaded_by", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.q) q = q.ilike("file_name", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data, count } = await q.range((page - 1) * PER, page * PER - 1);
  return (
    <>
      <AdminPageTitle title="Media library" description="Images stored in Supabase Storage. JPEG, PNG, WebP, AVIF or GIF up to 5 MB — file type is verified from the file contents." />
      <FilterBar placeholder="Search file names" />
      <MediaLibrary items={data ?? []} canManageAll={can(staff, "media.manage")} userId={staff.id} />
      <Pagination page={page} totalPages={Math.ceil((count ?? 0) / PER)} hrefFor={(p) => `/admin/media?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), page: String(p) })}`} />
    </>
  );
}
