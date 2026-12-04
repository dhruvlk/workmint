import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { HeaderShell } from "@/components/site/header-shell";
import { NavLinks } from "@/components/site/nav-links";
import { MobileNav } from "@/components/site/mobile-nav";
import { SearchDialog } from "@/components/site/search-dialog";
import { ThemeSwitcher } from "@/components/site/theme-switcher";
import { getCategories, getNavigation, getSiteSettings } from "@/lib/data/public";

export async function SiteHeader() {
  const [nav, settings, categories] = await Promise.all([getNavigation(), getSiteSettings(), getCategories()]);
  const cats = categories.map((c) => ({ name: c.name, slug: c.slug, count: c.article_count ?? 0 }));
  return (
    <HeaderShell>
      <div className="container-page flex h-16 items-center justify-between gap-6">
        <Logo siteName={settings.general.site_name} className="shrink-0" priority />
        <NavLinks items={nav.header} categories={cats} />
        <div className="flex items-center gap-0.5">
          <SearchDialog />
          <ThemeSwitcher />
          <Link
            href="/#newsletter"
            className="ml-2 hidden h-9 items-center rounded-full bg-brand-strong px-4 text-[13px] font-medium text-brand-contrast transition-opacity hover:bg-brand-strong-hover sm:inline-flex"
          >
            Subscribe
          </Link>
          <MobileNav items={nav.header} categories={cats} />
        </div>
      </div>
    </HeaderShell>
  );
}
