import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { serverEnv } from "@/lib/server-env";
import { publicClient } from "@/lib/supabase/public";

const BOT_RE =
  /bot|crawl|spider|slurp|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|discordbot|preview|headless|phantomjs|selenium|puppeteer|playwright|lighthouse|pagespeed|curl|wget|python-requests|httpclient|axios|node-fetch|go-http-client|java\/|okhttp|scrapy|ahrefs|semrush|mj12|dotbot|petalbot|bytespider|gptbot|ccbot|claudebot|perplexity/i;

export function isBot(userAgent: string | null | undefined) {
  if (!userAgent || userAgent.length < 20) return true;
  return BOT_RE.test(userAgent);
}

export async function requestMeta() {
  const h = await headers();
  const ip =
    h.get("x-real-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("cf-connecting-ip") ??
    "0.0.0.0";
  const userAgent = h.get("user-agent") ?? "";
  return { ip, userAgent, origin: h.get("origin"), host: h.get("host"), referer: h.get("referer") };
}

/** Salted, daily-rotating hash.  Raw IPs are never stored. */
export function visitorHash(ip: string, userAgent: string, scope = "visit") {
  const day = new Date().toISOString().slice(0, 10);
  return createHash("sha256").update(`${serverEnv.hashSalt}|${scope}|${day}|${ip}|${userAgent}`).digest("hex").slice(0, 40);
}

/** Stable (non-rotating) hash used for rate-limit buckets and abuse review. */
export function ipHash(ip: string) {
  return createHash("sha256").update(`${serverEnv.hashSalt}|ip|${ip}`).digest("hex").slice(0, 40);
}

export function serverSecretConfigured() {
  return serverEnv.serverSecret.length >= 32;
}

export class ConfigError extends Error {}

export function requireServerSecret() {
  if (!serverSecretConfigured()) {
    throw new ConfigError(
      "WORKMINT_SERVER_SECRET is not configured. Copy it from Supabase: select value from internal.config where key = 'server_secret';",
    );
  }
  return serverEnv.serverSecret;
}

/** DB-backed fixed-window rate limit (works across serverless instances). */
export async function rateLimit(bucket: string, max: number, windowSeconds: number) {
  const secret = requireServerSecret();
  const { data, error } = await publicClient().rpc("server_rate_limit", {
    p_secret: secret,
    p_bucket: bucket,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit]", error.message);
    return false; // fail closed for public writes
  }
  return data === true;
}

/** Same-origin check for state-changing route handlers (CSRF defence). */
export function isSameOrigin(origin: string | null, host: string | null) {
  if (!origin) return true; // non-browser or same-origin navigation without Origin header
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function countLinks(text: string) {
  return (text.match(/https?:\/\/|www\./gi) ?? []).length;
}
