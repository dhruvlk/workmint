-- =============================================================================
-- Workmint · 20261204000012 · Reliable, idempotent newsletter + publishing jobs
--
-- Why: the original newsletter job claimed a campaign ('scheduled' → 'sending')
-- and then sent to every active subscriber in one go. If the function crashed or
-- timed out mid-way the campaign stayed in 'sending' forever, and there was no
-- record of who had already received it — so it could never be resumed or
-- retried safely without emailing some people twice.
--
-- What this adds (no existing rows are changed or deleted):
--   * internal.newsletter_deliveries — one row per (campaign, subscriber): the
--     per-recipient ledger that makes sending resumable and duplicate-safe.
--   * newsletter_campaigns.claimed_at / reclaim_count — a 15-minute lease, so a
--     run that dies is picked up again by the next run (bounded to 5 reclaims).
--   * server_due_campaigns()  — same signature; claims with SKIP LOCKED and
--     reclaims expired leases. Campaigns stuck in 'sending' from BEFORE this
--     migration (no lease, no ledger) are left alone — they can't be resumed
--     without risking duplicates; see the README for the manual check.
--   * server_prepare_campaign / server_campaign_batch / server_mark_deliveries /
--     server_reset_failed_deliveries — ledger operations (secret-checked).
--   * server_finish_campaign() — same signature; when a ledger exists the counts
--     come from it, and unfinished campaigns go back to the queue instead of
--     being marked 'sent'.
--   * server_publish_due_articles() — secret-checked; flips due scheduled posts
--     and reports how many, so the app can refresh caches.
--   * publish_due_articles() is no longer callable by anon/authenticated
--     directly (it was SECURITY DEFINER and open to PUBLIC). Internal callers are
--     unaffected.
--
-- Safe to run more than once.
-- =============================================================================

-- 1. Lease columns on campaigns ------------------------------------------------
alter table public.newsletter_campaigns
  add column if not exists claimed_at    timestamptz,
  add column if not exists reclaim_count integer not null default 0;

-- 2. Per-recipient delivery ledger (internal schema: not exposed via the API) --
create table if not exists internal.newsletter_deliveries (
  campaign_id   uuid not null references public.newsletter_campaigns (id) on delete cascade,
  subscriber_id uuid not null references public.subscribers (id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending','sent','failed','skipped')),
  attempts      integer not null default 0,
  last_error    text,
  updated_at    timestamptz not null default now(),
  primary key (campaign_id, subscriber_id)
);
create index if not exists newsletter_deliveries_status_idx
  on internal.newsletter_deliveries (campaign_id, status, subscriber_id);
revoke all on internal.newsletter_deliveries from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on internal.newsletter_deliveries from anon, authenticated';
  end if;
end $$;

-- 3. Claim due campaigns (same signature as before) ----------------------------
create or replace function public.server_due_campaigns(p_secret text)
returns setof public.newsletter_campaigns
language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);

  -- A run that keeps dying is not retried forever.
  update public.newsletter_campaigns
     set status = 'failed', claimed_at = null,
         last_error = 'Stopped after 5 interrupted sending attempts. Check the logs, then use Send now to resume — people who already received it will not get it again.'
   where status = 'sending' and claimed_at is not null
     and claimed_at < now() - interval '15 minutes' and reclaim_count >= 5;

  return query
    update public.newsletter_campaigns c
       set status        = 'sending',
           claimed_at    = now(),
           reclaim_count = case when c.status = 'sending' then c.reclaim_count + 1 else c.reclaim_count end
     where c.id in (
       select x.id from public.newsletter_campaigns x
        where (x.status = 'scheduled' and x.scheduled_at <= now())
           or (x.status = 'sending' and x.claimed_at is not null and x.claimed_at < now() - interval '15 minutes')
        order by x.scheduled_at nulls first
        for update skip locked)
    returning c.*;
end $$;

