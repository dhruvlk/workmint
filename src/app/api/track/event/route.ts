import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { isBot, isSameOrigin, rateLimit, requestMeta, serverSecretConfigured, visitorHash, ipHash } from "@/lib/security";
import { serverEnv } from "@/lib/server-env";

const schema = z.object({
  event: z.enum(["share", "bookmark", "search"]),
  articleId: z.guid().nullable().optional(),
  properties: z.record(z.string(), z.string().max(60)).optional(),
});

export async function POST(req: NextRequest) {
  const { ip, userAgent, origin, host } = await requestMeta();
  if (!serverSecretConfigured() || isBot(userAgent) || !isSameOrigin(origin, host)) return new NextResponse(null, { status: 204 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  if (!(await rateLimit(`event:${ipHash(ip)}`, 60, 3600))) return new NextResponse(null, { status: 204 });
  const { error } = await publicClient().rpc("server_track_event", {
    p_secret: serverEnv.serverSecret,
    p_event_type: parsed.data.event,
    p_path: req.headers.get("referer") ? new URL(req.headers.get("referer")!).pathname : null,
    p_article_id: parsed.data.articleId ?? null,
    p_campaign_id: null,
    p_properties: parsed.data.properties ?? {},
    p_visitor_hash: visitorHash(ip, userAgent),
  });
  if (error) console.error("[track:event]", error.message);
  return new NextResponse(null, { status: 204 });
}
