import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseSettings } from "@/lib/settings";
import { AdminPageTitle } from "@/components/admin/page-title";
import { SeoForm, SettingsForm } from "@/components/admin/settings-forms";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";

export const metadata = { title: "SEO & marketing" };

export default async function SeoAdmin({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  await requirePage("seo.manage");
  const supabase = await createClient();
  const [{ data: seo }, { data: settings }, { data: issues }] = await Promise.all([
    supabase.from("seo_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("site_settings").select("key,value").eq("key", "integrations"),
    supabase.from("articles").select("id,title,meta_description,cover_image_alt,focus_keyword,robots_index").eq("status", "published").order("published_at", { ascending: false }).limit(300),
  ]);
  const integrations = parseSettings(settings as { key: string; value: unknown }[]).integrations;
  const audit = (issues ?? [])
    .map((a) => ({ ...a, problems: [!a.meta_description && "No meta description", !a.focus_keyword && "No focus keyword", !a.cover_image_alt && "Cover image has no alt text", !a.robots_index && "Set to noindex"].filter(Boolean) as string[] }))
    .filter((a) => a.problems.length);
  return (
    <>
      <AdminPageTitle title="SEO & marketing" description="Global search settings, verification codes and marketing integrations. Article-level fields override these defaults." />
      <Tabs defaultValue={tab === "integrations" || tab === "audit" ? tab : "seo"}>
        <TabsList>
          <TabsTrigger value="seo">Global SEO</TabsTrigger>
          <TabsTrigger value="integrations">Analytics & ads</TabsTrigger>
          <TabsTrigger value="audit">Content audit {audit.length ? `(${audit.length})` : ""}</TabsTrigger>
        </TabsList>
        <TabsContent value="seo">{seo ? <SeoForm initial={seo} /> : <p className="text-sm text-muted">SEO settings row missing — run the migrations.</p>}</TabsContent>
        <TabsContent value="integrations">
          <p className="mb-4 max-w-3xl text-sm text-muted">These IDs are public by nature (they appear in page source). Scripts load only after visitors grant the matching consent, and nothing loads for empty fields. Secret API keys never belong here.</p>
          <SettingsForm group="integrations" initial={integrations} />
        </TabsContent>
        <TabsContent value="audit">
          <DataTable head={["Published article", "Issues"]} empty={!audit.length && <TableEmpty>All published articles pass the basic SEO audit.</TableEmpty>}>
            {audit.map((a) => (
              <tr key={a.id}>
                <Td><Link href={`/admin/articles/${a.id}`} className="font-medium text-ink hover:text-brand">{a.title}</Link></Td>
                <Td><ul className="space-y-0.5">{a.problems.map((p) => <li key={p} className="flex items-center gap-1.5 text-xs text-warning"><AlertCircle className="size-3.5" /> {p}</li>)}</ul></Td>
              </tr>
            ))}
          </DataTable>
        </TabsContent>
      </Tabs>
    </>
  );
}
