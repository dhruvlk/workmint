-- =============================================================================
-- WORKMINT · 0002 · Content: authors, categories, tags, articles, media
-- =============================================================================

create table if not exists public.authors (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid unique references public.profiles (id) on delete set null,
  name         text not null check (char_length(name) between 2 and 120),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  designation  text,
  bio          text,
  email        text,
  avatar_url   text,
  social_links jsonb not null default '{}'::jsonb,
  is_featured  boolean not null default false,
  status       public.record_status not null default 'active',
  is_sample    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger authors_updated_at before update on public.authors
  for each row execute function public.set_updated_at();

create table if not exists public.categories (
  id              uuid primary key default gen_random_uuid(),
  parent_id       uuid references public.categories (id) on delete set null,
  name            text not null check (char_length(name) between 2 and 80),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description     text,
  image_url       text,
  accent_color    text check (accent_color is null or accent_color ~ '^#[0-9a-fA-F]{6}$'),
  seo_title       text,
  seo_description text,
  sort_order      integer not null default 0,
  status          public.record_status not null default 'active',
  is_sample       boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
create index if not exists categories_sort_idx on public.categories (status, sort_order);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

create table if not exists public.tags (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text,
  is_sample   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger tags_updated_at before update on public.tags
  for each row execute function public.set_updated_at();

create table if not exists public.media (
  id          uuid primary key default gen_random_uuid(),
  bucket      text not null default 'media',
  path        text not null,
  url         text not null,
  file_name   text not null,
  mime_type   text not null,
  size_bytes  integer not null check (size_bytes > 0),
  width       integer,
  height      integer,
  alt_text    text,
  caption     text,
  folder      text not null default 'general',
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (bucket, path)
);
create index if not exists media_created_idx on public.media (created_at desc);
create trigger media_updated_at before update on public.media
  for each row execute function public.set_updated_at();

create table if not exists public.articles (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null check (char_length(title) between 3 and 200),
  subtitle            text,
  slug                text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  excerpt             text,
  content_json        jsonb,
  content_html        text not null default '',
  content_text        text not null default '',
  cover_image_url     text,
  cover_image_alt     text,
  cover_image_caption text,
  author_id           uuid references public.authors (id) on delete set null,
  category_id         uuid references public.categories (id) on delete set null,
  status              public.article_status not null default 'draft',
  published_at        timestamptz,
  word_count          integer not null default 0,
  reading_time        integer not null default 1,
  is_featured         boolean not null default false,
  is_editors_pick     boolean not null default false,
  is_trending         boolean not null default false,
  allow_comments      boolean not null default true,
  show_toc            boolean not null default true,
  view_count          bigint not null default 0,
  -- SEO
  seo_title           text,
  meta_description    text,
  focus_keyword       text,
  secondary_keywords  text[] not null default '{}',
  canonical_url       text,
  og_title            text,
  og_description      text,
  og_image_url        text,
  twitter_image_url   text,
  robots_index        boolean not null default true,
  robots_follow       boolean not null default true,
  schema_type         text not null default 'BlogPosting' check (schema_type in ('Article','BlogPosting','NewsArticle','TechArticle','Review','HowTo')),
  schema_extra        jsonb not null default '{}'::jsonb,
  -- bookkeeping
  is_sample           boolean not null default false,
  created_by          uuid references public.profiles (id) on delete set null,
  updated_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  search_vector       tsvector generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(subtitle, '') || ' ' || coalesce(excerpt, '')), 'B') ||
    setweight(to_tsvector('english'::regconfig, coalesce(focus_keyword, '')), 'B') ||
    setweight(to_tsvector('english'::regconfig, left(coalesce(content_text, ''), 200000)), 'D')
  ) stored,
  check (status not in ('published','scheduled') or published_at is not null)
);

create index if not exists articles_public_idx on public.articles (status, published_at desc);
create index if not exists articles_category_idx on public.articles (category_id, published_at desc);
create index if not exists articles_author_idx on public.articles (author_id, published_at desc);
create index if not exists articles_featured_idx on public.articles (is_featured) where is_featured;
create index if not exists articles_views_idx on public.articles (view_count desc);
create index if not exists articles_search_idx on public.articles using gin (search_vector);
create index if not exists articles_title_trgm_idx on public.articles using gin (title extensions.gin_trgm_ops);
create trigger articles_updated_at before update on public.articles
  for each row execute function public.set_updated_at();

create table if not exists public.article_tags (
  article_id uuid not null references public.articles (id) on delete cascade,
  tag_id     uuid not null references public.tags (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (article_id, tag_id)
);
create index if not exists article_tags_tag_idx on public.article_tags (tag_id);

create table if not exists public.article_revisions (
  id           uuid primary key default gen_random_uuid(),
  article_id   uuid not null references public.articles (id) on delete cascade,
  kind         text not null default 'manual' check (kind in ('manual','autosave','publish')),
  title        text not null,
  content_json jsonb,
  content_html text not null default '',
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists article_revisions_article_idx on public.article_revisions (article_id, created_at desc);

-- Keep at most 50 revisions per article.
create or replace function public.prune_article_revisions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.article_revisions
  where article_id = new.article_id
    and id in (
      select id from public.article_revisions
      where article_id = new.article_id
      order by created_at desc offset 50
    );
  return null;
end $$;
create trigger article_revisions_prune after insert on public.article_revisions
  for each row execute function public.prune_article_revisions();

-- Workflow guard: only publishers may publish/schedule/archive; authors may
-- only touch their own work.  Enforced in the DB so no client can bypass it.
create or replace function public.enforce_article_workflow()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Service role / SQL editor (no JWT) bypasses workflow checks.
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  end if;
  new.updated_by := auth.uid();

  if new.status in ('published','scheduled','archived')
     and (tg_op = 'INSERT' or new.status is distinct from old.status or new.published_at is distinct from old.published_at)
     and not public.has_permission('articles.publish') then
    raise exception 'You do not have permission to publish articles' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and old.status = 'published' and not public.has_permission('articles.publish')
     and not public.has_permission('articles.edit_any') then
    raise exception 'Published articles can only be edited by editors' using errcode = '42501';
  end if;

  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger articles_workflow before insert or update on public.articles
  for each row execute function public.enforce_article_workflow();

-- Flip scheduled articles whose time has come (visibility already works via
-- RLS on published_at; this keeps admin status accurate).
create or replace function public.publish_due_articles()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.articles set status = 'published'
  where status = 'scheduled' and published_at <= now();
  get diagnostics n = row_count;
  return n;
end $$;

-- Remove every row flagged as sample/demo content.
create or replace function public.remove_sample_content()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a int; c int; t int; au int;
begin
  if auth.uid() is not null and not public.has_role('super_admin') then
    raise exception 'only a super admin can remove sample content' using errcode = '42501';
  end if;
  delete from public.articles where is_sample; get diagnostics a = row_count;
  delete from public.tags where is_sample; get diagnostics t = row_count;
  delete from public.categories where is_sample
    and not exists (select 1 from public.articles x where x.category_id = categories.id);
  get diagnostics c = row_count;
  delete from public.authors where is_sample
    and not exists (select 1 from public.articles x where x.author_id = authors.id);
  get diagnostics au = row_count;
  return jsonb_build_object('articles', a, 'categories', c, 'tags', t, 'authors', au);
end $$;
