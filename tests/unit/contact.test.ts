import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EmailMessage, SendResult } from "@/lib/email/resend";
import {
  CONTACT_MAX_PER_HOUR, contactFingerprint, pickContactRecipient, processContactSubmission,
  type ContactDeps, type ContactInput,
} from "@/lib/contact";
import { contactEmail, formatSubmittedAt } from "@/lib/email/templates";
import { cleanLine, cleanMultiline } from "@/lib/text";
import { contactSchema } from "@/lib/validation";

const input: ContactInput = {
  kind: "contact",
  name: "Asha Rao",
  email: "asha@example.com",
  subject: "Partnership question",
  message: "Hello team,\n\nI would like to talk about a partnership.",
};
const ctx = { ipHash: "iphash", siteName: "Workmint", siteUrl: "https://www.workmint.blog", recipient: "inbox@example.com" };

/** In-memory stand-ins that behave like the real rate limiter (fixed window counter). */
function harness(overrides: Partial<ContactDeps> = {}) {
  const hits = new Map<string, number>();
  const sent: EmailMessage[] = [];
  const stored: ContactInput[] = [];
  const logs: [string, Record<string, unknown>][] = [];
  const deps: ContactDeps = {
    rateLimit: async (bucket, max) => {
      const n = (hits.get(bucket) ?? 0) + 1;
      hits.set(bucket, n);
      return n <= max;
    },
    store: async (i) => { stored.push(i); return { ok: true }; },
    emailConfigured: () => true,
    send: async (m): Promise<SendResult> => { sent.push(m); return { ok: true, id: "email_1" }; },
    now: () => new Date("2026-12-18T09:55:38Z"),
    log: (event, detail) => { logs.push([event, detail]); },
    ...overrides,
  };
  return { deps, sent, stored, logs };
}

