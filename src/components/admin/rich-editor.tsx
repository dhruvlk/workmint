"use client";

import { useEffect, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Node, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import { TableKit } from "@tiptap/extension-table";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import {
  Bold, Code2, Columns3, Heading2, Heading3, Heading4, ImagePlus, Italic, Link2, List, ListOrdered, Minus, Pilcrow,
  Quote, Redo2, Rows3, Strikethrough, Table, Trash2, Underline, Undo2, Unlink, Video, Code, MessageSquareQuote, Globe,
} from "lucide-react";
import { MediaPicker } from "@/components/admin/media-picker";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// --- custom nodes -------------------------------------------------------------
const Figure = Image.extend({
  name: "image",
  addAttributes() {
    return {
      ...this.parent?.(),
      caption: { default: null, parseHTML: (el) => el.closest("figure")?.querySelector("figcaption")?.textContent ?? el.getAttribute("data-caption") },
    };
  },
  parseHTML() {
    return [{ tag: "figure img" }, { tag: "img[src]" }];
  },
  renderHTML({ HTMLAttributes }) {
    const { caption, ...attrs } = HTMLAttributes as Record<string, string>;
    if (caption) return ["figure", {}, ["img", mergeAttributes(attrs, { "data-caption": caption })], ["figcaption", {}, caption]];
    return ["img", attrs];
  },
});

const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "paragraph+",
  defining: true,
  addAttributes() {
    return { variant: { default: "info", parseHTML: (el) => el.getAttribute("data-variant") ?? "info" } };
  },
  parseHTML() {
    return [{ tag: "aside.callout" }];
  },
  renderHTML({ HTMLAttributes }) {
    const v = HTMLAttributes.variant ?? "info";
    return ["aside", { class: `callout callout-${v}`, "data-variant": v }, 0];
  },
});

const EMBED_HOSTS = ["player.vimeo.com", "open.spotify.com", "www.loom.com", "codepen.io", "www.youtube-nocookie.com", "www.youtube.com"];
const Embed = Node.create({
  name: "embed",
  group: "block",
  atom: true,
  addAttributes() {
    return { src: { default: null } };
  },
  parseHTML() {
    return [{ tag: "div.embed", getAttrs: (el) => ({ src: (el as HTMLElement).querySelector("iframe")?.getAttribute("src") }) }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", { class: "embed" }, ["iframe", { src: HTMLAttributes.src, loading: "lazy", allowfullscreen: "true", frameborder: "0", title: "Embedded content" }]];
  },
});

function toEmbedUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.hostname === "vimeo.com") return `https://player.vimeo.com/video/${u.pathname.split("/").filter(Boolean)[0]}`;
    if (u.hostname === "open.spotify.com" && !u.pathname.startsWith("/embed")) return `https://open.spotify.com/embed${u.pathname}`;
    if (u.hostname === "www.loom.com" && u.pathname.startsWith("/share/")) return `https://www.loom.com/embed/${u.pathname.split("/")[2]}`;
    if (u.hostname === "codepen.io" && u.pathname.includes("/pen/")) return raw.replace("/pen/", "/embed/");
    return EMBED_HOSTS.includes(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}

// --- toolbar --------------------------------------------------------------------
function Btn({ on, active, label, children, disabled }: { on: () => void; active?: boolean; label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={on}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn("inline-flex size-8 items-center justify-center rounded-md text-ink-soft transition hover:bg-surface-muted hover:text-ink disabled:opacity-40 [&_svg]:size-4", active && "bg-brand-soft text-brand")}
    >
      {children}
    </button>
  );
}
const Sep = () => <span className="mx-1 h-5 w-px bg-border" aria-hidden />;

type DialogKind = null | "link" | "video" | "embed" | "image-caption";

