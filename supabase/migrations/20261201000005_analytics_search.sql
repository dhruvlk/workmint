-- =============================================================================
-- WORKMINT · 0005 · Analytics (aggregated, privacy-friendly) & search
-- =============================================================================

-- One row per (day, path).  "__site__" rows hold site-wide totals.
create table if not exists public.page_views (
  id              uuid primary key default gen_random_uuid(),
  day             date not null,
  path            text not null,
  article_id      uuid references public.articles (id) on delete set null,
  views           integer not null default 0,
  unique_visitors integer not null default 0,
  unique (day, path)
);
create index if not exists page_views_day_idx on public.page_views (day desc);
create index if not exists page_views_article_idx on public.page_views (article_id, day) where article_id is not null;

-- Dedupe ledger of salted, daily-rotating visitor hashes (no raw IPs stored).
create table if not exists internal.visitor_daily (
  day          date not null,
  path         text not null,
  visitor_hash text not null,
  primary key (day, path, visitor_hash)
);

-- Low-volume product events (searches, shares, newsletter opens/clicks...).
create table if not exists public.analytics_events (
  id           uuid primary key default gen_random_uuid(),
  event_type   text not null check (event_type ~ '^[a-z_]{2,40}$'),
  path         text,
  article_id   uuid references public.articles (id) on delete set null,
  campaign_id  uuid references public.newsletter_campaigns (id) on delete set null,
  properties   jsonb not null default '{}'::jsonb,
  visitor_hash text,
  created_at   timestamptz not null default now()
);
create index if not exists analytics_events_type_idx on public.analytics_events (event_type, created_at desc);

create or replace function public.server_track_page_view(
  p_secret text, p_path text, p_article_id uuid, p_visitor_hash text
) returns void language plpgsql security definer set search_path = '' as $$
declare v_new_path boolean; v_new_site boolean; v_rows int; v_article uuid;
begin
  perform internal.check_server_secret(p_secret);
  if p_path is null or length(p_path) > 300 then return; end if;

  -- only count articles that are actually public
  if p_article_id is not null then
    select id into v_article from public.articles
     where id = p_article_id and status in ('published','scheduled') and published_at <= now();
  end if;

  insert into internal.visitor_daily values (current_date, p_path, p_visitor_hash) on conflict do nothing;
  get diagnostics v_rows = row_count; v_new_path := v_rows > 0;
  insert into internal.visitor_daily values (current_date, '__site__', p_visitor_hash) on conflict do nothing;
  get diagnostics v_rows = row_count; v_new_site := v_rows > 0;

  insert into public.page_views as pv (day, path, article_id, views, unique_visitors)
  values (current_date, p_path, v_article, 1, case when v_new_path then 1 else 0 end)
  on conflict (day, path) do update
    set views = pv.views + 1,
        unique_visitors = pv.unique_visitors + case when v_new_path then 1 else 0 end,
        article_id = coalesce(pv.article_id, excluded.article_id);

  insert into public.page_views as pv (day, path, views, unique_visitors)
  values (current_date, '__site__', 1, case when v_new_site then 1 else 0 end)
  on conflict (day, path) do update
    set views = pv.views + 1,
        unique_visitors = pv.unique_visitors + case when v_new_site then 1 else 0 end;

  -- article counter only increments for unique daily readers
  if v_article is not null and v_new_path then
    update public.articles set view_count = view_count + 1 where id = v_article;
  end if;
end $$;

