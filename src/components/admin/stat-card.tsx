import Link from "next/link";
import { cn, formatNumber } from "@/lib/utils";

export function StatCard({ label, value, hint, href, icon: Icon, tone = "default" }: {
  label: string; value: number | string; hint?: string; href?: string; icon?: React.ComponentType<{ className?: string }>; tone?: "default" | "attention";
}) {
  const body = (
    <div
      className={cn(
        "group relative h-full rounded-[var(--radius-card)] border bg-surface p-4 transition-colors duration-200 sm:p-5",
        tone === "attention" ? "border-[color-mix(in_oklab,var(--accent-fill)_55%,var(--border))]" : "border-border",
        href && "hover:border-border-strong",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12.5px] text-muted">{label}</p>
        {Icon && <Icon className={cn("size-4 shrink-0", tone === "attention" ? "text-accent" : "text-subtle")} />}
      </div>
      <p className="mt-3 text-[1.6rem] font-semibold leading-none tracking-[-0.02em] tabular-nums text-ink sm:text-[1.85rem]">
        {typeof value === "number" ? formatNumber(value) : value}
      </p>
      {hint && <p className={cn("mt-2 text-xs", tone === "attention" ? "text-accent" : "text-subtle")}>{hint}</p>}
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}
