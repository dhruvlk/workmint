-- =============================================================================
-- WORKMINT · RLS, permission and RPC tests (run by scripts/test-db.sh)
-- Each block raises an exception on failure, which aborts the run.
-- =============================================================================
\set ON_ERROR_STOP on

-- ---------- fixtures ----------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001','super@test.dev'),
  ('00000000-0000-0000-0000-000000000002','admin@test.dev'),
  ('00000000-0000-0000-0000-000000000003','editor@test.dev'),
  ('00000000-0000-0000-0000-000000000004','author@test.dev'),
  ('00000000-0000-0000-0000-000000000005','marketing@test.dev'),
  ('00000000-0000-0000-0000-000000000006','nobody@test.dev'),
  ('00000000-0000-0000-0000-000000000007','author2@test.dev');

select internal.grant_role_by_email('super@test.dev','super_admin');
select internal.grant_role_by_email('admin@test.dev','admin');
select internal.grant_role_by_email('editor@test.dev','editor');
select internal.grant_role_by_email('author@test.dev','author');
select internal.grant_role_by_email('author2@test.dev','author');
select internal.grant_role_by_email('marketing@test.dev','marketing_manager');

do $$ begin
  assert (select count(*) from public.profiles) = 7, 'profiles trigger should create 7 profiles';
end $$;


-- ---------- anonymous visitor -------------------------------------------------
begin;
reset role; set local role anon; select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  assert (select count(*) from public.articles) = 10, 'anon sees 10 published sample articles';
  assert (select count(*) from public.categories) = 10, 'anon sees active categories';
  assert (select count(*) from public.subscribers) = 0, 'anon cannot read subscribers';
  assert (select count(*) from public.ad_campaigns) = 0, 'anon cannot read campaigns';
  assert (select count(*) from public.advertisers) = 0, 'anon cannot read advertisers';
  assert (select count(*) from public.media) = 0, 'anon cannot read media table';
  assert (select count(*) from public.pages) >= 9, 'anon reads published pages';
  assert (select count(*) from public.ad_placements) = 13, 'anon reads placement inventory';
end $$;
do $$ begin
  begin
    insert into public.articles (title, slug) values ('Hack attempt','hack-attempt');
    raise exception 'anon insert should fail';
  exception when insufficient_privilege then null; end;
  begin
    perform public.admin_dashboard_counts();
    raise exception 'anon admin counts should fail';
  exception when insufficient_privilege then null; end;
  begin
    perform internal.check_server_secret('x');
    raise exception 'anon should not reach internal schema';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

-- ---------- server-secret RPCs ----------------------------------------------------
begin;
reset role; set local role anon; select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  begin
    perform public.subscribe_email('wrong','a@b.co',null,'website',true,'consent');
    raise exception 'wrong secret should fail';
  exception when invalid_authorization_specification then null; end;
  assert public.verify_server_secret('wrong') = false, 'verify rejects wrong secret';
end $$;
rollback;

-- capture secret as superuser for the rest of the tests
select value as secret from internal.config where key = 'server_secret' \gset

begin;
select set_config('wm.secret', :'secret', false);
reset role; set local role anon; select set_config('request.jwt.claim.sub', '', true);
do $$
declare r jsonb; r2 jsonb; tok text; unsub text; s text := current_setting('wm.secret');
begin
  assert public.verify_server_secret(s), 'verify accepts right secret';
  r := public.subscribe_email(s, 'Reader@Example.com', 'Reader', 'website', true, 'I agree');
  assert r->>'state' = 'pending', 'double opt-in creates pending subscriber';
  tok := r->>'confirm_token'; unsub := r->>'unsubscribe_token';
  r2 := public.subscribe_email(s, 'reader@example.COM', null, 'website', true, 'I agree');
  assert r2->>'state' = 'pending', 'resubscribe is case-insensitive (same row)';
  tok := r2->>'confirm_token';
  r := public.confirm_subscription(tok);
  assert (r->>'ok')::boolean, 'confirm works';
  r := public.confirm_subscription(tok);
  assert not (r->>'ok')::boolean, 'confirm token is single use';
  r := public.subscribe_email(s, 'reader@example.com', null, 'website', true, 'I agree');
  assert r->>'state' = 'already_active', 'already active detected';
  r := public.unsubscribe_email(r2->>'unsubscribe_token');
  assert (r->>'ok')::boolean, 'unsubscribe works';
  assert public.server_rate_limit(s, 'test', 2, 60), 'rate limit hit 1';
  assert public.server_rate_limit(s, 'test', 2, 60), 'rate limit hit 2';
  assert not public.server_rate_limit(s, 'test', 2, 60), 'rate limit hit 3 blocked';
