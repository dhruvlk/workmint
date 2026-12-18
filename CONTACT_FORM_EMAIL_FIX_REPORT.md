# Contact Form Email Fix Report

Date: 18 December 2026
Page: https://www.workmint.blog/contact
Company inbox: workmintindia@gmail.com

## Status in one paragraph

The code fix is complete and tested locally, but it is **not deployed and no email has been delivered to the company inbox yet**. Delivery cannot work until the email provider (Resend) is given a sender it is allowed to send from: the `workmint.blog` domain has no Resend DNS records at all today. That is a configuration step only the account owner can do (section 7). Once that is done and this change is deployed, one production test email is still needed to confirm real inbox delivery (section 10).

Nothing in this report claims a successful delivery. None has been observed.

## 1. Root cause

There are two causes. The first is in the code and is fixed. The second is in the provider configuration and still needs action.

### Cause A: the code reported success without checking the email (verified, fixed)

Traced flow before the fix:

1. `ContactForm` in `src/components/site/public-forms.tsx` posts to the server action `submitContactAction` in `src/app/actions/public.ts`.
2. The action validated the input, saved the message to the `contact_messages` table, then called `notifyAdmin(...)`.
3. `notifyAdmin` called `sendEmail(...)` and **threw the result away**. A rejected email was not logged and did not change the response.
4. The visitor was always shown "Thanks, we'll get back to you".

Further defects in the same path:

| Defect | Effect |
| --- | --- |
| Result of `sendEmail` ignored | Visitor told "sent" when nothing was sent; no server log to diagnose it |
| Email contained only "From" and "Subject" | The message body was never included, so even a delivered email was useless |
| No `Reply-To` | The company could not reply directly to the visitor |
| No plain-text part | HTML only |
| Recipient was `ADMIN_NOTIFICATION_EMAIL` only | If that variable is empty the email is silently skipped; the Contact email set in the admin panel was ignored |

Evidence from production (read-only checks):

- `contact_messages` holds one row created on 18 Dec 2026 at 09:55 UTC, and the rate-limit table shows one `contact:` hit in the same hour. So a real submission reached the backend, passed spam checks and was stored, and the visitor saw the success message. The email step is the part that failed.

### Cause B: Resend has no sender it can use for this site (verified by DNS, needs action)

Public DNS for `workmint.blog`, looked up on 18 Dec 2026:

| Record | Result |
| --- | --- |
| `resend._domainkey.workmint.blog` (DKIM) | does not exist |
| `send.workmint.blog` (MX and SPF used by Resend) | does not exist |
| `workmint.blog` TXT | `v=spf1 -all` (no server may send mail) |
| `workmint.blog` MX | null MX (domain receives no mail) |
| `_dmarc.workmint.blog` | `v=DMARC1; p=reject` |

A domain is only "verified" in Resend after its DKIM and `send` records exist. They do not, so Resend cannot be sending from any `@workmint.blog` address. Resend also refuses a `From` on a domain you do not own, such as `gmail.com`.

Related observation: the local `.env.local` has `EMAIL_FROM` set to a `gmail.com` address, which Resend always rejects. The project's own `docs/scheduled-jobs.md` already states that Gmail addresses cannot be used.

What could not be verified: the production values of `RESEND_API_KEY`, `EMAIL_FROM` and `ADMIN_NOTIFICATION_EMAIL`. All three names exist in Vercel (Production and Preview), but Vercel returns a placeholder instead of the value for these variables, and I had no access to the Resend dashboard. So I cannot state the exact rejection Resend returned in production. After this change is deployed, the server log will state it (section 4, "Logging").

## 2. Files modified

Changed:

| File | Change |
| --- | --- |
| `src/app/actions/public.ts` | `submitContactAction` rewritten: sends the full message, checks the provider result, returns honest success or failure, echoes the visitor's values back on failure |
| `src/lib/email/templates.ts` | New `contactEmail` template (HTML and plain text) and `formatSubmittedAt`; `emailLayout` accepts a custom footer |
| `src/lib/email/resend.ts` | Idempotency key support, 10 second timeout, provider HTTP status returned with failures, API base URL overridable for tests |
| `src/lib/server-env.ts` | New optional `CONTACT_FORM_TO_EMAIL` and `RESEND_API_URL` |
| `src/lib/validation.ts` | `FormState.values`; friendly length messages; browser line breaks counted correctly |
| `src/components/site/public-forms.tsx` | `ContactForm`: keeps values on failure, clears on success, "Sending…" label |
| `src/components/site/form-bits.tsx` | `SubmitButton` accepts an optional `pendingLabel` (other forms unchanged) |
| `README.md`, `docs/scheduled-jobs.md`, `.env.local.example` | Document `CONTACT_FORM_TO_EMAIL` (`.env.local.example` is ignored by git, so that edit is local only) |

Added:

| File | Purpose |
| --- | --- |
| `src/lib/contact.ts` | The contact flow: clean input, rate limit, store, send, report outcome |
| `src/lib/text.ts` | Plain-text cleaners for single-line and multi-line input |
| `tests/unit/contact.test.ts` | 28 tests for the flow, template, validation and provider adapter |