describe("processContactSubmission", () => {
  it("stores the message and emails every field to the recipient with Reply-To set to the visitor", async () => {
    const h = harness();
    const r = await processContactSubmission(input, ctx, h.deps);
    expect(r).toEqual({ outcome: "sent", stored: true, emailId: "email_1" });
    expect(h.stored).toHaveLength(1);
    expect(h.sent).toHaveLength(1);
    const m = h.sent[0];
    expect(m.to).toBe("inbox@example.com");
    expect(m.replyTo).toBe("asha@example.com");
    expect(m.from).toBeUndefined(); // falls back to the verified EMAIL_FROM, never the visitor
    expect(m.subject).toBe("New contact message: Partnership question");
    for (const part of ["Asha Rao", "asha@example.com", "Partnership question", "I would like to talk about a partnership."]) {
      expect(m.html).toContain(part);
      expect(m.text).toContain(part);
    }
    expect(m.html).toContain("New Contact Form Submission");
    expect(m.text).toContain("18 Dec 2026, 3:25 pm IST (09:55 UTC)");
    expect(m.idempotencyKey).toMatch(/^contact-[0-9a-f]{40}-\d+$/);
  });

  it("reports failure, not success, when the provider rejects the email", async () => {
    const h = harness({ send: async () => ({ ok: false, status: 403, error: "The workmint.blog domain is not verified" }) });
    const r = await processContactSubmission(input, ctx, h.deps);
    expect(r.outcome).toBe("delivery_failed");
    expect(r.stored).toBe(true); // the message is still safe in the admin inbox
    expect(h.logs[0][0]).toBe("delivery_failed");
    expect(JSON.stringify(h.logs)).not.toContain("asha@example.com");
    expect(JSON.stringify(h.logs)).not.toContain("partnership");
  });

  it("reports failure when no provider or no recipient is configured, and never calls the provider", async () => {
    const noProvider = harness({ emailConfigured: () => false });
    expect((await processContactSubmission(input, ctx, noProvider.deps)).outcome).toBe("not_configured");
    expect(noProvider.sent).toHaveLength(0);
    expect(noProvider.stored).toHaveLength(1);

    const noRecipient = harness();
    expect((await processContactSubmission(input, { ...ctx, recipient: "" }, noRecipient.deps)).outcome).toBe("not_configured");
    expect(noRecipient.sent).toHaveLength(0);
  });

  it("lets a visitor retry after a failed send without creating a second inbox row", async () => {
    let fail = true;
    const sent: EmailMessage[] = [];
    const h = harness({
      send: async (m) => {
        if (fail) return { ok: false, status: 500, error: "provider down" };
        sent.push(m);
        return { ok: true, id: "email_2" };
      },
    });
    expect((await processContactSubmission(input, ctx, h.deps)).outcome).toBe("delivery_failed");
    fail = false;
    const retry = await processContactSubmission(input, ctx, h.deps);
    expect(retry).toEqual({ outcome: "sent", stored: false, emailId: "email_2" });
    expect(h.stored).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });

  it("uses the same idempotency key and payload for an immediate duplicate, and stores it once", async () => {
    const h = harness();
    await processContactSubmission(input, ctx, h.deps);
    await processContactSubmission(input, ctx, h.deps);
    expect(h.stored).toHaveLength(1);
    expect(h.sent).toHaveLength(2); // both reach the provider, which de-duplicates on the key
    expect(h.sent[0].idempotencyKey).toBe(h.sent[1].idempotencyKey);
    expect(h.sent[0].html).toBe(h.sent[1].html);
    expect(h.sent[0].text).toBe(h.sent[1].text);
  });

  it("rate limits a visitor after the hourly allowance and sends nothing more", async () => {
    const h = harness();
    for (let i = 0; i < CONTACT_MAX_PER_HOUR; i++) {
      const r = await processContactSubmission({ ...input, message: `${input.message} #${i}` }, ctx, h.deps);
      expect(r.outcome).toBe("sent");
    }
    const blocked = await processContactSubmission({ ...input, message: "one more message please" }, ctx, h.deps);
    expect(blocked).toEqual({ outcome: "rate_limited", stored: false });
    expect(h.sent).toHaveLength(CONTACT_MAX_PER_HOUR);
    expect(h.stored).toHaveLength(CONTACT_MAX_PER_HOUR);
  });

  it("neutralises header injection and markup in visitor input", async () => {
    const h = harness();
    await processContactSubmission(
      {
        kind: "contact",
        name: "Eve\r\nBcc: victim@example.com",
        email: "EVE@Example.com",
        subject: "Hi\nBcc: someone@example.com",
        message: '<script>alert(1)</script><img src=x onerror=alert(1)> & "quotes"\u0000',
      },
      ctx, h.deps,
    );
    const m = h.sent[0];
    expect(m.subject).not.toMatch(/[\r\n]/);
    expect(m.replyTo).toBe("eve@example.com");
    expect(m.html).not.toContain("<script>");
    expect(m.html).not.toContain("<img src=x");
    expect(m.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(m.html).toContain("&amp; &quot;quotes&quot;");
    expect(m.text).toContain('<script>alert(1)</script>'); // plain text part is not HTML, so nothing to escape
    expect(m.text).not.toContain("\u0000");
  });

  it("delivers a maximum-length message intact", async () => {
    const long = "A".repeat(7989) + "\nend of msg";
    const h = harness();
    const r = await processContactSubmission({ ...input, message: long }, ctx, h.deps);
    expect(r.outcome).toBe("sent");
    expect(h.sent[0].text).toContain("end of msg");
    expect(long).toHaveLength(8000);
    expect(h.stored[0].message).toHaveLength(8000);
  });

  it("labels writer pitches separately", async () => {
    const h = harness();
    await processContactSubmission({ ...input, kind: "pitch" }, ctx, h.deps);
    expect(h.sent[0].subject).toBe("New writer pitch: Partnership question");
    expect(h.sent[0].html).toContain("New Writer Pitch");
  });
});

describe("contact helpers", () => {
  it("fingerprints by content and ignores email case", () => {
    expect(contactFingerprint(input)).toBe(contactFingerprint({ ...input, email: "ASHA@example.com" }));
    expect(contactFingerprint(input)).not.toBe(contactFingerprint({ ...input, message: "different" }));
  });

  it("picks the first configured recipient", () => {
    expect(pickContactRecipient("", "  ", "team@example.com", "other@example.com")).toBe("team@example.com");
    expect(pickContactRecipient("", undefined, null)).toBe("");
  });

  it("cleans single-line and multi-line text", () => {
    expect(cleanLine("  a\r\n b\t c​ ")).toBe("a b c");
    expect(cleanMultiline("line 1\r\n\r\n\r\n\r\nline 2  \n")).toBe("line 1\n\nline 2");
  });

  it("formats the submission time in India time with UTC alongside", () => {
    expect(formatSubmittedAt(new Date("2026-12-18T20:05:00Z"))).toBe("19 Dec 2026, 1:35 am IST (20:05 UTC)");
  });

  it("keeps line breaks in the HTML body and offers a reply link", () => {
    const mail = contactEmail({ ...input, siteName: "Workmint", siteUrl: "https://www.workmint.blog", submittedAt: new Date("2026-12-18T09:55:00Z") });
    expect(mail.html).toContain("Hello team,<br><br>I would like");
    expect(mail.html).toContain("mailto:asha%40example.com?subject=Re%3A%20Partnership%20question");
    expect(mail.html).toContain("/brand/workmint-logo-email.png");
    expect(mail.html).not.toContain("because you subscribed");
  });
});

describe("contactSchema", () => {
  const valid = { name: "Asha Rao", email: "asha@example.com", subject: "Hello", message: "A real message body." };
  it("accepts a valid submission", () => {
    expect(contactSchema.safeParse(valid).success).toBe(true);
  });
  it("counts a browser CRLF line break as one character, like the textarea maxlength does", () => {
    const body = "line one\r\n" + "x".repeat(7991); // 8,001 chars on the wire, 8,000 as typed
    const r = contactSchema.safeParse({ ...valid, message: body });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.message).toHaveLength(8000);
  });
  it.each([
    ["invalid email", { ...valid, email: "not-an-email" }],
    ["email with a line break", { ...valid, email: "a@example.com\nbcc:x@example.com" }],
    ["empty name", { ...valid, name: "" }],
    ["empty subject", { ...valid, subject: " " }],
    ["empty message", { ...valid, message: "" }],
    ["message too short", { ...valid, message: "hi" }],
    ["message too long", { ...valid, message: "x".repeat(8001) }],
    ["filled honeypot", { ...valid, website_url: "https://spam.example" }],
  ])("rejects %s", (_label, data) => {
    expect(contactSchema.safeParse(data).success).toBe(false);
  });
});

