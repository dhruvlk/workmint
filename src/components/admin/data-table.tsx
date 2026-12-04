import { cn } from "@/lib/utils";

/** Responsive, accessible table shell.  On small screens it scrolls horizontally. */
export function DataTable({ head, children, empty, className }: { head: React.ReactNode[]; children: React.ReactNode; empty?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface", className)}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-border text-[12px] text-muted">
            <tr>{head.map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border [&>tr]:transition-colors [&>tr:hover]:bg-surface-muted/60">{children}</tbody>
        </table>
      </div>
      {empty}
    </div>
  );
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 align-middle", className)}>{children}</td>;
}

export function TableEmpty({ children }: { children: React.ReactNode }) {
  return <div className="px-6 py-14 text-center text-sm text-muted">{children}</div>;
}
