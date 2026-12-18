import "server-only";
import { BRAND } from "@/lib/brand";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function emailLayout({ siteName, siteUrl, preheader, body, unsubscribeUrl, footer }: {
  siteName: string; siteUrl: string; preheader?: string; body: string; unsubscribeUrl?: string;
  /** Replaces the subscriber footer. Trusted HTML: escape any dynamic value before passing it. */
  footer?: string;
}) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(siteName)}</title></head>
<body style="margin:0;background:${BRAND.white};font-family:Georgia,'Times New Roman',serif;color:${BRAND.navy}">
<span style="display:none;opacity:0;max-height:0;overflow:hidden">${esc(preheader ?? "")}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.white};padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${BRAND.white};border:1px solid ${BRAND.ice};border-radius:10px;border-top:4px solid ${BRAND.aqua}">
<tr><td style="padding:28px 36px 8px"><a href="${esc(siteUrl)}" style="text-decoration:none;color:${BRAND.navy};font-family:Georgia,'Times New Roman',serif;font-size:28px;letter-spacing:-0.01em"><img src="${esc(siteUrl.replace(/\/$/, ""))}/brand/workmint-logo-email.png" width="200" height="40" alt="${esc(siteName)}" style="display:block;border:0;outline:none;width:200px;height:40px;max-width:200px"></a><div style="margin-top:18px;height:1px;background:${BRAND.navy};font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td style="padding:8px 36px 32px;font-size:17px;line-height:1.7;color:${BRAND.navy}">${body}</td></tr>
<tr><td style="padding:20px 36px;border-top:1px solid ${BRAND.ice};font-family:Arial,sans-serif;font-size:12px;color:${BRAND.navy}">
${footer ?? `You are receiving this because you subscribed at ${esc(siteUrl.replace(/^https?:\/\//, ""))}.
${unsubscribeUrl ? `<br><a href="${esc(unsubscribeUrl)}" style="color:${BRAND.navy}">Unsubscribe</a> at any time — one click, no questions.` : ""}`}
</td></tr></table></td></tr></table></body></html>`;
}

export function confirmEmail(opts: { siteName: string; siteUrl: string; confirmUrl: string }) {
  return {
    subject: `Confirm your ${opts.siteName} subscription`,
    html: emailLayout({
      ...opts,
      preheader: "One click to confirm your subscription.",
      body: `<p>Thanks for subscribing! Please confirm your email address so we know it’s really you.</p>
<p style="margin:28px 0"><a href="${esc(opts.confirmUrl)}" style="background:${BRAND.aqua};color:${BRAND.navy};padding:12px 22px;border-radius:999px;font-weight:bold;text-decoration:none;font-family:Arial,sans-serif;font-size:14px">Confirm subscription</a></p>
<p style="font-size:14px;color:${BRAND.navy}">If you didn’t request this, simply ignore this email — you won’t be subscribed.</p>`,
    }),
    text: `Confirm your subscription: ${opts.confirmUrl}`,
  };
}

export function welcomeEmail(opts: { siteName: string; siteUrl: string; unsubscribeUrl: string }) {
  return {
    subject: `Welcome to ${opts.siteName}`,
    html: emailLayout({
      ...opts,
      preheader: "You’re in. Here’s what to expect.",
      body: `<p>Welcome aboard — you’re now subscribed.</p><p>Expect one thoughtful email a week with our best new writing. No noise, no spam, and you can leave any time.</p>