-- 4. Snapshot the audience once per campaign -----------------------------------
create or replace function public.server_prepare_campaign(p_secret text, p_campaign_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  if not exists (select 1 from public.newsletter_campaigns where id = p_campaign_id and status = 'sending') then
    raise exception 'campaign is not claimed for sending' using errcode = '55000';
  end if;
  -- Only the first run snapshots the audience; resumed runs keep the original list.
  if not exists (select 1 from internal.newsletter_deliveries where campaign_id = p_campaign_id) then
    insert into internal.newsletter_deliveries (campaign_id, subscriber_id)
    select p_campaign_id, s.id from public.subscribers s where s.status = 'active'
    on conflict do nothing;
  end if;
  return (select count(*)::integer from internal.newsletter_deliveries where campaign_id = p_campaign_id);
end $$;

-- 5. Next batch of recipients still owed this campaign --------------------------
create or replace function public.server_campaign_batch(p_secret text, p_campaign_id uuid, p_limit integer default 100)
returns table (subscriber_id uuid, email text, name text, unsubscribe_token text)
language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  -- Anyone who unsubscribed since the snapshot is skipped, never emailed.
  update internal.newsletter_deliveries d set status = 'skipped', updated_at = now()
    from public.subscribers s
   where d.campaign_id = p_campaign_id and d.subscriber_id = s.id
     and d.status in ('pending','failed') and s.status <> 'active';
  return query
    select d.subscriber_id, s.email::text, s.name, s.unsubscribe_token
      from internal.newsletter_deliveries d
      join public.subscribers s on s.id = d.subscriber_id
     where d.campaign_id = p_campaign_id
       and (d.status = 'pending'
            or (d.status = 'failed' and d.attempts < 3 and d.updated_at < now() - interval '5 minutes'))
     order by d.subscriber_id
     limit least(greatest(coalesce(p_limit, 100), 1), 100);
end $$;

-- 6. Record the outcome of one provider request (also renews the lease) --------
create or replace function public.server_mark_deliveries(
  p_secret text, p_campaign_id uuid, p_subscriber_ids uuid[], p_ok boolean, p_error text
) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform internal.check_server_secret(p_secret);
  update internal.newsletter_deliveries
     set status = case when p_ok then 'sent' else 'failed' end,
         attempts = attempts + 1,
         last_error = case when p_ok then null else left(p_error, 500) end,
         updated_at = now()
   where campaign_id = p_campaign_id and subscriber_id = any (p_subscriber_ids)
     and status in ('pending','failed');
  get diagnostics n = row_count;
  update public.newsletter_campaigns set claimed_at = now()
   where id = p_campaign_id and status = 'sending';
  return n;
end $$;

-- 7. Finish (same signature). Ledger counts win when a ledger exists. ----------
create or replace function public.server_finish_campaign(
  p_secret text, p_campaign_id uuid, p_recipients integer, p_sent integer, p_failed integer, p_error text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_total int; v_sent int; v_failed int; v_skipped int; v_pending int; v_retry int;
begin
  perform internal.check_server_secret(p_secret);

  select count(*),
         count(*) filter (where status = 'sent'),
         count(*) filter (where status = 'failed'),
         count(*) filter (where status = 'skipped'),
         count(*) filter (where status = 'pending'),
         count(*) filter (where status = 'failed' and attempts < 3)
    into v_total, v_sent, v_failed, v_skipped, v_pending, v_retry
    from internal.newsletter_deliveries where campaign_id = p_campaign_id;

  if v_total = 0 then
    -- No ledger (email not configured, or zero subscribers): original behaviour.
    update public.newsletter_campaigns
       set status = case when p_sent = 0 and p_recipients > 0 then 'failed'::public.campaign_status else 'sent'::public.campaign_status end,
           sent_at = now(), recipients_count = p_recipients, sent_count = p_sent,
           failed_count = p_failed, last_error = p_error, claimed_at = null
     where id = p_campaign_id and status = 'sending';
    return;
  end if;

  if v_pending + v_retry > 0 then
    -- Not finished (time budget reached or retryable failures): back to the queue.
    -- Pending recipients continue on the next run; failures wait 10 minutes.
    update public.newsletter_campaigns
       set status = 'scheduled',
           scheduled_at = now() + case when v_pending > 0 then interval '0 minutes' else interval '10 minutes' end,
           claimed_at = null,
           recipients_count = v_total - v_skipped, sent_count = v_sent, failed_count = v_failed,
           last_error = p_error
     where id = p_campaign_id and status = 'sending';
    return;
  end if;

  update public.newsletter_campaigns
     set status = case when v_sent = 0 and v_total - v_skipped > 0 then 'failed'::public.campaign_status else 'sent'::public.campaign_status end,
         sent_at = now(), claimed_at = null,
         recipients_count = v_total - v_skipped, sent_count = v_sent, failed_count = v_failed,
         last_error = case when v_failed > 0 then coalesce(p_error, (select d.last_error from internal.newsletter_deliveries d
                                where d.campaign_id = p_campaign_id and d.status = 'failed' order by d.updated_at desc limit 1)) else null end
   where id = p_campaign_id and status = 'sending';
end $$;

-- 8. Manual retry: give permanently-failed recipients another 3 attempts -------
create or replace function public.server_reset_failed_deliveries(p_secret text, p_campaign_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform internal.check_server_secret(p_secret);
  update internal.newsletter_deliveries set status = 'pending', attempts = 0, last_error = null, updated_at = now()
   where campaign_id = p_campaign_id and status = 'failed';
  get diagnostics n = row_count;
  update public.newsletter_campaigns set reclaim_count = 0 where id = p_campaign_id;
  return n;
end $$;

-- 9. Scheduled posts: secret-checked wrapper that reports what changed ---------
create or replace function public.server_publish_due_articles(p_secret text)
returns integer language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  return public.publish_due_articles();
end $$;

revoke execute on function public.publish_due_articles() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function public.publish_due_articles() from anon, authenticated';
  end if;
end $$;

-- 10. Hand a claimed-but-unstarted campaign back to the queue (time budget) -----
create or replace function public.server_release_campaign(p_secret text, p_campaign_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  update public.newsletter_campaigns set status = 'scheduled', claimed_at = null
   where id = p_campaign_id and status = 'sending';
end $$;
