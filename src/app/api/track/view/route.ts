import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { isBot, isSameOrigin, requestMeta, serverSecretConfigured, visitorHash } from "@/lib/security";
import { serverEnv } from "@/lib/server-env";

const schema = z.object({
  path: z.string().startsWith("/").max(300),
  articleId: z.guid().nullable().optional(),
});

export async function POST(req: NextRequest) {
  const { ip, userAgent, origin, host } = await requestMeta();
  if (!serverSecretConfigured() || isBot(userAgent) || !isSameOrigin(origin, host)) return new NextResponse(null, { status: 204 });
  if (req.headers.get("sec-purpose")?.includes("prefetch")) return new NextResponse(null, { status: 204 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const path = parsed.data.path.split("?")[0].split("#")[0];
  if (path.startsWith("/admin") || path.startsWith("/preview") || path.startsWith("/api")) return new NextResponse(null, { status: 204 });
  const { error } = await publicClient().rpc("server_track_page_view", {
    p_secret: serverEnv.serverSecret,
    p_path: path,
    p_article_id: parsed.data.articleId ?? null,
    p_visitor_hash: visitorHash(ip, userAgent),
  });
  if (error) console.error("[track:view]", error.message);
  return new NextResponse(null, { status: 204 });
}