Not touched: comments, newsletter, advertiser inquiry behaviour, the admin panel, the database schema, and every other page. The "Write for us" pitch form shares the contact form component, so it gets the same reliability fix and keeps its own success wording.

## 3. Email provider used

Resend, the provider already integrated in the project (REST API over `fetch`, no SDK). No new provider or dependency was added. SMTP was not needed.

## 4. Backend implementation details

Order of operations in `submitContactAction` and `processContactSubmission`:

1. Validate with `contactSchema` (zod). On failure, return field errors plus the visitor's values.
2. Spam checks: honeypot field, minimum fill time, bot user-agent filter.
3. Clean the input: control and invisible characters removed, single-line fields stripped of line breaks.
4. Rate limit per visitor: 5 submissions per hour (database-backed, fails closed).
5. Save to `contact_messages` first, so the message is in Admin → Messages even if email fails. An identical message is saved once per 24 hours, so a retry after a failed send does not create a second row.
6. Send the email through Resend.
7. Return success **only** if Resend accepted the email. Otherwise return a visitor-safe error.

The email:

| Field | Value |
| --- | --- |
| To | First of: `CONTACT_FORM_TO_EMAIL`, the Contact email in Admin → Settings → General (currently `workmintindia@gmail.com`), `ADMIN_NOTIFICATION_EMAIL` |
| From | `EMAIL_FROM` (must be on a Resend-verified domain) |
| Reply-To | The visitor's email, so "Reply" in Gmail goes to the visitor |
| Subject | `New contact message: <visitor's subject>` |
| HTML | WorkMint logo and colours, heading "New Contact Form Submission", name, email, subject, received date and time (India time with UTC), full message with line breaks, a "Reply to <name>" button |
| Plain text | The same content as text |

Duplicate protection:

- The submit button is disabled while a request is in flight.
- The email carries an idempotency key built from the message content and the current minute. Resend drops a repeat with the same key, so an identical resubmission within the same minute is delivered once.
- The inbox row is written once per identical message per day.

Failure handling:

| Situation | Visitor sees | Server |
| --- | --- | --- |
| Resend rejects (for example, unverified domain or bad key) | "We couldn't send your message just now. Please try again in a few minutes or email us directly at <contact email>." | Logs `[contact] delivery_failed` with HTTP status and Resend's reason |
| Resend does not answer within 10 seconds, or network error | Same message | Logs `[contact] delivery_failed` |
| `RESEND_API_KEY` / `EMAIL_FROM` missing, or no recipient configured | Same message | Logs `[contact] not_configured` with which part is missing |
| Rate limited | "You're doing that a little too often. Please wait a few minutes." | none |

Logging: logs contain the event, the provider's status and reason, and whether the message was stored. They never contain the message text, email addresses, or credentials. View them in Vercel → Project → Logs, filter `[contact]`.

Delivery webhooks (evaluated, not implemented): Resend can post `email.delivered`, `email.bounced` and `email.complained` events to a webhook. Using them needs an endpoint, a signing secret from the Resend dashboard and a table to store status. With a single fixed recipient, the accept or reject answer from Resend already covers the failures seen here, so this is recommended as a later addition, not part of this fix.

## 5. Environment variables required

Set in Vercel → Project → Settings → Environment Variables (Production), then redeploy.

| Variable | Required | Value |
| --- | --- | --- |
| `RESEND_API_KEY` | yes | Resend API key with sending access for the verified domain |
| `EMAIL_FROM` | yes | An address on the verified domain, for example `Workmint <contact@workmint.blog>`. Not a Gmail address |
| `CONTACT_FORM_TO_EMAIL` | no | Only to override the recipient. If empty, the Contact email from the admin settings is used, which is already `workmintindia@gmail.com` |
| `ADMIN_NOTIFICATION_EMAIL` | no | Unchanged: used for comment and advertiser notifications, and as the last fallback recipient |
| `RESEND_API_URL` | no | Leave unset. For local tests only |

All of these are server-only. None has a `NEXT_PUBLIC_` prefix and none reaches the browser.

## 6. Security measures

- Server-side validation of every field (lengths, email format); the browser's checks are not trusted.
- HTML injection: every visitor value is HTML-escaped in the email. Tested with `<script>`, `<img onerror>` and link payloads.
- Header injection: line breaks are removed from name, subject and email before they are used in headers; the email schema rejects addresses containing line breaks.
- Spam: honeypot field, minimum fill time, bot user-agent filter, 5 per hour rate limit per visitor (IP is stored only as a salted hash).
- The `From` address is never taken from the visitor.
- Errors shown to visitors contain no provider details.
- Secrets stay on the server and are not logged.

## 7. DNS and provider configuration needed (action for the account owner)

