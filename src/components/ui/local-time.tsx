"use client";

import { useEffect, useState } from "react";
import { formatDate, formatDateTime } from "@/lib/utils";

/**
 * A date/time that is identical on the server and during hydration (formatted in UTC),
 * then switches to the reader's own time zone once the page is running. Formatting in the
 * local zone straight away made server (UTC) and browser (e.g. IST) text differ, which
 * React reports as hydration error #418.
 */
export function LocalTime({ value, mode = "datetime", className }: { value?: string | Date | null; mode?: "date" | "datetime"; className?: string }) {
  const [local, setLocal] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- switch to local time only after hydration
    setLocal(true);
  }, []);
  if (!value) return null;
  const tz = local ? undefined : "UTC";
  const text = mode === "date" ? formatDate(value, tz) : formatDateTime(value, tz);
  const iso = (typeof value === "string" ? new Date(value) : value).toISOString?.() ?? undefined;
  return <time dateTime={iso} className={className}>{text}</time>;
}
