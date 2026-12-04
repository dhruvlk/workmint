import { NextResponse, type NextRequest } from "next/server";
import { publicClient } from "@/lib/supabase/public";
import { requestMeta, serverSecretConfigured, visitorHash } from "@/lib/security";
import { serverEnv } from "@/lib/server-env";

const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
const UUID = /^[0-9a-f-]{36}$/i;

/** Newsletter open pixel (aggregate counts only). */
export async function GET(req: NextRequest) {
  const c = req.nextUrl.searchParams.get("c") ?? "";
  if (UUID.test(c) && serverSecretConfigured()) {
    const { ip, userAgent } = await requestMeta();
    await publicClient().rpc("server_track_event", {
      p_secret: serverEnv.serverSecret, p_event_type: "newsletter_open", p_path: null, p_article_id: null,
      p_campaign_id: c, p_properties: {}, p_visitor_hash: visitorHash(ip, userAgent, "mail"),
    });
  }
  return new NextResponse(PIXEL, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store, max-age=0" } });
}
