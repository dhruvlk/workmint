import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { LocalTime } from "@/components/ui/local-time";
import { formatDate, formatDateTime } from "@/lib/utils";

// 18:45 UTC on 7 Dec is already 8 Dec 00:15 in India: the classic server/browser mismatch.
const AT = "2026-12-07T18:45:00Z";

describe("hydration-safe dates", () => {
  it("formatDate/formatDateTime accept an explicit time zone", () => {
    expect(formatDate(AT, "UTC")).toBe("Dec 7, 2026");
    expect(formatDate(AT, "Asia/Kolkata")).toBe("Dec 8, 2026");
    expect(formatDateTime(AT, "UTC")).toBe("Dec 7, 2026, 6:45 PM");
  });

  it("LocalTime renders UTC on the server so the first browser render matches", () => {
    const html = renderToString(createElement(LocalTime, { value: AT }));
    expect(html).toContain("Dec 7, 2026, 6:45 PM");
    expect(html).toContain(`dateTime="${new Date(AT).toISOString()}"`);
    expect(renderToString(createElement(LocalTime, { value: AT, mode: "date" }))).toContain("Dec 7, 2026");
    expect(renderToString(createElement(LocalTime, { value: null }))).toBe("");
  });
});
