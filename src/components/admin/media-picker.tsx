"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Search, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface MediaItem {
  id: string; url: string; file_name: string; alt_text: string | null; caption: string | null;
  width: number | null; height: number | null; size_bytes: number; mime_type: string; created_at: string;
}

export async function uploadImage(file: File, opts: { alt?: string; folder?: string } = {}): Promise<MediaItem> {
  if (file.size > 5 * 1024 * 1024) throw new Error("Images must be 5 MB or smaller.");
  const fd = new FormData();
  fd.append("file", file);
  if (opts.alt) fd.append("alt", opts.alt);
  if (opts.folder) fd.append("folder", opts.folder);
  const res = await fetch("/api/admin/media", { method: "POST", body: fd });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Upload failed");
  return json.item as MediaItem;
}

export function MediaPicker({ open, onOpenChange, onSelect, folder }: {
  open: boolean; onOpenChange: (o: boolean) => void; onSelect: (m: MediaItem) => void; folder?: string;
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [q, setQ] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (query = "") => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/media?q=${encodeURIComponent(query)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setItems(json.items ?? []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn’t load media");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch library when dialog opens
    if (open) load();
  }, [open, load]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) {
        const item = await uploadImage(f, { folder });
        setItems((prev) => [item, ...prev]);
        if (files.length === 1) {
          onSelect(item);
          onOpenChange(false);
        }
      }
      toast.success("Uploaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Media library" description="Choose an image or upload a new one (JPEG, PNG, WebP, AVIF, GIF · max 5 MB)." className="max-w-4xl">
        <div className="flex flex-wrap items-center gap-2">
          <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); load(q); }}>
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by file name or alt text" className="pl-9" />
          </form>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          <Button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="animate-spin" /> : <Upload />} Upload
          </Button>
        </div>
        <div
          className="mt-4 max-h-[55vh] overflow-y-auto rounded-xl border border-dashed border-border p-3"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}
        >
          {loading ? (
            <div className="flex justify-center py-16"><Loader2 className="size-6 animate-spin text-brand" /></div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-center text-sm text-muted"><ImagePlus className="mb-2 size-8 text-subtle" />No images yet — drop files here or click Upload.</div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {items.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => { onSelect(m); onOpenChange(false); }} className="group block w-full overflow-hidden rounded-lg border border-border bg-surface-muted text-left focus-visible:ring-2 focus-visible:ring-brand">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt={m.alt_text ?? ""} loading="lazy" className="aspect-square w-full object-cover transition group-hover:opacity-85" />
                    <p className="truncate px-2 py-1.5 text-[11px] text-muted">{m.file_name}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ImageField({ value, onChange, folder, className }: { value: string | null; onChange: (url: string | null, item?: MediaItem) => void; folder?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("space-y-2", className)}>
      {value ? (
        <div className="group relative overflow-hidden rounded-lg border border-border bg-surface-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="aspect-[16/9] w-full object-cover" />
          <div className="absolute right-2 top-2 flex gap-1.5">
            <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(true)}>Replace</Button>
            <Button type="button" size="icon-sm" variant="secondary" onClick={() => onChange(null)} aria-label="Remove image"><X /></Button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex aspect-[16/7] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-surface text-sm text-muted transition hover:border-brand hover:text-brand">
          <ImagePlus className="size-6" /> Choose or upload image
        </button>
      )}
      <Input value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} placeholder="…or paste an image URL" className="h-9 text-xs" />
      <MediaPicker open={open} onOpenChange={setOpen} onSelect={(m) => onChange(m.url, m)} folder={folder} />
    </div>
  );
}
