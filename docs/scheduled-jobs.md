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

**Project → Settings → Environment Variables** (Production):

| Variable | Value |
|---|---|
| `CRON_SECRET` | a new random value, e.g. from `openssl rand -hex 32` (≥ 16 characters) |
| `WORKMINT_SERVER_SECRET` | the value from `select value from internal.config where key = 'server_secret';` |
| `RESEND_API_KEY`, `EMAIL_FROM` | from Resend; `EMAIL_FROM` must use a domain verified in Resend |
| `NEXT_PUBLIC_SITE_URL` | your production URL, e.g. `https://workmint.com` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | as before |

Never put `CRON_SECRET` in a `NEXT_PUBLIC_` variable, in Git, or in a URL.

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

### 5. Verify

- Schedule a test campaign a few minutes ahead, addressed to a list containing only yourself. After the next hourly run, Admin → Newsletter shows it as **Sent** with the right counts.
- In **Vercel → Logs**, each run writes one line such as `{"job":"newsletter","ok":true,…}`. It contains counts and ids only, never email addresses or secrets.

## Monitoring and recovery

- **Failed runs** return HTTP 500 with a short reason. cron-job.org emails you, and the same reason is in the Vercel logs.
- **A campaign shows `failed`:** read *last error* in the admin, fix the cause (for example the Resend domain), then click **Send now**. Only people not yet reached are emailed.
- **Tests:** `npm test` runs the unit tests. `npm run test:db` and `npm run test:cron` run the database, concurrency and end-to-end tests against a local PostgreSQL, with email mocked. They need local Postgres and `npm install --no-save pg`.