DNS for `workmint.blog` is served by `byte.dns-parking.com` / `pixel.dns-parking.com` (Hostinger's nameservers), so records are added in the Hostinger DNS zone editor.

1. Sign in to Resend → **Domains → Add domain** → `workmint.blog`.
2. Resend shows the exact records for your account. Add them at Hostinger exactly as shown. They have this shape:

   | Type | Name | Value |
   | --- | --- | --- |
   | TXT | `resend._domainkey` | the DKIM key Resend shows (starts with `p=`) |
   | MX | `send` | the `feedback-smtp.<region>.amazonses.com` host Resend shows, priority 10 |
   | TXT | `send` | `v=spf1 include:amazonses.com ~all` |

   The DKIM key is unique to the account, so it must be copied from the Resend dashboard. I cannot supply it.
3. Leave the existing root records as they are. `v=spf1 -all` on the root and `p=reject` on `_dmarc` are compatible: Resend signs with DKIM for `workmint.blog`, which satisfies DMARC.
4. Wait until Resend shows the domain as **Verified**.
5. Create an API key (sending access) and set `RESEND_API_KEY` in Vercel.
6. Set `EMAIL_FROM` to an address on the domain, for example `Workmint <contact@workmint.blog>`.
7. Redeploy.

Stopgap if DNS cannot be done today: Resend allows `EMAIL_FROM="Workmint <onboarding@resend.dev>"` without a domain, but only to the email address that owns the Resend account. If the Resend account was registered with `workmintindia@gmail.com`, contact emails would arrive with this setting. Newsletters to subscribers would still not send, because `EMAIL_FROM` is shared.

## 8. Tests performed

Automated (all pass):

| Check | Result |
| --- | --- |
| `npm run typecheck` | pass |
| `npm run lint` | pass, no warnings |
| `npm test` | 71 tests in 9 files pass (28 new) |
| `npm run build` | pass |

Local end-to-end run: a production build of the site served on `localhost:3111`, pointed at a local mock of the database API and of the Resend API. No production data was written and no real email was sent. Driven through the real form in a browser.

| Scenario | Result |
| --- | --- |
| Valid submission | Success message shown, form cleared; 1 inbox row; 1 email with all four fields, correct To, Reply-To = visitor, HTML and text parts |
| Provider rejects (HTTP 403, unverified domain) | Error shown, all fields kept, no success; server log line written |
| Retry after the provider recovers | Success; still 1 inbox row, 1 email delivered |
| Provider never answers | Button shows "Sending…" and is disabled; error after 10 seconds; fields kept |
| Extra clicks while sending | Ignored: 1 provider call |
| Same message submitted twice | 1 inbox row, 1 email delivered |
| Empty form | Four field errors, nothing stored or sent |
| Invalid email | Field error, other fields kept, nothing sent |
| 8,000 character message with line breaks | Delivered complete |
| 8,001 character message | Rejected with a clear message |
| HTML and script payloads | Escaped in the email, no live markup |
| Sixth submission in an hour | Rate-limit message, fields kept, nothing sent |
| Honeypot field filled | Rejected, nothing stored or sent |
| Phone viewport (375 × 812) | Form fits, no horizontal scroll, submission works |

Found and fixed during testing: browsers send a line break as two characters, so a message near the 8,000 limit was wrongly rejected. Line breaks are now counted the way the text box counts them.

Not tested: real Resend acceptance and real inbox delivery (blocked by section 7); the pitch form in a browser (covered by unit tests only); database integration scripts (`npm run test:db` needs `psql`, which is not installed here).

## 9. Actual delivery verification

**Not done.** No email has been confirmed in `workmintindia@gmail.com`. It cannot be confirmed until the Resend sender is configured and this change is deployed.

## 10. Remaining configuration and deployment steps

1. Complete the Resend and DNS steps in section 7 (account owner).
2. Commit and deploy this change. It is uncommitted in the working tree on `main`; nothing has been pushed.
3. After deployment, send one clearly labelled test message through https://www.workmint.blog/contact and confirm:
   - it arrives in `workmintindia@gmail.com` (check Spam too),
   - name, email, subject and message are all present,
   - pressing Reply addresses the visitor's email.
4. If the form shows the "couldn't send" error instead, open Vercel → Logs, filter `[contact]`, and read the reason Resend gave.

Note on deploying before step 1: the form would then show the honest "couldn't send, email us directly" message instead of a false success, and messages would still be saved in Admin → Messages.

## Acceptance criteria

| Criterion | State |
| --- | --- |
| Visitor can submit the form | Met in local testing |
| Backend processes the request | Met in local testing |
| Company receives the email at workmintindia@gmail.com | **Not met yet**: blocked on Resend sender setup and deployment |
| Name, email, subject and message appear | Met in local testing (email content inspected) |
| Company can reply directly to the visitor | Reply-To verified in the outgoing request; not yet verified in Gmail |
| Success and error messages work | Met in local testing |
| Spam protection and validation work | Met in local testing |
| Production deployment works | **Not done**: nothing deployed |

## Follow-ups noticed, not changed

- Comment and advertiser notifications still ignore email failures (`notifyAdmin`). They do not affect what the visitor is told, but failures are not logged.
- The copy saved to Admin → Messages has line breaks collapsed and `&` stored as `&amp;` (existing `stripTags` behaviour, audit item WM-021). The email has the full original text.
- The existing message stored on 18 Dec 2026 at 09:55 UTC was never emailed. It can be read in Admin → Messages.