describe("sendEmail", () => {
  const env = { ...process.env };
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => { process.env = { ...env }; vi.unstubAllGlobals(); });

  async function load(vars: Record<string, string>) {
    Object.assign(process.env, { RESEND_API_KEY: "", EMAIL_FROM: "", RESEND_API_URL: "" }, vars);
    return (await import("@/lib/email/resend")).sendEmail;
  }
  const msg = { to: "inbox@example.com", subject: "s", html: "<p>h</p>", text: "h", replyTo: "visitor@example.com", idempotencyKey: "contact-abc-1" };

  it("never calls the provider when it is not configured", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const sendEmail = await load({});
    expect(await sendEmail(msg)).toMatchObject({ ok: false, skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends from the verified address with reply_to, text fallback and idempotency key", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "re_123" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const sendEmail = await load({ RESEND_API_KEY: "test-key", EMAIL_FROM: "Workmint <hello@mail.example>" });
    expect(await sendEmail(msg)).toEqual({ ok: true, id: "re_123" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("contact-abc-1");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ from: "Workmint <hello@mail.example>", to: ["inbox@example.com"], reply_to: "visitor@example.com", text: "h", html: "<p>h</p>" });
  });

  it("returns the provider's rejection with its status", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "domain is not verified" }), { status: 403 })));
    const sendEmail = await load({ RESEND_API_KEY: "test-key", EMAIL_FROM: "hello@mail.example" });
    expect(await sendEmail(msg)).toEqual({ ok: false, status: 403, error: "domain is not verified" });
  });

  it("returns a failure instead of throwing on a network error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("connect ETIMEDOUT"); }));
    const sendEmail = await load({ RESEND_API_KEY: "test-key", EMAIL_FROM: "hello@mail.example" });
    expect(await sendEmail(msg)).toEqual({ ok: false, error: "connect ETIMEDOUT" });
  });
});
