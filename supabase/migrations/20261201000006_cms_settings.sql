-- =============================================================================
-- WORKMINT · 0006 · CMS: site settings, SEO settings, navigation, pages
-- =============================================================================

-- Key/value settings groups (general, hero, homepage, social, footer,
-- comments, newsletter, sponsored, integrations).  Values are JSON objects
-- validated by the application before writing.
create table if not exists public.site_settings (
  key        text primary key check (key ~ '^[a-z_]+$'),
  value      jsonb not null default '{}'::jsonb,
  is_public  boolean not null default true,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

-- Singleton row of global SEO configuration.
create table if not exists public.seo_settings (
  id                  integer primary key default 1 check (id = 1),
  site_title          text not null default 'Workmint',
  title_template      text not null default '%s · Workmint',
  site_description    text not null default '',
  default_keywords    text[] not null default '{}',
  default_og_image    text,
  canonical_base_url  text,
  home_seo_title      text,
  home_meta_description text,
  twitter_handle      text,
  organization_name   text not null default 'Workmint',
  organization_logo   text,
  google_verification text,
  bing_verification   text,
  index_site          boolean not null default true,
  updated_by          uuid references public.profiles (id) on delete set null,
  updated_at          timestamptz not null default now()
);
create trigger seo_settings_updated_at before update on public.seo_settings
  for each row execute function public.set_updated_at();

create table if not exists public.navigation_items (
  id          uuid primary key default gen_random_uuid(),
  location    text not null check (location in ('header','footer_explore','footer_company','footer_legal')),
  label       text not null check (char_length(label) between 1 and 60),
  href        text not null check (href ~ '^(/|https?://)'),
  parent_id   uuid references public.navigation_items (id) on delete cascade,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  open_in_new_tab boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists navigation_items_loc_idx on public.navigation_items (location, sort_order);
create trigger navigation_items_updated_at before update on public.navigation_items
  for each row execute function public.set_updated_at();

create table if not exists public.pages (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title            text not null,
  summary          text,
  content_html     text not null default '',
  seo_title        text,
  meta_description text,
  robots_index     boolean not null default true,
  status           text not null default 'published' check (status in ('draft','published')),
  is_system        boolean not null default false,
  show_in_sitemap  boolean not null default true,
  updated_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger pages_updated_at before update on public.pages
  for each row execute function public.set_updated_at();

create or replace function public.protect_system_pages()
returns trigger language plpgsql as $$
begin
  if old.is_system then
    raise exception 'System pages cannot be deleted (unpublish them instead)';
  end if;
  return old;
end $$;
create trigger pages_protect before delete on public.pages
  for each row execute function public.protect_system_pages();