<p><a href="${esc(opts.siteUrl)}" style="color:${BRAND.navy}">Start reading →</a></p>`,
    }),
    text: `Welcome to ${opts.siteName}. Unsubscribe: ${opts.unsubscribeUrl}`,
  };
}

export function notificationEmail(opts: { siteName: string; siteUrl: string; title: string; lines: [string, string][]; adminUrl: string }) {
  return {
    subject: `[${opts.siteName}] ${opts.title}`,
    html: emailLayout({
      ...opts,
      body: `<p><strong>${esc(opts.title)}</strong></p><table style="font-family:Arial,sans-serif;font-size:14px">${opts.lines
        .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:${BRAND.navy}">${esc(k)}</td><td>${esc(v)}</td></tr>`)
        .join("")}</table><p><a href="${esc(opts.adminUrl)}" style="color:${BRAND.navy}">Open in admin →</a></p>`,
    }),
  };
}

/**
 * Internal notification for a contact-form (or pitch) submission.
 * Every visitor-supplied value is HTML-escaped here; pass plain text only.
 */
export function contactEmail(opts: {
  siteName: string; siteUrl: string; kind: "contact" | "pitch";
  name: string; email: string; subject: string; message: string; submittedAt: Date;
}) {
  const heading = opts.kind === "pitch" ? "New Writer Pitch" : "New Contact Form Submission";
  const when = formatSubmittedAt(opts.submittedAt);
  const replyHref = `mailto:${encodeURIComponent(opts.email)}?subject=${encodeURIComponent(`Re: ${opts.subject}`)}`;
  const label = `padding:10px 16px 10px 0;vertical-align:top;font-family:Arial,sans-serif;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:${BRAND.navy};opacity:0.7;white-space:nowrap`;
  const value = `padding:10px 0;vertical-align:top;font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:${BRAND.navy};word-break:break-word`;
  const row = (k: string, v: string) => `<tr><td style="${label}">${k}</td><td style="${value}">${v}</td></tr>`;
  const html = emailLayout({
    siteName: opts.siteName,
    siteUrl: opts.siteUrl,
    preheader: `${opts.name}: ${opts.subject}`,
    body: `<h1 style="margin:16px 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.25;font-weight:normal;color:${BRAND.navy}">${heading}</h1>
<p style="margin:0 0 18px;font-family:Arial,sans-serif;font-size:14px;color:${BRAND.navy}">Someone sent a message through the ${esc(opts.siteName)} website.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${BRAND.ice};border-bottom:1px solid ${BRAND.ice}">
${row("Name", esc(opts.name))}
${row("Email", `<a href="mailto:${esc(opts.email)}" style="color:${BRAND.navy}">${esc(opts.email)}</a>`)}
${row("Subject", esc(opts.subject))}
${row("Received", esc(when))}
</table>
<p style="margin:22px 0 8px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:${BRAND.navy};opacity:0.7">Message</p>
<div style="padding:16px 18px;background:#F4FBFB;border-left:3px solid ${BRAND.aqua};border-radius:6px;font-family:Arial,sans-serif;font-size:15px;line-height:1.65;color:${BRAND.navy};word-break:break-word">${esc(opts.message).replace(/\n/g, "<br>")}</div>
<p style="margin:28px 0 6px"><a href="${esc(replyHref)}" style="display:inline-block;background:${BRAND.aqua};color:${BRAND.navy};padding:12px 22px;border-radius:999px;font-weight:bold;text-decoration:none;font-family:Arial,sans-serif;font-size:14px">Reply to ${esc(opts.name)}</a></p>
<p style="margin:10px 0 0;font-family:Arial,sans-serif;font-size:13px;color:${BRAND.navy}">Or simply reply to this email: your reply goes to ${esc(opts.email)}.</p>`,
    footer: `Sent from the ${opts.kind === "pitch" ? "Write for us" : "Contact"} form at ${esc(opts.siteUrl.replace(/^https?:\/\//, ""))}. The sender's address was not verified.`,
  });
  const text = [
    heading.toUpperCase(),
    "",
    `Name:     ${opts.name}`,
    `Email:    ${opts.email}`,
    `Subject:  ${opts.subject}`,
    `Received: ${when}`,
    "",
    "Message:",
    opts.message,
    "",
    "--",
    `Reply to this email to answer ${opts.name} directly (${opts.email}).`,
    `Sent from the contact form at ${opts.siteUrl}`,
  ].join("\n");
  return { subject: `${opts.kind === "pitch" ? "New writer pitch" : "New contact message"}: ${opts.subject}`, html, text };
}

/** "18 Dec 2026, 3:25 pm IST (09:55 UTC)": the team works on India time. */
export function formatSubmittedAt(d: Date) {
  const ist = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
  }).format(d);
  const utc = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return `${ist} IST (${utc} UTC)`;
}