create or replace function public.server_track_event(
  p_secret text, p_event_type text, p_path text, p_article_id uuid, p_campaign_id uuid,
  p_properties jsonb, p_visitor_hash text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  insert into public.analytics_events (event_type, path, article_id, campaign_id, properties, visitor_hash)
  values (p_event_type, left(p_path, 300), p_article_id, p_campaign_id, coalesce(p_properties, '{}'::jsonb), p_visitor_hash);
  if p_campaign_id is not null and p_event_type = 'newsletter_open' then
    update public.newsletter_campaigns set open_count = open_count + 1 where id = p_campaign_id;
  elsif p_campaign_id is not null and p_event_type = 'newsletter_click' then
    update public.newsletter_campaigns set click_count = click_count + 1 where id = p_campaign_id;
  end if;
end $$;

-- Housekeeping: call daily (Vercel cron → /api/cron/maintenance, or pg_cron).
create or replace function public.server_prune_tracking(p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a int; b int; c int; d int;
begin
  perform internal.check_server_secret(p_secret);
  delete from internal.visitor_daily where day < current_date - 2; get diagnostics a = row_count;
  delete from internal.ad_event_dedupe where day < current_date - 2; get diagnostics b = row_count;
  delete from internal.rate_limits where window_start < now() - interval '1 day'; get diagnostics c = row_count;
  delete from public.analytics_events where created_at < now() - interval '400 days'; get diagnostics d = row_count;
  perform public.publish_due_articles();
  return jsonb_build_object('visitors', a, 'ad_dedupe', b, 'rate_limits', c, 'events', d);
end $$;

-- ---------------------------------------------------------------------------
-- Admin analytics (permission-checked)
-- ---------------------------------------------------------------------------
create or replace function public.admin_traffic_series(p_days integer default 30)
returns table (day date, views bigint, visitors bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_permission('analytics.view') and not public.has_permission('dashboard.view') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return query
    select d::date, coalesce(pv.views, 0)::bigint, coalesce(pv.unique_visitors, 0)::bigint
    from generate_series(current_date - (p_days - 1), current_date, interval '1 day') d
    left join public.page_views pv on pv.day = d::date and pv.path = '__site__'
    order by 1;
end $$;

create or replace function public.admin_top_articles(p_days integer default 30, p_limit integer default 10)
returns table (article_id uuid, title text, slug text, views bigint, visitors bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_permission('analytics.view') and not public.has_permission('dashboard.view') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return query
    select a.id, a.title, a.slug, sum(pv.views)::bigint, sum(pv.unique_visitors)::bigint
    from public.page_views pv join public.articles a on a.id = pv.article_id
    where pv.day >= current_date - (p_days - 1)
    group by a.id order by 4 desc limit p_limit;
end $$;

create or replace function public.admin_top_paths(p_days integer default 30, p_limit integer default 15)
returns table (path text, views bigint, visitors bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_permission('analytics.view') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return query
    select pv.path, sum(pv.views)::bigint, sum(pv.unique_visitors)::bigint
    from public.page_views pv
    where pv.day >= current_date - (p_days - 1) and pv.path <> '__site__'
    group by pv.path order by 2 desc limit p_limit;
end $$;

create or replace function public.admin_ad_performance(p_days integer default 30)
returns table (advertisement_id uuid, ad_name text, campaign_name text, placement_key text,
               impressions bigint, clicks bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_permission('ads.manage') and not public.has_permission('analytics.view') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return query
    select a.id, a.name, c.name, p.key, sum(s.impressions)::bigint, sum(s.clicks)::bigint
    from public.ad_stats_daily s
    join public.advertisements a on a.id = s.advertisement_id
    join public.ad_placements p on p.id = s.placement_id
    left join public.ad_campaigns c on c.id = a.campaign_id
    where s.day >= current_date - (p_days - 1)
    group by a.id, a.name, c.name, p.key
    order by 5 desc;
end $$;

create or replace function public.admin_dashboard_counts()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_permission('dashboard.view') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'articles_total',     (select count(*) from public.articles),
    'articles_published', (select count(*) from public.articles where status = 'published'
                              or (status = 'scheduled' and published_at <= now())),
    'articles_draft',     (select count(*) from public.articles where status = 'draft'),
    'articles_scheduled', (select count(*) from public.articles where status = 'scheduled' and published_at > now()),
    'authors',            (select count(*) from public.authors where status = 'active'),
    'subscribers',        (select count(*) from public.subscribers where status = 'active'),
    'ads_active',         (select count(*) from public.advertisements a
                             left join public.ad_campaigns c on c.id = a.campaign_id
                             where a.is_active and (c.id is null or c.status = 'active')),
    'campaigns_active',   (select count(*) from public.ad_campaigns where status = 'active'),
    'sponsored_active',   (select count(*) from public.sponsored_content s join public.articles a on a.id = s.article_id
                             where a.status = 'published' and (s.end_at is null or s.end_at > now())),
    'comments_pending',   (select count(*) from public.comments where status = 'pending'),
    'inquiries_new',      (select count(*) from public.advertiser_inquiries where status = 'new'),
    'messages_new',       (select count(*) from public.contact_messages where status = 'new'),
    'views_total',        (select coalesce(sum(views), 0) from public.page_views where path = '__site__'),
    'visitors_total',     (select coalesce(sum(unique_visitors), 0) from public.page_views where path = '__site__'),
    'views_30d',          (select coalesce(sum(views), 0) from public.page_views where path = '__site__' and day >= current_date - 29),
    'visitors_30d',       (select coalesce(sum(unique_visitors), 0) from public.page_views where path = '__site__' and day >= current_date - 29)
  );
end $$;

-- ---------------------------------------------------------------------------
-- Search (PostgreSQL full-text with trigram fallback for typos/prefixes)
-- ---------------------------------------------------------------------------
create or replace function public.search_articles(p_query text, p_limit integer default 12, p_offset integer default 0)
returns table (id uuid, title text, slug text, excerpt text, cover_image_url text, cover_image_alt text,
               published_at timestamptz, reading_time integer, category_name text, category_slug text,
               author_name text, author_slug text, rank real, total_count bigint)
language sql stable security definer set search_path = public, extensions as $$
  with q as (
    select websearch_to_tsquery('english', coalesce(p_query, '')) as tsq, trim(coalesce(p_query, '')) as raw
  ), hits as (
    select a.*, (ts_rank_cd(a.search_vector, q.tsq) + word_similarity(q.raw, a.title))::real as score
    from public.articles a, q
    where a.status in ('published','scheduled') and a.published_at <= now()
      and length(q.raw) > 0
      and (a.search_vector @@ q.tsq or word_similarity(q.raw, a.title) > 0.35 or a.title ilike '%' || q.raw || '%')
  )
  select h.id, h.title, h.slug, h.excerpt, h.cover_image_url, h.cover_image_alt, h.published_at, h.reading_time,
         c.name, c.slug, au.name, au.slug, h.score, count(*) over ()
  from hits h
  left join public.categories c on c.id = h.category_id
  left join public.authors au on au.id = h.author_id
  order by h.score desc, h.published_at desc
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

create or replace function public.search_suggestions(p_query text)
returns table (kind text, label text, slug text)
language sql stable security definer set search_path = public, extensions as $$
  (select 'article', a.title, a.slug from public.articles a
    where a.status in ('published','scheduled') and a.published_at <= now()
      and (a.title ilike '%' || p_query || '%' or word_similarity(p_query, a.title) > 0.35)
    order by word_similarity(p_query, a.title) desc limit 5)
  union all
  (select 'category', c.name, c.slug from public.categories c
    where c.status = 'active' and c.name ilike '%' || p_query || '%' limit 3)
  union all
  (select 'author', au.name, au.slug from public.authors au
    where au.status = 'active' and au.name ilike '%' || p_query || '%' limit 3);
$$;
