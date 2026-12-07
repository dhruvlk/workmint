-- =============================================================================
-- WORKMINT · scheduled-job tests: newsletter claiming, ledger, retries, publishing
-- (run by scripts/test-db.sh after 10_rls_tests.sql). Raises on failure.
-- Everything runs inside one transaction that is rolled back at the end.
-- =============================================================================
\set ON_ERROR_STOP on
begin;

-- fixtures: 4 active subscribers, 1 unsubscribed
insert into public.subscribers (id, email, status) values
  ('5b000000-0000-4000-8000-000000000001','a@test.dev','active'),
  ('5b000000-0000-4000-8000-000000000002','b@test.dev','active'),
  ('5b000000-0000-4000-8000-000000000003','c@test.dev','active'),
  ('5b000000-0000-4000-8000-000000000004','d@test.dev','active'),
  ('5b000000-0000-4000-8000-000000000005','e@test.dev','unsubscribed');
-- (other subscribers may exist from earlier suites; tests below only count deltas on these campaigns)
insert into public.newsletter_campaigns (id, subject, content_html, status, scheduled_at) values
  ('c0000000-0000-4000-8000-000000000001','Due campaign','<p>x</p>','scheduled', now() - interval '1 minute'),
  ('c0000000-0000-4000-8000-000000000002','Future campaign','<p>x</p>','scheduled', now() + interval '1 day'),
  ('c0000000-0000-4000-8000-000000000003','Legacy stuck','<p>x</p>','sending', now() - interval '2 days');

create temp table t_secret as select value as s from internal.config where key = 'server_secret';

-- 1. every new RPC rejects a wrong secret --------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'select public.server_due_campaigns(''nope'')',
    'select public.server_prepare_campaign(''nope'', ''c0000000-0000-4000-8000-000000000001'')',
    'select * from public.server_campaign_batch(''nope'', ''c0000000-0000-4000-8000-000000000001'', 10)',
    'select public.server_mark_deliveries(''nope'', ''c0000000-0000-4000-8000-000000000001'', array[]::uuid[], true, null)',
    'select public.server_finish_campaign(''nope'', ''c0000000-0000-4000-8000-000000000001'', 0, 0, 0, null)',
    'select public.server_reset_failed_deliveries(''nope'', ''c0000000-0000-4000-8000-000000000001'')',
    'select public.server_release_campaign(''nope'', ''c0000000-0000-4000-8000-000000000001'')',
    'select public.server_publish_due_articles(''nope'')',
    'select public.server_publish_due_articles(null)']
  loop
    begin
      execute f;
      raise exception 'wrong secret accepted: %', f;
    exception when sqlstate '28000' then null;
    end;
  end loop;
end $$;

-- 2. claiming: only due campaigns, exactly once; legacy stuck rows untouched ---
do $$
declare s text := (select s from t_secret); n int;
begin
  select count(*) into n from public.server_due_campaigns(s) where id::text like 'c0000000%';
  assert n = 1, format('expected 1 claimed campaign, got %s', n);
  assert (select status from public.newsletter_campaigns where id = 'c0000000-0000-4000-8000-000000000001') = 'sending', 'due campaign should be sending';
  assert (select claimed_at is not null from public.newsletter_campaigns where id = 'c0000000-0000-4000-8000-000000000001'), 'lease should be set';
  select count(*) into n from public.server_due_campaigns(s) where id::text like 'c0000000%';
  assert n = 0, 'a second run must not claim the same campaign again';
  assert (select status from public.newsletter_campaigns where id = 'c0000000-0000-4000-8000-000000000002') = 'scheduled', 'future campaign untouched';
  assert (select status from public.newsletter_campaigns where id = 'c0000000-0000-4000-8000-000000000003') = 'sending', 'legacy stuck campaign must not be auto-resumed';
end $$;

