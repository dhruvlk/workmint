-- =============================================================================
-- WORKMINT · 0004 · Advertising & monetization
-- =============================================================================

do $$ begin
  create type public.ad_type as enum ('image','html','native','sponsored_card','promo_banner','adsense');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ad_campaign_status as enum ('draft','active','paused','completed','archived');
exception when duplicate_object then null; end $$;

create table if not exists public.advertisers (
  id               uuid primary key default gen_random_uuid(),
  company_name     text not null check (char_length(company_name) between 2 and 160),
  logo_url         text,
  contact_person   text,
  email            text,
  phone            text,
  website          text,
  industry         text,
  contract_details text,
  contract_start   date,
  contract_end     date,
  notes            text,
  status           text not null default 'active' check (status in ('lead','active','paused','inactive')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger advertisers_updated_at before update on public.advertisers
  for each row execute function public.set_updated_at();

create table if not exists public.advertiser_inquiries (
  id             uuid primary key default gen_random_uuid(),
  company_name   text not null check (char_length(company_name) between 2 and 160),
  contact_person text not null,
  email          text not null,
  phone          text,
  website        text,
  industry       text,
  budget_range   text,
  campaign_type  text,
  message        text not null check (char_length(message) between 10 and 6000),
  status         text not null default 'new' check (status in ('new','reviewing','approved','rejected','converted')),
  admin_notes    text,
  advertiser_id  uuid references public.advertisers (id) on delete set null,
  ip_hash        text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists advertiser_inquiries_status_idx on public.advertiser_inquiries (status, created_at desc);
create trigger advertiser_inquiries_updated_at before update on public.advertiser_inquiries
  for each row execute function public.set_updated_at();

create table if not exists public.ad_placements (
  id                uuid primary key default gen_random_uuid(),
  key               text not null unique check (key ~ '^[a-z0-9_]+$'),
  name              text not null,
  description       text,
  page_scope        text not null default 'any' check (page_scope in ('home','category','article','newsletter','any')),
  desktop_size      text,
  tablet_size       text,
  mobile_size       text,
  allowed_types     public.ad_type[] not null default '{image,html,native,sponsored_card,promo_banner,adsense}',
  is_active         boolean not null default false,
  start_at          timestamptz,
  end_at            timestamptz,
  priority          integer not null default 0,
  rotation          text not null default 'weighted' check (rotation in ('weighted','random','priority')),
  max_ads           integer not null default 1 check (max_ads between 1 and 6),
  target_categories uuid[] not null default '{}',
  target_paths      text[] not null default '{}',
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create trigger ad_placements_updated_at before update on public.ad_placements
  for each row execute function public.set_updated_at();

create table if not exists public.ad_campaigns (
  id                 uuid primary key default gen_random_uuid(),
  advertiser_id      uuid references public.advertisers (id) on delete set null,
  name               text not null check (char_length(name) between 2 and 160),
  status             public.ad_campaign_status not null default 'draft',
  pricing_model      text not null default 'flat' check (pricing_model in ('flat','cpm','cpc')),
  budget             numeric(12,2),
  currency           text not null default 'USD',
  impressions_target integer,
  clicks_target      integer,
  start_at           timestamptz,
  end_at             timestamptz,
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (end_at is null or start_at is null or end_at > start_at)
);
create trigger ad_campaigns_updated_at before update on public.ad_campaigns
  for each row execute function public.set_updated_at();

create table if not exists public.advertisements (
  id               uuid primary key default gen_random_uuid(),
  campaign_id      uuid references public.ad_campaigns (id) on delete cascade,
  name             text not null,
  ad_type          public.ad_type not null default 'image',
  image_url        text,
  mobile_image_url text,
  alt_text         text,
  headline         text,
  body             text,
  cta_label        text,
  sponsor_label    text,
  destination_url  text check (destination_url is null or destination_url ~ '^https?://'),
  html_code        text,
  adsense_slot     text,
  weight           integer not null default 1 check (weight between 1 and 100),
  is_active        boolean not null default true,
  start_at         timestamptz,
  end_at           timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists advertisements_campaign_idx on public.advertisements (campaign_id);
create trigger advertisements_updated_at before update on public.advertisements
  for each row execute function public.set_updated_at();

create table if not exists public.ad_assignments (
  advertisement_id uuid not null references public.advertisements (id) on delete cascade,
  placement_id     uuid not null references public.ad_placements (id) on delete cascade,
  created_at       timestamptz not null default now(),
  primary key (advertisement_id, placement_id)
);
create index if not exists ad_assignments_placement_idx on public.ad_assignments (placement_id);

alter table public.newsletter_campaigns
  drop constraint if exists newsletter_campaigns_sponsor_ad_fk;
alter table public.newsletter_campaigns
  add constraint newsletter_campaigns_sponsor_ad_fk
  foreign key (sponsor_ad_id) references public.advertisements (id) on delete set null;

create table if not exists public.sponsored_content (
  id                  uuid primary key default gen_random_uuid(),
  article_id          uuid not null unique references public.articles (id) on delete cascade,
  advertiser_id       uuid references public.advertisers (id) on delete set null,
  campaign_id         uuid references public.ad_campaigns (id) on delete set null,
  sponsor_type        text not null default 'sponsored' check (sponsor_type in ('sponsored','brand_collaboration','product_promotion','paid_review','affiliate')),
  sponsor_name        text not null,
  sponsor_url         text check (sponsor_url is null or sponsor_url ~ '^https?://'),
  sponsor_logo_url    text,
  disclosure_text     text not null,
  disclosure_position text not null default 'top' check (disclosure_position in ('top','bottom','both')),
  link_rel            text not null default 'sponsored nofollow' check (link_rel in ('sponsored','sponsored nofollow','nofollow')),
  start_at            timestamptz,
  end_at              timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create trigger sponsored_content_updated_at before update on public.sponsored_content
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Tracking: deduplicated daily aggregates instead of one row per hit.
-- ---------------------------------------------------------------------------
create table if not exists public.ad_stats_daily (
  day              date not null,
  advertisement_id uuid not null references public.advertisements (id) on delete cascade,
  placement_id     uuid not null references public.ad_placements (id) on delete cascade,
  impressions      integer not null default 0,
  clicks           integer not null default 0,
  primary key (day, advertisement_id, placement_id)
);
create index if not exists ad_stats_ad_idx on public.ad_stats_daily (advertisement_id, day);
create index if not exists ad_stats_placement_idx on public.ad_stats_daily (placement_id, day);

-- Short-lived dedupe ledger (pruned after 3 days by prune_tracking_data()).
create table if not exists internal.ad_event_dedupe (
  day              date not null,
  advertisement_id uuid not null,
  placement_id     uuid not null,
  event            text not null,
  visitor_hash     text not null,
  primary key (day, advertisement_id, placement_id, event, visitor_hash)
);

create or replace function public.server_record_ad_event(
  p_secret text, p_ad_id uuid, p_placement_key text, p_event text, p_visitor_hash text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_placement uuid; v_new boolean := false; v_rows int;
begin
  perform internal.check_server_secret(p_secret);
  if p_event not in ('impression','click') then raise exception 'bad event'; end if;
  select id into v_placement from public.ad_placements where key = p_placement_key;
  if v_placement is null or not exists (select 1 from public.advertisements where id = p_ad_id) then
    return false;
  end if;
  insert into internal.ad_event_dedupe (day, advertisement_id, placement_id, event, visitor_hash)
  values (current_date, p_ad_id, v_placement, p_event, p_visitor_hash)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  v_new := v_rows > 0;
  if v_new then
    insert into public.ad_stats_daily as s (day, advertisement_id, placement_id, impressions, clicks)
    values (current_date, p_ad_id, v_placement,
            case when p_event = 'impression' then 1 else 0 end,
            case when p_event = 'click' then 1 else 0 end)
    on conflict (day, advertisement_id, placement_id) do update
      set impressions = s.impressions + excluded.impressions,
          clicks = s.clicks + excluded.clicks;
  end if;
  return v_new;
end $$;

-- Resolve the click destination server-side (prevents open redirects).
create or replace function public.ad_destination(p_ad_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select destination_url from public.advertisements where id = p_ad_id and destination_url is not null;
$$;

-- Eligible creatives for a set of placements, honouring placement status,
-- schedule windows, campaign status and category/path targeting.
create or replace function public.get_ads_for_placements(p_keys text[], p_category_id uuid default null, p_path text default null)
returns table (
  placement_key text, placement_rotation text, placement_max integer, placement_priority integer,
  desktop_size text, tablet_size text, mobile_size text,
  ad_id uuid, ad_type public.ad_type, image_url text, mobile_image_url text, alt_text text,
  headline text, body text, cta_label text, sponsor_label text, has_destination boolean,
  html_code text, adsense_slot text, weight integer, advertiser_name text
) language sql stable security definer set search_path = '' as $$
  select p.key, p.rotation, p.max_ads, p.priority, p.desktop_size, p.tablet_size, p.mobile_size,
         a.id, a.ad_type, a.image_url, a.mobile_image_url, a.alt_text, a.headline, a.body,
         a.cta_label, coalesce(a.sponsor_label, adv.company_name), a.destination_url is not null,
         a.html_code, a.adsense_slot, a.weight, adv.company_name
  from public.ad_placements p
  join public.ad_assignments aa on aa.placement_id = p.id
  join public.advertisements a on a.id = aa.advertisement_id
  left join public.ad_campaigns c on c.id = a.campaign_id
  left join public.advertisers adv on adv.id = c.advertiser_id
  where p.key = any(p_keys)
    and p.is_active
    and (p.start_at is null or p.start_at <= now())
    and (p.end_at is null or p.end_at > now())
    and a.is_active
    and a.ad_type = any(p.allowed_types)
    and (a.start_at is null or a.start_at <= now())
    and (a.end_at is null or a.end_at > now())
    and (c.id is null or (c.status = 'active'
         and (c.start_at is null or c.start_at <= now())
         and (c.end_at is null or c.end_at > now())))
    and (cardinality(p.target_categories) = 0 or p_category_id = any(p.target_categories))
    and (cardinality(p.target_paths) = 0 or exists (
          select 1 from unnest(p.target_paths) tp where p_path is not null and p_path like replace(tp, '*', '%')))
  order by p.key, a.weight desc;
$$;

-- Active placements (for rendering slot containers even without ads).
create or replace function public.active_placement_keys()
returns setof text language sql stable security definer set search_path = '' as $$
  select key from public.ad_placements
  where is_active and (start_at is null or start_at <= now()) and (end_at is null or end_at > now());
$$;

create or replace function public.submit_advertiser_inquiry(
  p_secret text, p_company text, p_contact text, p_email text, p_phone text, p_website text,
  p_industry text, p_budget text, p_campaign_type text, p_message text, p_ip_hash text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform internal.check_server_secret(p_secret);
  insert into public.advertiser_inquiries
    (company_name, contact_person, email, phone, website, industry, budget_range, campaign_type, message, ip_hash)
  values (p_company, p_contact, lower(p_email), p_phone, p_website, p_industry, p_budget, p_campaign_type, p_message, p_ip_hash)
  returning id into v_id;
  return v_id;
end $$;

-- Convert an inquiry into an advertiser record (staff only).
create or replace function public.convert_inquiry_to_advertiser(p_inquiry_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare i public.advertiser_inquiries; v_id uuid;
begin
  if not public.has_permission('advertisers.manage') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  select * into i from public.advertiser_inquiries where id = p_inquiry_id for update;
  if not found then raise exception 'inquiry not found'; end if;
  if i.advertiser_id is not null then return i.advertiser_id; end if;
  insert into public.advertisers (company_name, contact_person, email, phone, website, industry, notes, status)
  values (i.company_name, i.contact_person, i.email, i.phone, i.website, i.industry,
          'Converted from inquiry on ' || to_char(i.created_at, 'YYYY-MM-DD') || E'.\n\n' || i.message, 'active')
  returning id into v_id;
  update public.advertiser_inquiries set status = 'converted', advertiser_id = v_id where id = i.id;
  return v_id;
end $$;
