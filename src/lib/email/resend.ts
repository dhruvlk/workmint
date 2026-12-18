import "server-only";
import { serverEnv, isEmailConfigured } from "@/lib/server-env";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  /**
   * Resend de-duplicates requests that repeat the same key and payload for 24 hours.
   * The payload must be identical on a retry, or Resend answers 409.
   */
  idempotencyKey?: string;
}

export type SendResult =
  | { ok: true; id?: string }
  | { ok: false; error: string; skipped?: boolean; status?: number };

/** A slow provider must not hold a visitor's request open indefinitely. */
const SEND_TIMEOUT_MS = 10_000;

/**
 * Minimal Resend adapter (REST, no SDK).  When RESEND_API_KEY / EMAIL_FROM are
 * missing it never pretends to send: it returns { ok:false, skipped:true }.
 */
export async function sendEmail(msg: EmailMessage): Promise<SendResult> {
  if (!isEmailConfigured()) return { ok: false, skipped: true, error: "Email provider not configured" };
  try {
    const res = await fetch(`${serverEnv.resendApiUrl}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serverEnv.resendApiKey}`,
        "Content-Type": "application/json",
        ...(msg.idempotencyKey ? { "Idempotency-Key": msg.idempotencyKey } : {}),
      },
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      body: JSON.stringify({
        from: msg.from || serverEnv.emailFrom,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        reply_to: msg.replyTo || undefined,
        headers: msg.headers,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) return { ok: false, status: res.status, error: json.message ?? `Resend error ${res.status}` };
    return { ok: true, id: json.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Network error" };
  }
}

/**
 * One Resend batch request (≤100 messages) guarded by an idempotency key, so a
 * retried request with the same recipients and content is never delivered twice
 * (Resend remembers keys for 24 hours). Never throws.
 */
export async function sendBatchOnce(
  messages: EmailMessage[],
  idempotencyKey: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isEmailConfigured()) return { ok: false, error: "Email provider not configured" };
  if (!messages.length) return { ok: true };
  if (messages.length > 100) return { ok: false, error: "Batch larger than 100 messages" };
  try {
    const res = await fetch(`${serverEnv.resendApiUrl}/emails/batch`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serverEnv.resendApiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(
        messages.map((m) => ({
          from: m.from || serverEnv.emailFrom,
          to: [m.to],
          subject: m.subject,
          html: m.html,
          text: m.text,
          reply_to: m.replyTo || undefined,
          headers: m.headers,
        })),
      ),
    });
    if (res.ok) return { ok: true };
    const j = (await res.json().catch(() => ({}))) as { message?: string; name?: string };
    return { ok: false, error: `Resend ${res.status}${j.name ? ` ${j.name}` : ""}: ${j.message ?? "request failed"}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Network error" };
  }
}
