import { NextResponse, type NextRequest } from "next/server";
import { getStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/admin/activity";

const csvCell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req: NextRequest) {
  const staff = await getStaff();
  if (!staff || !can(staff, "subscribers.manage")) return new NextResponse("Forbidden", { status: 403 });
  const supabase = await createClient();
  const status = req.nextUrl.searchParams.get("status");
  const q = req.nextUrl.searchParams.get("q");
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    let query = supabase.from("subscribers").select("email,name,status,source,consent_text,consented_at,confirmed_at,unsubscribed_at,created_at").order("created_at").range(from, from + 999);
    if (status) query = query.eq("status", status);
    if (q) query = query.ilike("email", `%${q.replace(/[%_]/g, "")}%`);
    const { data, error } = await query;
    if (error) return new NextResponse(error.message, { status: 500 });
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const headers = ["email", "name", "status", "source", "consent_text", "consented_at", "confirmed_at", "unsubscribed_at", "created_at"];
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\r\n");
  await logActivity(supabase, staff, "export", "subscriber", null, `exported ${rows.length} subscribers to CSV`);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="workmint-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
