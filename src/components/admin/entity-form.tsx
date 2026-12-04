"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, X } from "lucide-react";
import type { EntityKey, FieldDef } from "@/lib/admin/fields";
import { saveEntityAction } from "@/app/admin/_actions/entities";
import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ImageField } from "@/components/admin/media-picker";
import { RichEditor } from "@/components/admin/rich-editor";
import { cn, slugify, toDateTimeLocal } from "@/lib/utils";

type Values = Record<string, unknown>;

function TagsInput({ value, onChange, id, placeholder }: { value: string[]; onChange: (v: string[]) => void; id: string; placeholder?: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !value.includes(v)) onChange([...value, v]);
    setDraft("");
  };
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 focus-within:border-brand">
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 text-xs text-ink">
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`}><X className="size-3" /></button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
          if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={add}
        placeholder={placeholder ?? "Type and press Enter"}
        className="min-w-32 flex-1 bg-transparent px-1 text-sm focus:outline-none"
      />
    </div>
  );
}

export function FieldControl({ f, value, set, values, error }: { f: FieldDef; value: unknown; set: (v: unknown) => void; values: Values; error?: string }) {
  const id = `f-${f.name}`;
  const common = { id, "aria-invalid": Boolean(error) || undefined, "aria-describedby": f.hint ? `${id}-hint` : undefined };
  switch (f.type) {
    case "textarea":
      return <Textarea {...common} rows={f.rows ?? 3} value={(value as string) ?? ""} onChange={(e) => set(e.target.value)} placeholder={f.placeholder} maxLength={f.max ? f.max * 4 : undefined} />;
    case "html":
      return <Textarea {...common} rows={6} className="font-mono text-xs" value={(value as string) ?? ""} onChange={(e) => set(e.target.value)} placeholder="<a href=…><img src=…></a>" />;
    case "number":
      return <Input {...common} type="number" inputMode="numeric" min={f.min} max={f.max} value={value === null || value === undefined ? "" : String(value)} onChange={(e) => set(e.target.value === "" ? null : Number(e.target.value))} />;
    case "select":
      return (
        <Select {...common} value={(value as string) ?? ""} onChange={(e) => set(e.target.value || null)}>
          {!f.required && <option value="">— None —</option>}
          {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      );
    case "multiselect": {
      const arr = (value as string[]) ?? [];
      return (
        <div className="grid max-h-56 gap-1 overflow-y-auto rounded-lg border border-border bg-surface p-2 sm:grid-cols-2">
          {f.options?.length ? f.options.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-muted">
              <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={arr.includes(o.value)} onChange={(e) => set(e.target.checked ? [...arr, o.value] : arr.filter((x) => x !== o.value))} />
              {o.label}
            </label>
          )) : <p className="p-2 text-xs text-muted">No options available yet.</p>}
        </div>
      );
    }
    case "switch":
      return <div className="flex h-10 items-center"><Switch id={id} checked={Boolean(value)} onCheckedChange={(v) => set(v)} /></div>;
    case "datetime":
      return <Input {...common} type="datetime-local" value={toDateTimeLocal(value as string)} onChange={(e) => set(e.target.value ? new Date(e.target.value).toISOString() : null)} />;
    case "date":
      return <Input {...common} type="date" value={(value as string) ?? ""} onChange={(e) => set(e.target.value || null)} />;
    case "color":
      return (
        <div className="flex items-center gap-2">
          <input type="color" aria-label={f.label} value={(value as string) || "#00CFCB"} onChange={(e) => set(e.target.value)} className="size-10 cursor-pointer rounded-lg border border-border bg-surface p-1" />
          <Input {...common} value={(value as string) ?? ""} onChange={(e) => set(e.target.value)} placeholder="#00CFCB" className="font-mono" />
        </div>
      );
    case "image":
      return <ImageField value={(value as string) ?? null} onChange={(url) => set(url)} />;
    case "tags":
      return <TagsInput id={id} value={(value as string[]) ?? []} onChange={set} placeholder={f.placeholder} />;
    case "keyvalue": {
      const obj = (value as Record<string, string>) ?? {};
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          {(f.keys ?? []).map((k) => (
            <div key={k} className="flex items-center gap-2">
              <span className="w-20 shrink-0 text-xs capitalize text-muted">{k}</span>
              <Input value={obj[k] ?? ""} onChange={(e) => set({ ...obj, [k]: e.target.value })} placeholder="https://" className="h-9" aria-label={`${k} URL`} />
            </div>
          ))}
        </div>
      );
    }
    case "richtext":
      return <RichEditor value={(value as string) ?? ""} onChange={(c) => set(c.html)} minimal />;
    case "slug":
      return (
        <div className="flex gap-2">
          <Input {...common} value={(value as string) ?? ""} onChange={(e) => set(e.target.value.toLowerCase())} className="font-mono text-[13px]" />
          {f.slugFrom && (
            <Button type="button" variant="secondary" size="sm" className="h-10" onClick={() => set(f.name === "key" ? slugify(String(values[f.slugFrom!] ?? "")).replace(/-/g, "_") : slugify(String(values[f.slugFrom!] ?? "")))}>
              Generate
            </Button>
          )}
        </div>
      );
    case "url":
      return <Input {...common} type="url" value={(value as string) ?? ""} onChange={(e) => set(e.target.value)} placeholder={f.placeholder ?? "https://"} />;
    case "email":
      return <Input {...common} type="email" value={(value as string) ?? ""} onChange={(e) => set(e.target.value)} placeholder={f.placeholder} />;
    default:
      return <Input {...common} value={(value as string) ?? ""} onChange={(e) => set(e.target.value)} placeholder={f.placeholder} maxLength={f.max ? f.max * 2 : 500} />;
  }
}

export function EntityForm({
  entity, id, fields, initial, redirectTo, extra, submitLabel = "Save", onSaved, compact,
}: {
  entity: EntityKey; id: string | null; fields: FieldDef[]; initial: Values; redirectTo?: string;
  extra?: Values; submitLabel?: string; onSaved?: (id: string) => void; compact?: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, start] = useTransition();
  const [slugTouched, setSlugTouched] = useState(Boolean(id));

  const sections = useMemo(() => {
    const map = new Map<string, FieldDef[]>();
    for (const f of fields) map.set(f.section ?? "", [...(map.get(f.section ?? "") ?? []), f]);
    return [...map.entries()];
  }, [fields]);

  const set = (name: string, v: unknown) => {
    setValues((prev) => {
      const next = { ...prev, [name]: v };
      // auto-generate slug from its source until the user edits the slug directly
      for (const f of fields) if (f.type === "slug" && f.slugFrom === name && !slugTouched) {
        next[f.name] = f.name === "key" ? slugify(String(v ?? "")).replace(/-/g, "_") : slugify(String(v ?? ""));
      }
      return next;
    });
    if (fields.find((f) => f.name === name)?.type === "slug") setSlugTouched(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveEntityAction(entity, id, { ...values, ...extra });
      if (!res.ok) {
        setErrors(res.errors ?? {});
        toast.error(res.message);
        return;
      }
      setErrors({});
      toast.success(res.message);
      if (onSaved && res.data) onSaved(res.data.id);
      else if (redirectTo) router.push(redirectTo);
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-8" noValidate>
      {sections.map(([section, fs]) => (
        <fieldset key={section || "main"} className={cn(!compact && section && "rounded-[var(--radius-card)] border border-border bg-surface p-5")}>
          {section && <legend className={cn("text-sm font-semibold text-ink", !compact && "px-1")}>{section}</legend>}
          <div className={cn("grid gap-5", !compact && "sm:grid-cols-2")}>
            {fs.map((f) => {
              const err = errors[f.name]?.[0];
              const v = values[f.name];
              const len = typeof v === "string" ? v.length : 0;
              return (
                <div key={f.name} className={cn("space-y-1.5", f.span === 2 && "sm:col-span-2", f.type === "switch" && "flex items-center justify-between gap-4 space-y-0 rounded-xl border border-border px-3.5 py-1.5")}>
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor={`f-${f.name}`}>{f.label}{f.required && <span className="text-danger"> *</span>}</Label>
                    {f.max && f.type !== "number" && <span className={cn("text-[11px] tabular-nums", len > f.max ? "text-danger" : "text-subtle")}>{len}/{f.max}</span>}
                  </div>
                  <FieldControl f={f} value={v} set={(nv) => set(f.name, nv)} values={values} error={err} />
                  {f.hint && f.type !== "switch" && <FieldHint><span id={`f-${f.name}-hint`}>{f.hint}</span></FieldHint>}
                  <FieldError>{err}</FieldError>
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="flex items-center justify-end gap-2">
        {redirectTo && <Button type="button" variant="ghost" onClick={() => router.push(redirectTo)}>Cancel</Button>}
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : !id && <Plus />} {submitLabel}</Button>
      </div>
    </form>
  );
}
