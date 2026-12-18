# Scheduled jobs on Vercel Hobby

Workmint runs three kinds of scheduled work. The Hobby plan only allows Vercel Cron jobs that run **once a day**, so the hourly work is triggered by a free external scheduler instead.

| What | Endpoint | Who calls it | When |
|---|---|---|---|
| Send due newsletter campaigns, publish due scheduled posts, refresh caches | `/api/cron/newsletter` | **cron-job.org** (free) | every hour, at minute 5 |
| Same job, as a safety net | `/api/cron/newsletter` | Vercel Cron | daily, 06:00 UTC |
| Prune tracking data, publish due posts, refresh caches | `/api/cron/maintenance` | Vercel Cron | daily, 03:30 UTC |

Both endpoints accept `GET` or `POST`, and only with the header `Authorization: Bearer <CRON_SECRET>`. A secret in the URL is never accepted, because URLs end up in logs. If `CRON_SECRET` is missing or shorter than 16 characters, the endpoints refuse to run and return 503.

## How duplicate emails are prevented

1. **One run per campaign.** A run *claims* a due campaign (`scheduled` → `sending`) in a single database statement using `FOR UPDATE SKIP LOCKED`. Two runs at the same moment (for example cron-job.org and Vercel Cron, or Admin → Send now) can never both claim it.
2. **A record for every recipient.** When sending starts, the audience is recorded once in `internal.newsletter_deliveries`. Each batch of up to 100 is marked `sent` or `failed` straight after Resend answers. A resumed run only emails people who are still `pending`, or `failed` with fewer than 3 attempts. Anyone who unsubscribes mid-campaign is skipped.
3. **Idempotency keys.** Every Resend request carries `Idempotency-Key: workmint-campaign/<id>/<hash of recipients>`. If a request is retried after a lost response, Resend replays its earlier answer instead of sending again. Resend remembers keys for 24 hours.
4. **Crash recovery.** A claim is a 15-minute lease, renewed after every batch. If a run dies (timeout, deploy, crash), the next run after the lease expires resumes from the delivery record. After 5 interrupted attempts the campaign is marked `failed` with an explanation, and **Send now** resumes it. People who already got it are never re-sent.
5. **Retries.** Failed recipients are retried automatically after 10 minutes, up to 3 attempts each. A campaign ends as `sent` (with a failed count) or `failed` (nobody reached). The admin shows the last error.
6. **Time budget.** A run stops starting new batches when its budget is used up (240 s by default, or `?budget=` seconds) and hands the rest back to the queue. The next run continues.

If email is not configured (`RESEND_API_KEY` / `EMAIL_FROM`), campaigns stay `scheduled` and go out once it is.

**Scheduled posts** become visible at their publish time without any job, because the database only shows posts whose `published_at` has passed. Pages refresh within about a minute (articles), or 10 minutes (sitemap, RSS). The jobs flip the post's status to `published` and refresh all cached pages when something was published.

## Setup: step by step

### 1. Run the database migration (once)

In **Supabase → SQL Editor → New query**, paste the whole of `supabase/migrations/20261204000012_cron_reliability.sql` and click **Run**.

- It only **adds** things: two columns on `newsletter_campaigns`, the private delivery-record table, and new or updated secret-checked functions. It also stops anonymous users from calling `publish_due_articles()` directly.
- No rows are changed or deleted, and running it twice is harmless.
- Deploy the new code **after** running it. The new code calls the new functions.

Optional check, which is read-only:

```sql
select id, subject, status, scheduled_at from public.newsletter_campaigns where status = 'sending';
```

If this returns **no rows**, which is expected, there is nothing to do. Any row it does return is a campaign stuck from before this change. It can't be resumed automatically, because there is no record of who received it. Check it in the Resend dashboard (Emails → filter by subject):

- **If it went out:** `update public.newsletter_campaigns set status = 'sent', sent_at = now() where id = '<id>';`
- **If nobody received it:** `update public.newsletter_campaigns set status = 'failed', last_error = 'Interrupted before the reliability update' where id = '<id>';` Then use **Send now** in the admin.

### 2. Environment variables in Vercel

**Project → Settings → Environment Variables**, scope **Production**. Use **Sensitive** for the secrets.

