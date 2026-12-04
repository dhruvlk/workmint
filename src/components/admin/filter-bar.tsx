"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Input, Select } from "@/components/ui/input";

/** URL-driven search + filter row used above admin tables. */
export function FilterBar({ filters = [], placeholder = "Search…", searchable = true }: { filters?: { name: string; label: string; options: { value: string; label: string }[] }[]; placeholder?: string; searchable?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    next.delete("page");
    router.push(`${pathname}?${next.toString()}`);
  };
  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
      {searchable && <form className="relative flex-1" role="search" onSubmit={(e) => { e.preventDefault(); update({ q: q.trim() }); }}>
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="pl-9" aria-label="Search" />
      </form>}
      {filters.map((f) => (
        <Select key={f.name} aria-label={f.label} value={params.get(f.name) ?? ""} onChange={(e) => update({ [f.name]: e.target.value })} className="sm:w-48">
          <option value="">{f.label}: all</option>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      ))}
    </div>
  );
}
