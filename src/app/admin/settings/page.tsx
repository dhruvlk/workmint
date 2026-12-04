import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseSettings } from "@/lib/settings";
import { AdminPageTitle } from "@/components/admin/page-title";
import { HomepageSectionsForm, SettingsForm } from "@/components/admin/settings-forms";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const metadata = { title: "Settings" };
const TABS = [["general", "General"], ["hero", "Hero"], ["homepage", "Homepage"], ["social", "Social"], ["footer", "Footer"], ["comments", "Comments"], ["newsletter", "Newsletter"], ["sponsored", "Sponsored"]] as const;

export default async function SettingsAdmin({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePage("settings.manage");
  const { tab } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("site_settings").select("key,value");
  const s = parseSettings(data as { key: string; value: unknown }[]);
  return (
    <>
      <AdminPageTitle title="Settings" description="Everything that shapes the public site — no code changes needed." />
      <Tabs defaultValue={TABS.some(([k]) => k === tab) ? tab : "general"}>
        <TabsList>{TABS.map(([k, l]) => <TabsTrigger key={k} value={k}>{l}</TabsTrigger>)}</TabsList>
        {TABS.map(([k]) => (
          <TabsContent key={k} value={k}>
            {k === "homepage" ? <HomepageSectionsForm initial={s.homepage.sections} /> : <SettingsForm group={k} initial={s[k] as Record<string, unknown>} />}
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}
