import { FileText } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({ title, description, icon: Icon = FileText, className, children }: {
  title: string; description?: string; icon?: React.ComponentType<{ className?: string }>; className?: string; children?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-border bg-bg-elevated px-6 py-16 text-center", className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand"><Icon className="size-5" /></span>
      <h3 className="display mt-5 text-[1.6rem] text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
