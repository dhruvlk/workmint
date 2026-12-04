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
}

export type SendResult = { ok: true; id?: string } | { ok: false; error: string; skipped?: boolean };

/**
 * Minimal Resend adapter (REST, no SDK).  When RESEND_API_KEY / EMAIL_FROM are
 * missing it never pretends to send: it returns { ok:false, skipped:true }.
 */
export async function sendEmail(msg: EmailMessage): Promise<SendResult> {
  if (!isEmailConfigured()) return { ok: false, skipped: true, error: "Email provider not configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${serverEnv.resendApiKey}`, "Content-Type": "application/json" },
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
    if (!res.ok) return { ok: false, error: json.message ?? `Resend error ${res.status}` };
    return { ok: true, id: json.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Network error" };
  }
}

/** Batch send (max 100 per request, per Resend limits). */
export async function sendBatch(messages: EmailMessage[]): Promise<{ sent: number; failed: number; error?: string }> {
  if (!isEmailConfigured()) return { sent: 0, failed: messages.length, error: "Email provider not configured" };
  let sent = 0;
  let failed = 0;
  let lastError: string | undefined;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${serverEnv.resendApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(
          chunk.map((m) => ({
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
      if (res.ok) sent += chunk.length;
      else {
        failed += chunk.length;
        const j = (await res.json().catch(() => ({}))) as { message?: string };
        lastError = j.message ?? `Resend error ${res.status}`;
      }
    } catch (e) {
      failed += chunk.length;
      lastError = e instanceof Error ? e.message : "Network error";
    }
  }
  return { sent, failed, error: lastError };
}