-- 3. audience snapshot is taken once; unsubscribed people are excluded ---------
do $$
declare s text := (select s from t_secret); total int; total2 int;
begin
  total := public.server_prepare_campaign(s, 'c0000000-0000-4000-8000-000000000001');
  assert not exists (select 1 from internal.newsletter_deliveries where campaign_id = 'c0000000-0000-4000-8000-000000000001'
                       and subscriber_id = '5b000000-0000-4000-8000-000000000005'), 'unsubscribed must not be in the snapshot';
  insert into public.subscribers (id, email, status) values ('5b000000-0000-4000-8000-000000000006','late@test.dev','active');
  total2 := public.server_prepare_campaign(s, 'c0000000-0000-4000-8000-000000000001');
  assert total2 = total, 'a resumed run must keep the original audience';
  begin
    perform public.server_prepare_campaign(s, 'c0000000-0000-4000-8000-000000000002');
    raise exception 'prepare accepted an unclaimed campaign';
  exception when sqlstate '55000' then null;
  end;
end $$;

-- 4. batches, marking, skip-on-unsubscribe, retry back-off, finishing ----------
do $$
declare s text := (select s from t_secret); c uuid := 'c0000000-0000-4000-8000-000000000001';
        ids uuid[]; others uuid[]; n int;
begin
  -- someone unsubscribes mid-campaign -> skipped, never returned
  update public.subscribers set status = 'unsubscribed' where id = '5b000000-0000-4000-8000-000000000004';
  select array_agg(subscriber_id order by subscriber_id) into ids from public.server_campaign_batch(s, c, 100);
  assert not ('5b000000-0000-4000-8000-000000000004'::uuid = any (ids)), 'unsubscribed mid-campaign must be skipped';
  assert (select status from internal.newsletter_deliveries where campaign_id = c and subscriber_id = '5b000000-0000-4000-8000-000000000004') = 'skipped', 'skip recorded';

  -- first recipient fails, the rest succeed
  others := ids[2:];
  perform public.server_mark_deliveries(s, c, ids[1:1], false, 'Resend 500: boom');
  perform public.server_mark_deliveries(s, c, others, true, null);
  -- marking again is a no-op for sent rows (idempotent)
  n := public.server_mark_deliveries(s, c, others, true, null);
  assert n = 0, 'already-sent rows must not be re-marked';
  -- failed row is in back-off: no batch right now
  select count(*) into n from public.server_campaign_batch(s, c, 100);
  assert n = 0, 'failed recipient must wait for back-off';

  perform public.server_finish_campaign(s, c, 0, 0, 0, 'Resend 500: boom');
  assert (select status from public.newsletter_campaigns where id = c) = 'scheduled', 'retryable failure -> back to queue';
  assert (select scheduled_at > now() + interval '9 minutes' from public.newsletter_campaigns where id = c), 'retry is delayed ~10 minutes';
  assert (select sent_count from public.newsletter_campaigns where id = c) = array_length(others, 1), 'sent_count from ledger';

  -- exhaust the retries: 2 more failures (3 attempts total)
  update internal.newsletter_deliveries set updated_at = now() - interval '6 minutes' where campaign_id = c;
  update public.newsletter_campaigns set status = 'sending', claimed_at = now() where id = c;
  select count(*) into n from public.server_campaign_batch(s, c, 100);
  assert n = 1, 'only the failed recipient is retried (no duplicates for sent ones)';
  perform public.server_mark_deliveries(s, c, ids[1:1], false, 'Resend 500: boom');
  update internal.newsletter_deliveries set updated_at = now() - interval '6 minutes' where campaign_id = c;
  perform public.server_mark_deliveries(s, c, ids[1:1], false, 'Resend 500: boom');
  select count(*) into n from public.server_campaign_batch(s, c, 100);
  assert n = 0, 'no more attempts after 3 failures';
  perform public.server_finish_campaign(s, c, 0, 0, 0, null);
  assert (select status from public.newsletter_campaigns where id = c) = 'sent', 'partially delivered campaign ends as sent';
  assert (select failed_count from public.newsletter_campaigns where id = c) = 1, 'failed_count recorded';
  assert (select last_error from public.newsletter_campaigns where id = c) like 'Resend 500%', 'last error kept for the admin';

  -- manual resume: only the failed person becomes pending again
  n := public.server_reset_failed_deliveries(s, c);
  assert n = 1, 'reset only failed rows';
  assert (select count(*) from internal.newsletter_deliveries where campaign_id = c and status = 'sent') = array_length(others, 1), 'sent rows untouched by reset';
