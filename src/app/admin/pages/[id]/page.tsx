import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS, pickInitial } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { EntityForm } from "@/components/admin/entity-form";

export default async function PageEditor({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("pages.manage");
  const { id } = await params;
  const isNew = id === "new";
  let row: Record<string, unknown> | null = null;
  if (!isNew) {
    const supabase = await createClient();
    const { data } = await supabase.from("pages").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    row = data;
  }
  const fields = row?.is_system ? FIELDS.pages.map((f) => (f.name === "slug" ? { ...f, hint: "System page — changing the slug will break built-in links." } : f)) : FIELDS.pages;
  return (
    <>
      <AdminPageTitle title={isNew ? "New page" : `Edit: ${String(row?.title)}`} description={isNew ? undefined : `Public URL: /${String(row?.slug)}`} />
      <div className="max-w-4xl">
        <EntityForm entity="pages" id={isNew ? null : id} fields={fields} initial={pickInitial(FIELDS.pages, row, { status: "published", robots_index: true, show_in_sitemap: true, content_html: "" })} redirectTo="/admin/pages" />
      </div>
    </>
  );
}
