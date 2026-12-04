import Link from "next/link";
import { ExternalLink, LogOut, UserRound } from "lucide-react";
import type { Staff } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/auth";
import { ThemeSwitcher } from "@/components/site/theme-switcher";
import { AuthorAvatar } from "@/components/site/article-cards";

export function AdminTopbar({ staff }: { staff: Staff }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-end gap-2 border-b border-border bg-[color-mix(in_oklab,var(--bg)_90%,transparent)] px-4 backdrop-blur-md sm:px-6 lg:px-10">
      <Link href="/" target="_blank" className="hidden h-8 items-center gap-1.5 rounded-md border border-border px-3 text-[13px] text-ink-soft transition-colors hover:border-border-strong hover:text-ink sm:inline-flex">
        View site <ExternalLink className="size-3.5" />
      </Link>
      <ThemeSwitcher />
      <div className="ml-1 flex items-center gap-2.5 border-l border-border pl-3">
        <AuthorAvatar src={staff.avatarUrl} name={staff.name} size={32} />
        <div className="hidden leading-tight sm:block">
          <p className="text-[13px] font-medium text-ink">{staff.name}</p>
          <p className="text-[11px] text-muted">{staff.roles.map((r) => ROLE_LABELS[r]).join(", ")}</p>
        </div>
        <Link href="/admin/account" className="rounded-md p-2 text-muted transition-colors hover:bg-surface-muted hover:text-ink" aria-label="Your account"><UserRound className="size-4" /></Link>
        <form action="/auth/signout" method="post">
          <button type="submit" className="rounded-md p-2 text-muted transition-colors hover:bg-surface-muted hover:text-ink" aria-label="Sign out"><LogOut className="size-4" /></button>
        </form>
      </div>
    </header>
  );
}
