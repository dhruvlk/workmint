import { NextResponse, type NextRequest } from "next/server";
import { publicClient } from "@/lib/supabase/public";
import { verifyLink } from "@/lib/newsletter";
import { requestMeta, serverSecretConfigured, visitorHash } from "@/lib/security";
import { serverEnv } from "@/lib/server-env";

/** Signed newsletter click redirect (HMAC prevents open-redirect abuse). */
export async function GET(req: NextRequest) {
  const c = req.nextUrl.searchParams.get("c") ?? "";
  const u = req.nextUrl.searchParams.get("u") ?? "";
  const s = req.nextUrl.searchParams.get("s") ?? "";
  if (!/^https?:\/\//.test(u) || !/^[0-9a-f-]{36}$/i.test(c) || !verifyLink(c, u, s)) {
    return NextResponse.redirect(new URL("/", req.url));
  }
  if (serverSecretConfigured()) {
    const { ip, userAgent } = await requestMeta();
    await publicClient().rpc("server_track_event", {
      p_secret: serverEnv.serverSecret, p_event_type: "newsletter_click", p_path: null, p_article_id: null,
      p_campaign_id: c, p_properties: { url: u.slice(0, 300) }, p_visitor_hash: visitorHash(ip, userAgent, "mail"),
    });
  }
  return NextResponse.redirect(u, 302);
}
