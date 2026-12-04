import "server-only";
import { BRAND } from "@/lib/brand";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function emailLayout({ siteName, siteUrl, preheader, body, unsubscribeUrl }: {
  siteName: string; siteUrl: string; preheader?: string; body: string; unsubscribeUrl?: string;
}) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(siteName)}</title></head>
<body style="margin:0;background:${BRAND.white};font-family:Georgia,'Times New Roman',serif;color:${BRAND.navy}">
<span style="display:none;opacity:0;max-height:0;overflow:hidden">${esc(preheader ?? "")}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.white};padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${BRAND.white};border:1px solid ${BRAND.ice};border-radius:10px;border-top:4px solid ${BRAND.aqua}">
<tr><td style="padding:28px 36px 8px"><a href="${esc(siteUrl)}" style="text-decoration:none;color:${BRAND.navy};font-family:Georgia,'Times New Roman',serif;font-size:28px;letter-spacing:-0.01em"><img src="${esc(siteUrl.replace(/\/$/, ""))}/brand/workmint-logo-email.png" width="200" height="40" alt="${esc(siteName)}" style="display:block;border:0;outline:none;width:200px;height:40px;max-width:200px"></a><div style="margin-top:18px;height:1px;background:${BRAND.navy};font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td style="padding:8px 36px 32px;font-size:17px;line-height:1.7;color:${BRAND.navy}">${body}</td></tr>
<tr><td style="padding:20px 36px;border-top:1px solid ${BRAND.ice};font-family:Arial,sans-serif;font-size:12px;color:${BRAND.navy}">
You are receiving this because you subscribed at ${esc(siteUrl.replace(/^https?:\/\//, ""))}.
${unsubscribeUrl ? `<br><a href="${esc(unsubscribeUrl)}" style="color:${BRAND.navy}">Unsubscribe</a> at any time — one click, no questions.` : ""}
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
