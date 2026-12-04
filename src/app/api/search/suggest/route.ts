import { NextResponse, type NextRequest } from "next/server";
import { publicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/env";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2 || !isSupabaseConfigured) return NextResponse.json({ suggestions: [] });
  const { data, error } = await publicClient().rpc("search_suggestions", { p_query: q });
  if (error) {
    console.error("[suggest]", error.message);
    return NextResponse.json({ suggestions: [] }, { status: 200 });
  }
  return NextResponse.json(
    { suggestions: data ?? [] },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
