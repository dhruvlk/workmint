import { NextResponse, type NextRequest } from "next/server";
import { publicClient } from "@/lib/supabase/public";
import { isBot, requestMeta, serverSecretConfigured, visitorHash } from "@/lib/security";
import { serverEnv } from "@/lib/server-env";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Click-through: records a (deduplicated, bot-filtered) click, then redirects
 * to the advertiser URL stored in the database — never to a URL taken from the
 * request, so this can't be abused as an open redirect.
 */
export async function GET(req: NextRequest) {
  const adId = req.nextUrl.searchParams.get("ad") ?? "";
  const placement = req.nextUrl.searchParams.get("p") ?? "";
  if (!UUID.test(adId)) return NextResponse.redirect(new URL("/", req.url));
  const client = publicClient();
  const { data: destination } = await client.rpc("ad_destination", { p_ad_id: adId });
  if (typeof destination !== "string" || !/^https?:\/\//.test(destination)) return NextResponse.redirect(new URL("/", req.url));

  const { ip, userAgent } = await requestMeta();
  const prefetch = req.headers.get("sec-purpose")?.includes("prefetch") || req.headers.get("purpose") === "prefetch";
  if (serverSecretConfigured() && !isBot(userAgent) && !prefetch && /^[a-z0-9_]{1,60}$/.test(placement)) {
    const { error } = await client.rpc("server_record_ad_event", {
      p_secret: serverEnv.serverSecret,
      p_ad_id: adId,
      p_placement_key: placement,
      p_event: "click",
      p_visitor_hash: visitorHash(ip, userAgent, "ad"),
    });
    if (error) console.error("[ads:click]", error.message);
  }
  const res = NextResponse.redirect(destination, 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