end $$;
rollback;

-- comments, page views, ads -----------------------------------------------------
begin;
select set_config('wm.secret', :'secret', false);
reset role; set local role anon; select set_config('request.jwt.claim.sub', '', true);
do $$
declare s text := current_setting('wm.secret'); a uuid; r jsonb;
begin
  select id into a from public.articles where slug = 'sleep-is-a-skill';
  r := public.submit_comment(s, a, null, 'Ana', 'ana@example.com', 'Lovely piece, thank you!', 'hash1', 'UA', 'pending');
  assert r->>'status' = 'pending', 'comment stored as pending';
  assert (select count(*) from public.public_comments where article_id = a) = 0, 'pending comment hidden';
  perform public.server_track_page_view(s, '/articles/sleep-is-a-skill', a, 'v1');
  perform public.server_track_page_view(s, '/articles/sleep-is-a-skill', a, 'v1');
  perform public.server_track_page_view(s, '/articles/sleep-is-a-skill', a, 'v2');
end $$;
reset role;
do $$ begin
  assert (select views from public.page_views where path = '/articles/sleep-is-a-skill') = 3, 'views counted';
  assert (select unique_visitors from public.page_views where path = '/articles/sleep-is-a-skill') = 2, 'unique visitors deduped';
  assert (select unique_visitors from public.page_views where path = '__site__') = 2, 'site uniques deduped';
  assert (select view_count from public.articles where slug = 'sleep-is-a-skill') = 2, 'article view_count = unique readers';
end $$;
rollback;

-- ---------- author workflow -------------------------------------------------------
begin;
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
do $$
declare v uuid; other uuid;
begin
  assert (select count(*) from public.subscribers) = 0, 'author cannot read subscribers';
  insert into public.articles (title, slug, status) values ('My draft','my-draft','draft') returning id into v;
  assert (select created_by from public.articles where id = v) = '00000000-0000-0000-0000-000000000004', 'created_by forced';
  update public.articles set title = 'My better draft' where id = v;
  begin
    update public.articles set status = 'published', published_at = now() where id = v;
    raise exception 'author should not publish';
  exception when insufficient_privilege then null; end;
  select id into other from public.articles where slug = 'sleep-is-a-skill';
  update public.articles set title = 'Defaced' where id = other;
  assert (select title from public.articles where id = other) <> 'Defaced', 'author cannot edit others';
  insert into public.article_revisions (article_id, title, created_by) values (v, 'snap', auth.uid());
  begin
    insert into public.ad_placements (key, name) values ('x_y', 'nope');
    raise exception 'author should not manage ads';
  exception when insufficient_privilege then null; end;
end $$;
-- second author cannot see the first author's draft
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000007', true);
do $$ begin
  assert (select count(*) from public.articles where slug = 'my-draft') = 0, 'drafts are private to their author';
end $$;
-- editor can publish it
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
do $$ begin
  update public.articles set status = 'published', published_at = now() - interval '1 minute' where slug = 'my-draft';
  assert (select status from public.articles where slug = 'my-draft') = 'published', 'editor publishes';
  assert (select count(*) from public.subscribers) = 0, 'editor cannot read subscribers';
end $$;
reset role; set local role anon; select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  assert (select count(*) from public.articles where slug = 'my-draft') = 1, 'published article now public';
end $$;
rollback;

-- scheduled articles become visible on time ---------------------------------------
begin;
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
insert into public.articles (title, slug, status, published_at) values
  ('Future piece','future-piece','scheduled', now() + interval '1 day');
reset role; set local role anon; select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  assert (select count(*) from public.articles where slug = 'future-piece') = 0, 'future scheduled hidden';
end $$;
rollback;

