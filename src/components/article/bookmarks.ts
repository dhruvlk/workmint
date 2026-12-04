"use client";

import { useSyncExternalStore } from "react";

export interface SavedArticle {
  slug: string;
  title: string;
  excerpt?: string | null;
  cover_image_url?: string | null;
  category?: string | null;
  reading_time?: number;
  saved_at: number;
}

const KEY = "wm-bookmarks";
const listeners = new Set<() => void>();
let cache: SavedArticle[] | null = null;

function read(): SavedArticle[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    cache = [];
  }
  return cache!;
}
function write(next: SavedArticle[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, 200)));
  } catch {}
  listeners.forEach((l) => l());
}
const EMPTY: SavedArticle[] = [];

export function useBookmarks() {
  const items = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          cache = null;
          l();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(l);
        window.removeEventListener("storage", onStorage);
      };
    },
    read,
    () => EMPTY,
  );
  return {
    items,
    has: (slug: string) => items.some((i) => i.slug === slug),
    toggle: (a: Omit<SavedArticle, "saved_at">) => {
      const exists = read().some((i) => i.slug === a.slug);
      write(exists ? read().filter((i) => i.slug !== a.slug) : [{ ...a, saved_at: Date.now() }, ...read()]);
      return !exists;
    },
    remove: (slug: string) => write(read().filter((i) => i.slug !== slug)),
    clear: () => write([]),
  };
}