end $$;

-- 5. crash recovery: an expired lease is reclaimed; give up after 5 ------------
do $$
declare s text := (select s from t_secret); c uuid := 'c0000000-0000-4000-8000-000000000002'; n int;
begin
  update public.newsletter_campaigns set scheduled_at = now() - interval '1 minute' where id = c;
  perform public.server_due_campaigns(s);
  perform public.server_prepare_campaign(s, c);
  -- simulate a run that died 20 minutes ago
  update public.newsletter_campaigns set claimed_at = now() - interval '20 minutes' where id = c;
  select count(*) into n from public.server_due_campaigns(s) where id = c;
  assert n = 1, 'expired lease must be reclaimed';
  assert (select reclaim_count from public.newsletter_campaigns where id = c) = 1, 'reclaim counted';
  -- a live lease is not stolen
  select count(*) into n from public.server_due_campaigns(s) where id = c;
  assert n = 0, 'live lease must not be reclaimed';
  -- after 5 interrupted attempts it stops and is marked failed
  update public.newsletter_campaigns set claimed_at = now() - interval '20 minutes', reclaim_count = 5 where id = c;
  perform public.server_due_campaigns(s);
  assert (select status from public.newsletter_campaigns where id = c) = 'failed', 'gives up after 5 reclaims';
  -- time-budget release puts a claimed campaign back in the queue
  update public.newsletter_campaigns set status = 'sending', claimed_at = now() where id = c;
  perform public.server_release_campaign(s, c);
  assert (select status from public.newsletter_campaigns where id = c) = 'scheduled', 'release -> scheduled';
end $$;

-- 6. finishing a campaign that is no longer ours does nothing -----------------
do $$
declare s text := (select s from t_secret); c uuid := 'c0000000-0000-4000-8000-000000000002';
begin
  perform public.server_finish_campaign(s, c, 0, 0, 0, null);
  assert (select status from public.newsletter_campaigns where id = c) = 'scheduled', 'finish must only touch campaigns in sending';
end $$;

-- 7. scheduled publishing: idempotent, secret-checked, not callable by anon ----
do $$
declare s text := (select s from t_secret); n int; a uuid; cat uuid;
begin
  select id into cat from public.categories limit 1;
  insert into public.articles (title, slug, status, published_at, category_id, content_html)
  values ('Scheduled test post', 'scheduled-test-post', 'scheduled', now() + interval '1 hour', cat, '<p>x</p>')
  returning id into a;
  n := public.server_publish_due_articles(s);
  assert (select status from public.articles where id = a) = 'scheduled', 'future post must stay scheduled';
  update public.articles set published_at = now() - interval '1 minute' where id = a;
  n := public.server_publish_due_articles(s);
  assert n >= 1, 'due post should be published';
  assert (select status from public.articles where id = a) = 'published', 'status flipped';
  n := public.server_publish_due_articles(s);
  assert n = 0, 'second run publishes nothing (idempotent)';
  assert not has_function_privilege('anon', 'public.publish_due_articles()', 'execute'), 'anon must not call publish_due_articles directly';
  assert not has_function_privilege('authenticated', 'public.publish_due_articles()', 'execute'), 'authenticated must not call publish_due_articles directly';
  assert not has_table_privilege('anon', 'internal.newsletter_deliveries', 'select'), 'ledger is private';
end $$;

rollback;
\echo '✓ cron reliability tests passed'
