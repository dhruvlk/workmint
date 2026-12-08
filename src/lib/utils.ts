import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96)
    .replace(/-+$/, "");
}

const DATE_OPTS: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };
const DATETIME_OPTS: Intl.DateTimeFormatOptions = { ...DATE_OPTS, hour: "numeric", minute: "2-digit" };
const dateFmt = new Intl.DateTimeFormat("en-US", DATE_OPTS);
const dateTimeFmt = new Intl.DateTimeFormat("en-US", DATETIME_OPTS);

/** Formats a date. Pass timeZone (e.g. "UTC") for output that must match between server and browser. */
export function formatDate(value?: string | Date | null, timeZone?: string) {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return timeZone ? new Intl.DateTimeFormat("en-US", { ...DATE_OPTS, timeZone }).format(d) : dateFmt.format(d);
}

export function formatDateTime(value?: string | Date | null, timeZone?: string) {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return timeZone ? new Intl.DateTimeFormat("en-US", { ...DATETIME_OPTS, timeZone }).format(d) : dateTimeFmt.format(d);
}

export function formatNumber(n: number | null | undefined) {
  return new Intl.NumberFormat("en-US", { notation: (n ?? 0) >= 10000 ? "compact" : "standard" }).format(n ?? 0);
}

export function wordCount(text: string) {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function readingTime(words: number) {
  return Math.max(1, Math.ceil(words / 225));
}

export function truncate(text: string | null | undefined, max = 160) {
  if (!text) return "";
  return text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

/** Accept only http(s) URLs or site-relative paths. */
export function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function isExternal(href: string) {
  return /^https?:\/\//.test(href);
}

export function toDateTimeLocal(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
