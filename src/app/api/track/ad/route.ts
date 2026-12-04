import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { isBot, isSameOrigin, requestMeta, serverSecretConfigured, visitorHash } from "@/lib/security";
import { serverEnv } from "@/lib/server-env";

const schema = z.object({
  adId: z.guid(),
  placement: z.string().regex(/^[a-z0-9_]{1,60}$/),
  event: z.literal("impression"),
});

/** Viewable-impression beacon.  Deduplicated per visitor/ad/placement/day in Postgres. */
export async function POST(req: NextRequest) {
  const { ip, userAgent, origin, host } = await requestMeta();
  if (!serverSecretConfigured() || isBot(userAgent) || !isSameOrigin(origin, host)) return new NextResponse(null, { status: 204 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const { error } = await publicClient().rpc("server_record_ad_event", {
    p_secret: serverEnv.serverSecret,
    p_ad_id: parsed.data.adId,
    p_placement_key: parsed.data.placement,
    p_event: "impression",
    p_visitor_hash: visitorHash(ip, userAgent, "ad"),
  });
  if (error) console.error("[track:ad]", error.message);
  return new NextResponse(null, { status: 204 });
}