-- ---------- marketing manager & ads -----------------------------------------------
begin;
select set_config('wm.secret', :'secret', false);
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000005', true);
do $$
declare adv uuid; camp uuid; ad uuid; s text := current_setting('wm.secret');
begin
  begin
    insert into public.articles (title, slug) values ('Not allowed','not-allowed');
    raise exception 'marketing should not create articles';
  exception when insufficient_privilege then null; end;
  insert into public.advertisers (company_name) values ('Acme Co') returning id into adv;
  insert into public.ad_campaigns (advertiser_id, name, status) values (adv, 'Spring', 'active') returning id into camp;
  insert into public.advertisements (campaign_id, name, ad_type, image_url, destination_url)
    values (camp, 'Banner A', 'image', '/demo/cover-1.svg', 'https://example.com') returning id into ad;
  insert into public.ad_assignments (advertisement_id, placement_id)
    select ad, id from public.ad_placements where key = 'article_sidebar';
  assert (select count(*) from public.get_ads_for_placements(array['article_sidebar'])) = 0, 'inactive placement serves nothing';
  update public.ad_placements set is_active = true where key = 'article_sidebar';
  assert (select count(*) from public.get_ads_for_placements(array['article_sidebar'])) = 1, 'active placement serves ad';
  update public.ad_placements set target_paths = array['/articles/*'] where key = 'article_sidebar';
  assert (select count(*) from public.get_ads_for_placements(array['article_sidebar'], null, '/category/x')) = 0, 'path targeting excludes';
  assert (select count(*) from public.get_ads_for_placements(array['article_sidebar'], null, '/articles/abc')) = 1, 'path targeting includes';
  assert public.server_record_ad_event(s, ad, 'article_sidebar', 'impression', 'v1'), 'first impression counted';
  assert not public.server_record_ad_event(s, ad, 'article_sidebar', 'impression', 'v1'), 'duplicate impression ignored';
  assert public.server_record_ad_event(s, ad, 'article_sidebar', 'click', 'v1'), 'click counted';
  assert (select impressions from public.ad_stats_daily where advertisement_id = ad) = 1, 'stats impressions';
  assert (select clicks from public.ad_stats_daily where advertisement_id = ad) = 1, 'stats clicks';
  update public.ad_campaigns set status = 'paused' where id = camp;
  assert (select count(*) from public.get_ads_for_placements(array['article_sidebar'], null, '/articles/abc')) = 0, 'paused campaign hidden';
  assert public.ad_destination(ad) = 'https://example.com', 'destination resolved';
end $$;
rollback;

-- inquiry → advertiser conversion ---------------------------------------------------
begin;
select set_config('wm.secret', :'secret', false);
reset role; set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.submit_advertiser_inquiry(current_setting('wm.secret'), 'Brand Ltd','Sam','sam@brand.co',null,'https://brand.co',
  'Retail','$5k–$10k','Display','We would love to sponsor your newsletter.','iphash') as inquiry_id \gset
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000005', true);
select public.convert_inquiry_to_advertiser(:'inquiry_id') is not null as converted;
do $$ begin
  assert (select status from public.advertiser_inquiries limit 1) = 'converted', 'inquiry converted';
  assert (select count(*) from public.advertisers where company_name = 'Brand Ltd') = 1, 'advertiser created';
end $$;
rollback;

-- ---------- role management -----------------------------------------------------------
begin;
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
do $$ begin
  perform public.set_user_role('00000000-0000-0000-0000-000000000006', 'editor', true);
  begin
    perform public.set_user_role('00000000-0000-0000-0000-000000000006', 'super_admin', true);
    raise exception 'admin must not grant super_admin';
  exception when insufficient_privilege then null; end;
end $$;
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000006', true);
do $$ begin
  begin
    perform public.set_user_role('00000000-0000-0000-0000-000000000006', 'admin', true);
    raise exception 'editor must not manage roles';
  exception when insufficient_privilege then null; end;
end $$;
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
do $$ begin
  begin
    perform public.set_user_role('00000000-0000-0000-0000-000000000001', 'super_admin', false);
    raise exception 'cannot remove last super admin';
  exception when raise_exception then
    if sqlerrm not like '%last super admin%' then raise; end if;
  end;
end $$;
rollback;

-- ---------- search -----------------------------------------------------------------
begin;
reset role; set local role anon; select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  assert (select count(*) from public.search_articles('pricing')) >= 1, 'full-text search finds pricing';
  assert (select slug from public.search_articles('emergency fund') limit 1) = 'calm-guide-to-building-an-emergency-fund', 'ranking puts best match first';
  assert (select count(*) from public.search_articles('slep skill')) >= 1, 'trigram fallback tolerates typos';
  assert (select count(*) from public.search_suggestions('tech')) >= 1, 'suggestions';
end $$;
rollback;

-- ---------- dashboard + sample removal ------------------------------------------------
begin;
reset role; set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
do $$
declare c jsonb; r jsonb;
begin
  c := public.admin_dashboard_counts();
  assert (c->>'articles_published')::int = 10, 'dashboard counts published';
  assert (c->>'subscribers')::int = 0, 'no fabricated subscribers';
  r := public.remove_sample_content();
  assert (r->>'articles')::int = 10, 'sample articles removed';
  assert (select count(*) from public.categories where is_sample) = 0, 'sample categories removed';
end $$;
rollback;

select 'all RLS / RPC tests passed' as result;
