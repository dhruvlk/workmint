"use client";

import Link from "next/link";
import { Bookmark, Trash2 } from "lucide-react";
import { useBookmarks } from "@/components/article/bookmarks";
import { EmptyState } from "@/components/site/empty-state";
import { CoverImage } from "@/components/site/cover-image";
import { Button } from "@/components/ui/button";

export function SavedList() {
  const { items, remove, clear } = useBookmarks();
  if (!items.length) {
    return (
      <EmptyState icon={Bookmark} title="No saved articles yet" description="Tap “Save” on any article to build your personal reading list.">
        <Link href="/explore" className="text-sm font-medium text-brand">Explore stories →</Link>
      </EmptyState>
    );
  }
  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <p className="text-sm text-muted">{items.length} saved</p>
        <Button variant="ghost" size="sm" onClick={() => confirm("Clear your whole reading list?") && clear()}>Clear all</Button>
      </div>
      <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((a) => (
          <li key={a.slug} className="group relative">
            <Link href={`/articles/${a.slug}`} className="block">
              <div className="frame aspect-[3/2]"><CoverImage src={a.cover_image_url} alt="" sizes="33vw" /></div>
              <div className="pt-4">
                {a.category && <p className="kicker text-brand">{a.category}</p>}
                <p className="display mt-2 text-[1.5rem] leading-[1.12] text-ink"><span className="headline-hover">{a.title}</span></p>
                {a.reading_time ? <p className="mt-2 text-[13px] text-muted">{a.reading_time} min read</p> : null}
              </div>
            </Link>
            <button type="button" onClick={() => remove(a.slug)} className="absolute right-3 top-3 rounded-full bg-bg-elevated/95 p-2 text-muted shadow-[var(--shadow)] transition-colors hover:text-danger" aria-label={`Remove ${a.title} from saved`}>
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
