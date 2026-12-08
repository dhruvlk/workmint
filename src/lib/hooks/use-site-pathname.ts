"use client";

import { usePathname } from "next/navigation";

/**
 * usePathname, normalised for the homepage. When Vercel pre-renders or revalidates the
 * cached homepage it renders it as "/index", while the browser sees "/". Without this,
 * "is this link active?" differs between server and browser and React reports a
 * hydration error (#418) on the homepage.
 */
export function normalizePathname(pathname: string | null | undefined): string {
  if (!pathname || pathname === "/index" || pathname === "/index/") return "/";
  return pathname;
}

export function useSitePathname(): string {
  return normalizePathname(usePathname());
}