| Variable | Required | Value |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase → Project Settings → API Keys (publishable) |
| `NEXT_PUBLIC_SITE_URL` | yes | your production URL, e.g. `https://workmint.com`. **Not** `localhost` |
| `CRON_SECRET` | yes | a new random value of 32+ characters, e.g. `openssl rand -hex 32`. Without it, both jobs refuse to run (503) |
| `WORKMINT_SERVER_SECRET` | yes | the value from `select value from internal.config where key = 'server_secret';` (Supabase SQL Editor) |
| `RESEND_API_KEY` | yes, for email | Resend → API Keys (*Sending access* is enough) |
| `EMAIL_FROM` | yes, for email | e.g. `Workmint <newsletter@yourdomain.com>`. **It must use a domain verified in Resend. Gmail/Outlook addresses cannot be used** |
| `ANALYTICS_HASH_SALT` | optional | any random value; falls back to `WORKMINT_SERVER_SECRET` |
| `ADMIN_NOTIFICATION_EMAIL` | optional | where comment and advertise notifications are emailed |
| `CONTACT_FORM_TO_EMAIL` | optional | where contact-form messages are emailed; defaults to the Contact email in Admin → Settings → General |
| `SUPABASE_SECRET_KEY` | optional | only for inviting staff by email from the admin |

`VERCEL_ENV` and `VERCEL_PROJECT_PRODUCTION_URL` are set by Vercel automatically. Never put a secret in a `NEXT_PUBLIC_` variable, in Git, or in a URL. After changing variables, **redeploy**: Vercel only applies them to new deployments.

### 2b. Resend (email)

1. Create a free account at <https://resend.com>.
2. **Domains → Add domain**, e.g. `yourdomain.com` or a subdomain such as `mail.yourdomain.com`. Add the DNS records Resend shows (SPF/MX and DKIM; DMARC is recommended) at your DNS provider, then wait until the domain shows **Verified**.
3. **API Keys → Create API key** (*Sending access*, this domain). Copy it once into Vercel as `RESEND_API_KEY`.
4. Set `EMAIL_FROM` to an address on that domain.
5. In **Workmint Admin → Settings → Newsletter**, set **From email** and **Reply-to** to addresses on that domain, or clear From email to use `EMAIL_FROM`. The database default is the placeholder `newsletter@workmint.example`. If it is left in place, Resend rejects every newsletter and confirmation email. Read-only check:

   ```sql
   select value->>'from_email' as from_email, value->>'reply_to' as reply_to
   from public.site_settings where key = 'newsletter';
   ```

Free-plan limits apply (100 emails/day, 3,000/month at the time of writing). Campaigns larger than the daily quota fail for the remaining people, who can be retried later with **Send now**.

**What gets sent:** confirmation (double opt-in), welcome and campaign emails. Every link (unsubscribe, confirm, logo, open pixel) is built from `NEXT_PUBLIC_SITE_URL`. On a production deployment a leftover `localhost` value is replaced with the Vercel production domain automatically, but set the real domain anyway. Campaign emails carry `List-Unsubscribe` and one-click unsubscribe headers.

### 2c. Running both newsletter schedules

Vercel Cron (daily) and cron-job.org (hourly) call the same endpoint, and that is intended. It is safe because:

- a campaign is claimed by exactly one run (`FOR UPDATE SKIP LOCKED`, tested with simultaneous runs);
- the claim is a 15-minute lease, and runs last at most 4 minutes, so a live run is never taken over;
- each recipient is recorded as sent or failed, and only people still owed the email are fetched;
- each Resend request has an idempotency key;
- publishing due posts is idempotent (`status = 'scheduled' and published_at <= now()`).

Recommended setup: keep **both**. cron-job.org gives hourly delivery. The daily Vercel run is a safety net that also has a longer time budget (240 s) for large lists. Do not add more schedules: that adds no benefit, though it would cause no harm.

### 3. Deploy

Push to GitHub, or click **Redeploy**. The two daily schedules in `vercel.json` are accepted on Hobby. Vercel may run Hobby crons at any point within the scheduled hour.

### 4. Hourly trigger on cron-job.org (free)

