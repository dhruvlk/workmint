import { NextResponse, type NextRequest } from "next/server";
import { publicClient } from "@/lib/supabase/public";

/** RFC 8058 one-click unsubscribe (List-Unsubscribe-Post). */
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (!/^[a-f0-9]{32,96}$/.test(token)) return new NextResponse("Invalid token", { status: 400 });
  const { error } = await publicClient().rpc("unsubscribe_email", { p_token: token });
  if (error) return new NextResponse("Error", { status: 500 });
  return new NextResponse("Unsubscribed", { status: 200 });
}
