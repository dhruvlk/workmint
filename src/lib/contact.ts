import "server-only";
import { createHash } from "node:crypto";
import type { EmailMessage, SendResult } from "@/lib/email/resend";
import { contactEmail } from "@/lib/email/templates";
import { cleanLine, cleanMultiline } from "@/lib/text";

export interface ContactInput {
  kind: "contact" | "pitch";
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactContext {
  /** Stable hash of the visitor's IP; raw IPs are never stored. */
  ipHash: string;
  siteName: string;
  siteUrl: string;
  /** Inbox that receives the message. Empty means nobody has configured one. */
  recipient: string;
}

/** Side effects, injected so the flow can be tested without a database or an email provider. */
export interface ContactDeps {
  rateLimit(bucket: string, max: number, windowSeconds: number): Promise<boolean>;
  /** Saves the message to the admin inbox (Admin → Messages). */
  store(input: ContactInput): Promise<{ ok: boolean; error?: string }>;
  emailConfigured(): boolean;
  send(message: EmailMessage): Promise<SendResult>;
  now(): Date;
  log(event: string, detail: Record<string, unknown>): void;
}

export type ContactOutcome = "sent" | "rate_limited" | "not_configured" | "delivery_failed";

export interface ContactResult {
  outcome: ContactOutcome;
  /** True when this request wrote the message to the admin inbox. */
  stored: boolean;
  emailId?: string;
}

/** Submissions allowed per visitor per hour. Failed attempts count, so retries stay possible but bounded. */
export const CONTACT_MAX_PER_HOUR = 5;

/** Identifies a message by its content, so an identical resubmission can be recognised. */
export function contactFingerprint(input: ContactInput) {
  return createHash("sha256")
    .update([input.kind, input.email.toLowerCase(), input.subject, input.message].join("\u001f"))
    .digest("hex")
    .slice(0, 40);
}

export function pickContactRecipient(...candidates: (string | null | undefined)[]) {
  return candidates.map((c) => (c ?? "").trim()).find(Boolean) ?? "";
}

/**
 * Validated contact submission → admin inbox + notification email.
 *
 * The outcome is "sent" only when the email provider accepted the message.
 * Duplicates are handled in two places: the inbox row is written once per
 * identical message per day, and the email carries an idempotency key so an
 * identical resubmission within the same minute is not delivered twice.
 */
export async function processContactSubmission(
  raw: ContactInput,
  ctx: ContactContext,
  deps: ContactDeps,
): Promise<ContactResult> {
  const input: ContactInput = {
    kind: raw.kind,
    name: cleanLine(raw.name, 120),
    email: cleanLine(raw.email, 254).toLowerCase(),
    subject: cleanLine(raw.subject, 200),
    message: cleanMultiline(raw.message, 8000),
  };

  if (!(await deps.rateLimit(`contact:${ctx.ipHash}`, CONTACT_MAX_PER_HOUR, 3600))) {
    return { outcome: "rate_limited", stored: false };
  }

  const fingerprint = contactFingerprint(input);

  // Keep a durable copy first, so a message survives an email outage. A retry
  // of the same message (after a failed send) must not create a second row.
  let stored = false;
  if (await deps.rateLimit(`contactmsg:${fingerprint}`, 1, 86400)) {
    const saved = await deps.store(input);
    stored = saved.ok;
    if (!saved.ok) deps.log("store_failed", { error: saved.error ?? "unknown" });
  }

  if (!ctx.recipient || !deps.emailConfigured()) {
    deps.log("not_configured", { hasRecipient: Boolean(ctx.recipient), providerConfigured: deps.emailConfigured(), stored });
    return { outcome: "not_configured", stored };
  }

  // Minute precision keeps the payload identical for an immediate resubmission,
  // which is what lets the provider recognise the idempotency key.
  const minute = Math.floor(deps.now().getTime() / 60_000);
  const mail = contactEmail({ ...input, siteName: ctx.siteName, siteUrl: ctx.siteUrl, submittedAt: new Date(minute * 60_000) });

  const sent = await deps.send({
    to: ctx.recipient,
    replyTo: input.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    idempotencyKey: `contact-${fingerprint}-${minute}`,
  });

  if (!sent.ok) {
    deps.log("delivery_failed", { status: sent.status ?? null, error: sent.error, stored });
    return { outcome: "delivery_failed", stored };
  }
  return { outcome: "sent", stored, emailId: sent.id };
}