1. Create a free account at <https://cron-job.org> and choose **Create cronjob**.
2. **Title:** `Workmint hourly newsletter`
3. **URL:** `https://YOUR-DOMAIN/api/cron/newsletter?budget=25`
   - `budget=25` keeps each run under cron-job.org's 30-second request limit. Anything not sent in 25 s continues on the next run, which typically covers well over 1,000 emails per run.
4. **Schedule:** *Custom*, `5 * * * *` (every hour at minute 5). Choose your time zone.
5. **Advanced → Request method:** `GET`
6. **Advanced → Headers:** add one header
   - Key: `Authorization`
   - Value: `Bearer YOUR_CRON_SECRET`, using the same value as in Vercel
7. **Notifications:** turn on *notify on failure* and *notify when disabled*.
8. Save, then click **Test run**. A healthy response looks like:
   `{"ok":true,"articlesPublished":0,"campaigns":[],"ms":180}`
   - `401` means the header or secret is wrong. `503` means `CRON_SECRET` isn't set in Vercel, or is too short.

That is the only external setup. If cron-job.org is ever down, the daily Vercel run still sends everything that is due.

### 5. Safe testing in production

Nothing here emails your subscribers.

1. **Authentication**, from any terminal:
   - `curl -i https://YOUR-DOMAIN/api/cron/newsletter` should return **401**.
   - `curl -i -H "Authorization: Bearer $CRON_SECRET" "https://YOUR-DOMAIN/api/cron/newsletter?budget=25"` should return **200** with `{"ok":true,…}`.

   Use the secret from an environment variable or your password manager. Don't paste it into shared notes. The call is harmless: it only sends campaigns that are already scheduled and due.
2. **Email:** with only yourself as an active subscriber, or on a staging project with its own database, create a campaign in Admin → Newsletter and use **Send test** first. That goes only to the address you type. Then schedule it 5 minutes ahead and wait for the next hourly run. Admin should show **Sent** with the right counts.
3. **Logs:** **Vercel → Logs**, filter `"job"`. Each run writes one line such as `{"job":"newsletter","ok":true,…}`, with counts and ids only.

Locally (no real email, throwaway database): `npm test`, `npm run test:db`, `npm run test:cron` (needs local PostgreSQL and `npm install --no-save pg`).

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `503 scheduled jobs are not configured` | `CRON_SECRET` is missing or shorter than 16 characters in this deployment. Add it and **redeploy**. |
| `401 unauthorized` | Header missing or wrong. It must be exactly `Authorization: Bearer <CRON_SECRET>` and match Vercel. |
| `500` with `invalid server secret` | `WORKMINT_SERVER_SECRET` in Vercel doesn't match `internal.config`. Copy it again and redeploy. |
| `500` with `function … does not exist` | The migration `20261204000012_cron_reliability.sql` isn't applied to this database. |
| Response says `skipped: email not configured` | `RESEND_API_KEY` or `EMAIL_FROM` is missing. Campaigns wait in the queue and are not lost. |
| Campaign `failed`, last error `Resend 403 …` / `validation_error` | The From address isn't on a verified Resend domain. Fix the domain or Admin → Settings → Newsletter → From email, then **Send now**. |
| Campaign `failed`, `Resend 429` | Rate limit or daily quota. It retries automatically; use **Send now** the next day for anyone left. |
| Campaign stays `scheduled` | No run has happened since it fell due. Check cron-job.org's history (it disables a job after many failures) and Vercel → Settings → Cron Jobs. |
| Campaign `failed`, *Stopped after 5 interrupted sending attempts* | Runs keep dying. Check Vercel logs for timeouts or crashes, fix, then **Send now**. Already-reached people are skipped. |
| cron-job.org reports a timeout | Use `?budget=25` (under its 30 s limit). The rest continues next run. |

## Rollback

- **Code:** Vercel → Deployments → choose an earlier successful production deployment → **Instant Rollback**. No database change is needed: the migration only added things, and older code still works with it.
- **Scheduler:** pause or disable the job on cron-job.org. Nothing else depends on it.
- **Database:** no rollback is needed or recommended. The new table and columns are unused by older code, and dropping them would lose the delivery history that prevents duplicate emails.
