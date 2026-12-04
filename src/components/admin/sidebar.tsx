"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  Activity, BadgeDollarSign, Building2, ChartColumn, FileText, Files, Folder, Handshake, Hash, History, Image, Inbox,
  LayoutDashboard, LayoutTemplate, Mail, Megaphone, Menu, MessageSquare, PenLine, Search, Settings, ShieldCheck, Sparkles, Target, Users, X,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import type { AdminNavGroup } from "@/components/admin/nav-config";
import { cn } from "@/lib/utils";

const ICONS = {
  Activity, BadgeDollarSign, Building2, ChartColumn, FileText, Files, Folder, Handshake, Hash, History, Image, Inbox,
  LayoutDashboard, LayoutTemplate, Mail, Megaphone, Menu, MessageSquare, PenLine, Search, Settings, ShieldCheck, Sparkles, Target, Users,
} as const;

function NavList({ groups, badges, onNavigate }: { groups: AdminNavGroup[]; badges: Record<string, number>; onNavigate?: () => void }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const isActive = (href: string) => {
    const [base, query] = href.split("?");
    if (query) return pathname === base && params.toString() === query;
    if (base === "/admin/seo") return pathname === base && params.get("tab") !== "integrations";
    if (base === "/admin" || base === "/admin/ads") return pathname === base;
    return pathname.startsWith(base);
  };
  return (
    <nav aria-label="Admin" className="space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="px-3 text-[10.5px] font-medium uppercase tracking-[0.12em] text-subtle">{g.label}</p>
          <ul className="mt-2 space-y-0.5">
            {g.items.map((item) => {
              const Icon = ICONS[item.icon as keyof typeof ICONS] ?? FileText;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-md px-3 py-[7px] text-[13.5px] transition-colors duration-150",
                      active ? "bg-wm-aqua font-medium text-wm-navy" : "text-ink-soft hover:bg-surface-muted hover:text-ink",
                    )}
                  >
                                        <Icon className={cn("size-4", active ? "text-wm-navy" : "text-subtle group-hover:text-wm-turquoise")} />
                    <span className="flex-1">{item.label}</span>
                    {badges[item.href] ? (
                      <span className={cn("rounded-full px-1.5 py-px text-[10px] font-semibold tabular-nums", active ? "bg-wm-navy text-wm-white" : "bg-wm-turquoise text-wm-navy")}>{badges[item.href]}</span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AdminSidebar({ groups, badges }: { groups: AdminNavGroup[]; badges: Record<string, number> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="surface-navy fixed inset-y-0 left-0 z-30 hidden w-[16rem] flex-col lg:flex">
        <div className="flex h-16 items-center gap-2 px-5"><Logo href="/admin" tone="inverse" imgClassName="h-[30px]" /><span className="mt-1 rounded border border-border px-1.5 text-[10px] font-medium uppercase tracking-wider text-muted">Studio</span></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-3 [scrollbar-width:thin]"><NavList groups={groups} badges={badges} /></div>
        <div className="border-t border-border px-5 py-4">
          <a href="/" target="_blank" className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-wm-turquoise">View live site <span aria-hidden>↗</span></a>
        </div>
      </aside>
      <button type="button" onClick={() => setOpen(true)} className="fixed left-3 top-3 z-40 rounded-md border border-border bg-bg-elevated p-2 text-ink shadow-[var(--shadow)] lg:hidden" aria-label="Open admin menu">
        <Menu className="size-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <div className="absolute inset-0 bg-wm-navy/45" onClick={() => setOpen(false)} />
          <aside className="surface-navy absolute inset-y-0 left-0 flex w-72 flex-col shadow-[var(--shadow-lg)] animate-[slide-in-left_0.3s_var(--ease-premium)]">
            <div className="flex h-16 items-center justify-between px-5">
              <Logo href="/admin" tone="inverse" imgClassName="h-[30px]" />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-md p-2 text-muted hover:bg-surface-muted hover:text-ink"><X className="size-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-8"><NavList groups={groups} badges={badges} onNavigate={() => setOpen(false)} /></div>
          </aside>
        </div>
      )}
    </>
  );
}
