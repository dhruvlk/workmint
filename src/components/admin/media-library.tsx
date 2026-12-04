"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, Loader2, Upload } from "lucide-react";
import { deleteMediaAction, updateMediaAction } from "@/app/admin/_actions/media";
import { uploadImage, type MediaItem } from "@/components/admin/media-picker";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ConfirmButton } from "@/components/admin/row-actions";
import { formatDateTime } from "@/lib/utils";

type Item = MediaItem & { uploaded_by: string | null };

export function MediaLibrary({ items, canManageAll, userId }: { items: Item[]; canManageAll: boolean; userId: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [active, setActive] = useState<Item | null>(null);
  const [meta, setMeta] = useState({ alt_text: "", caption: "" });
  const [pending, start] = useTransition();

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    let ok = 0;
    for (const f of Array.from(files)) {
      try {
        await uploadImage(f, { folder: "library" });
        ok++;
      } catch (e) {
        toast.error(`${f.name}: ${e instanceof Error ? e.message : "failed"}`);
      }
    }
    setBusy(false);
    if (ok) toast.success(`Uploaded ${ok} image${ok > 1 ? "s" : ""}`);
    router.refresh();
  };

  return (
    <>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
        className={`mb-6 flex flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border border-dashed p-8 text-center transition ${drag ? "border-brand bg-brand-soft" : "border-border bg-surface"}`}
      >
        <Upload className="size-6 text-subtle" />
        <p className="text-sm text-muted">Drag images here, or</p>
        <input ref={fileRef} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,image/avif,image/gif" onChange={(e) => upload(e.target.files)} />
        <Button onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Upload />} Choose files</Button>
      </div>
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">No images yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {items.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => { setActive(m); setMeta({ alt_text: m.alt_text ?? "", caption: m.caption ?? "" }); }} className="group block w-full overflow-hidden rounded-lg border border-border bg-surface text-left hover:shadow-[var(--shadow)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt={m.alt_text ?? ""} loading="lazy" className="aspect-square w-full bg-surface-muted object-cover" />
                <div className="p-2">
                  <p className="truncate text-xs font-medium text-ink">{m.file_name}</p>
                  <p className="text-[11px] text-muted">{m.width && m.height ? `${m.width}×${m.height} · ` : ""}{(m.size_bytes / 1024).toFixed(0)} KB</p>
                  {!m.alt_text && <p className="text-[11px] text-warning">Missing alt text</p>}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        {active && (
          <DialogContent title={active.file_name} description={`${active.mime_type} · uploaded ${formatDateTime(active.created_at)}`} className="max-w-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={active.url} alt={active.alt_text ?? ""} className="max-h-80 w-full rounded-xl bg-surface-muted object-contain" />
            <div className="mt-4 space-y-3">
              <div className="flex gap-2">
                <Input readOnly value={active.url} aria-label="Public URL" className="font-mono text-xs" />
                <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(active.url); toast.success("URL copied"); }}><Copy /> Copy</Button>
              </div>
              <div className="space-y-1.5"><Label htmlFor="m-alt">Alt text</Label><Input id="m-alt" value={meta.alt_text} onChange={(e) => setMeta({ ...meta, alt_text: e.target.value })} placeholder="Describe the image for screen readers" /></div>
              <div className="space-y-1.5"><Label htmlFor="m-cap">Caption / credit</Label><Textarea id="m-cap" rows={2} value={meta.caption} onChange={(e) => setMeta({ ...meta, caption: e.target.value })} /></div>
              <div className="flex items-center gap-2">
                <Button disabled={pending} onClick={() => start(async () => { const r = await updateMediaAction(active.id, meta); if (r.ok) toast.success(r.message); else toast.error(r.message); setActive(null); router.refresh(); })}>Save</Button>
                <span className="flex-1" />
                {(canManageAll || active.uploaded_by === userId) && (
                  <ConfirmButton size="sm" variant="danger-ghost" label="Delete image" title="Delete this image?" description="Articles that still reference it will show a broken image." action={async () => { const r = await deleteMediaAction(active.id); setActive(null); return r; }}>Delete</ConfirmButton>
                )}
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