function Toolbar({ editor, minimal }: { editor: Editor; minimal?: boolean }) {
  const [picker, setPicker] = useState(false);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [val, setVal] = useState("");
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    editor.on("transaction", f);
    return () => {
      editor.off("transaction", f);
    };
  }, [editor]);

  const c = () => editor.chain().focus();
  const openDialog = (k: DialogKind, initial = "") => {
    setVal(initial);
    setDialog(k);
  };
  const submitDialog = () => {
    const v = val.trim();
    if (dialog === "link") {
      if (!v) c().unsetLink().run();
      else if (/^(https?:\/\/|\/|mailto:)/.test(v)) c().extendMarkRange("link").setLink({ href: v }).run();
    } else if (dialog === "video" && v) {
      c().setYoutubeVideo({ src: v }).run();
    } else if (dialog === "embed" && v) {
      const src = toEmbedUrl(v);
      if (src) c().insertContent({ type: "embed", attrs: { src } }).run();
    } else if (dialog === "image-caption") {
      c().updateAttributes("image", { caption: v || null }).run();
    }
    setDialog(null);
  };

  const inTable = editor.isActive("table");
  return (
    <div className="sticky top-16 z-10 flex flex-wrap items-center gap-0.5 border-b border-border bg-bg-elevated/95 px-2 py-1.5 backdrop-blur">
      <Btn label="Paragraph" on={() => c().setParagraph().run()} active={editor.isActive("paragraph")}><Pilcrow /></Btn>
      <Btn label="Heading 2" on={() => c().toggleHeading({ level: 2 }).run()} active={editor.isActive("heading", { level: 2 })}><Heading2 /></Btn>
      <Btn label="Heading 3" on={() => c().toggleHeading({ level: 3 }).run()} active={editor.isActive("heading", { level: 3 })}><Heading3 /></Btn>
      {!minimal && <Btn label="Heading 4" on={() => c().toggleHeading({ level: 4 }).run()} active={editor.isActive("heading", { level: 4 })}><Heading4 /></Btn>}
      <Sep />
      <Btn label="Bold" on={() => c().toggleBold().run()} active={editor.isActive("bold")}><Bold /></Btn>
      <Btn label="Italic" on={() => c().toggleItalic().run()} active={editor.isActive("italic")}><Italic /></Btn>
      <Btn label="Underline" on={() => c().toggleUnderline().run()} active={editor.isActive("underline")}><Underline /></Btn>
      <Btn label="Strikethrough" on={() => c().toggleStrike().run()} active={editor.isActive("strike")}><Strikethrough /></Btn>
      <Btn label="Inline code" on={() => c().toggleCode().run()} active={editor.isActive("code")}><Code /></Btn>
      <Sep />
      <Btn label="Bullet list" on={() => c().toggleBulletList().run()} active={editor.isActive("bulletList")}><List /></Btn>
      <Btn label="Numbered list" on={() => c().toggleOrderedList().run()} active={editor.isActive("orderedList")}><ListOrdered /></Btn>
      <Btn label="Quote" on={() => c().toggleBlockquote().run()} active={editor.isActive("blockquote")}><Quote /></Btn>
      <Btn label="Code block" on={() => c().toggleCodeBlock().run()} active={editor.isActive("codeBlock")}><Code2 /></Btn>
      <Btn label="Divider" on={() => c().setHorizontalRule().run()}><Minus /></Btn>
      <Sep />
      <Btn label="Link" on={() => openDialog("link", editor.getAttributes("link").href ?? "")} active={editor.isActive("link")}><Link2 /></Btn>
      {editor.isActive("link") && <Btn label="Remove link" on={() => c().unsetLink().run()}><Unlink /></Btn>}
      <Btn label="Image" on={() => setPicker(true)}><ImagePlus /></Btn>
      {editor.isActive("image") && (
        <button type="button" onClick={() => openDialog("image-caption", editor.getAttributes("image").caption ?? "")} className="rounded-md px-2 py-1 text-xs text-brand hover:bg-surface-muted">Caption</button>
      )}
      {!minimal && (
        <>
          <Btn label="YouTube video" on={() => openDialog("video")}><Video /></Btn>
          <Btn label="Embed (Vimeo, Spotify, Loom, CodePen)" on={() => openDialog("embed")}><Globe /></Btn>
          <Btn label="Callout" on={() => (editor.isActive("callout") ? c().lift("callout").run() : c().wrapIn("callout").run())} active={editor.isActive("callout")}><MessageSquareQuote /></Btn>
          {editor.isActive("callout") && (
            <Select aria-label="Callout style" className="h-8 w-28 py-0 text-xs" value={editor.getAttributes("callout").variant ?? "info"} onChange={(e) => c().updateAttributes("callout", { variant: e.target.value }).run()}>
              <option value="info">Info</option><option value="tip">Tip</option><option value="warning">Warning</option><option value="note">Note</option>
            </Select>
          )}
          <Btn label="Insert table" on={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table /></Btn>
          {inTable && (
            <>
              <Btn label="Add column" on={() => c().addColumnAfter().run()}><Columns3 /></Btn>
              <Btn label="Add row" on={() => c().addRowAfter().run()}><Rows3 /></Btn>
              <Btn label="Delete table" on={() => c().deleteTable().run()}><Trash2 /></Btn>
            </>
          )}
        </>
      )}
      <Sep />
      <Btn label="Undo" on={() => c().undo().run()} disabled={!editor.can().undo()}><Undo2 /></Btn>
      <Btn label="Redo" on={() => c().redo().run()} disabled={!editor.can().redo()}><Redo2 /></Btn>

      <MediaPicker open={picker} onOpenChange={setPicker} folder="articles" onSelect={(m) => c().setImage({ src: m.url, alt: m.alt_text ?? "" }).run()} />
      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent
          title={dialog === "link" ? "Insert link" : dialog === "video" ? "Embed a YouTube video" : dialog === "embed" ? "Embed content" : "Image caption"}
          description={dialog === "embed" ? "Paste a Vimeo, Spotify, Loom or CodePen URL." : undefined}
        >
          <form onSubmit={(e) => { e.preventDefault(); submitDialog(); }} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ed-val">{dialog === "image-caption" ? "Caption" : "URL"}</Label>
              <Input id="ed-val" autoFocus value={val} onChange={(e) => setVal(e.target.value)} placeholder={dialog === "image-caption" ? "Describe the image" : "https://"} />
              {dialog === "link" && <p className="text-xs text-muted">Leave empty to remove the link. External links open in a new tab automatically.</p>}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setDialog(null)}>Cancel</Button>
              <Button type="submit">Apply</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export interface EditorChange { html: string; json: unknown; text: string; words: number }

export function RichEditor({ value, onChange, placeholder = "Start writing…", minimal = false, className }: {
  value: string; onChange: (c: EditorChange) => void; placeholder?: string; minimal?: boolean; className?: string;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, protocols: ["https", "http", "mailto"] } }),
      Figure.configure({ allowBase64: false }),
      Youtube.configure({ nocookie: true, controls: true, modestBranding: true }),
      TableKit.configure({ table: { resizable: true } }),
      Callout,
      Embed,
      Placeholder.configure({ placeholder }),
      CharacterCount,
    ],
    content: value,
    editorProps: {
      attributes: { class: cn("article-body px-6 py-8 sm:px-12 sm:py-10", minimal && "min-h-[260px]"), "aria-label": "Content editor" },
    },
    onUpdate: ({ editor }) => {
      const text = editor.getText();
      onChange({ html: editor.getHTML(), json: editor.getJSON(), text, words: editor.storage.characterCount.words() });
    },
  });

  if (!editor) return <div className="min-h-[420px] rounded-[var(--radius-card)] border border-border bg-surface skeleton" />;

  return (
    <div className={cn("tiptap-editor overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface", className)}>
      <Toolbar editor={editor} minimal={minimal} />
      <EditorContent editor={editor} />
      <div className="flex justify-end gap-4 border-t border-border px-4 py-2 text-xs text-subtle">
        <span>{editor.storage.characterCount.words()} words</span>
        <span>{Math.max(1, Math.ceil(editor.storage.characterCount.words() / 225))} min read</span>
      </div>
    </div>
  );
}
