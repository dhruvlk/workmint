-- =============================================================================
-- WORKMINT · 0001 · Core: extensions, enums, helpers, identity & permissions
-- =============================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists citext with schema extensions;

-- Private schema: never exposed through the Data API (PostgREST).
create schema if not exists internal;
revoke all on schema internal from public;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('super_admin','admin','editor','author','marketing_manager');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.article_status as enum ('draft','scheduled','published','archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.record_status as enum ('active','inactive');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace function public.slugify(value text)
returns text language sql immutable strict as $$
  select trim(both '-' from regexp_replace(lower(value), '[^a-z0-9]+', '-', 'g'));
$$;

-- Private configuration (server secret used by trusted server-side RPCs).
create table if not exists internal.config (
  key   text primary key,
  value text not null,
  created_at timestamptz not null default now()
);

insert into internal.config (key, value)
values ('server_secret', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (key) do nothing;

create or replace function internal.check_server_secret(p_secret text)
returns void language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  select value into v from internal.config where key = 'server_secret';
  if v is null or p_secret is null or p_secret <> v then
    raise exception 'invalid server secret' using errcode = '28000';
  end if;
end $$;
revoke all on function internal.check_server_secret(text) from public;

-- Lets the app verify its WORKMINT_SERVER_SECRET without revealing the value.
create or replace function public.verify_server_secret(p_secret text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  select value into v from internal.config where key = 'server_secret';
  return v is not null and p_secret is not null and v = p_secret;
end $$;

-- ---------------------------------------------------------------------------
-- Rate limiting (fixed window, DB-backed so it works across serverless nodes)
-- ---------------------------------------------------------------------------
create table if not exists internal.rate_limits (
  bucket       text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (bucket, window_start)
);

create or replace function internal.hit_rate_limit(p_bucket text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into internal.rate_limits as r (bucket, window_start, hits)
  values (p_bucket, v_window, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;
revoke all on function internal.hit_rate_limit(text, integer, integer) from public;

-- Public wrapper used by server routes (secret-protected).
create or replace function public.server_rate_limit(p_secret text, p_bucket text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  return internal.hit_rate_limit(p_bucket, p_max, p_window_seconds);
end $$;

-- ---------------------------------------------------------------------------
-- Profiles, roles, permissions
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create table if not exists public.user_roles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create index if not exists user_roles_user_idx on public.user_roles (user_id);

create table if not exists public.role_permissions (
  id         uuid primary key default gen_random_uuid(),
  role       public.app_role not null,
  permission text not null,
  created_at timestamptz not null default now(),
  unique (role, permission)
);

-- New auth user -> profile row
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Permission helpers (SECURITY DEFINER so they can be used inside RLS
-- without recursive policy evaluation).
create or replace function public.has_permission(p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role = ur.role
    where ur.user_id = auth.uid() and rp.permission = p_permission
  );
$$;

create or replace function public.has_role(p_role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = p_role);
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid());
$$;

create or replace function public.my_permissions()
returns setof text language sql stable security definer set search_path = '' as $$
  select distinct rp.permission
  from public.user_roles ur join public.role_permissions rp on rp.role = ur.role
  where ur.user_id = auth.uid();
$$;

-- Role assignment guarded server-side: only super admins may grant/revoke
-- super_admin; users.manage holders may manage the other roles.
create or replace function public.set_user_role(p_user_id uuid, p_role public.app_role, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_permission('users.manage') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_role = 'super_admin' and not public.has_role('super_admin') then
    raise exception 'only a super admin can change super admin access' using errcode = '42501';
  end if;
  if p_enabled then
    insert into public.user_roles (user_id, role) values (p_user_id, p_role) on conflict do nothing;
  else
    if p_role = 'super_admin' and (select count(*) from public.user_roles where role = 'super_admin') <= 1 then
      raise exception 'cannot remove the last super admin';
    end if;
    delete from public.user_roles where user_id = p_user_id and role = p_role;
  end if;
end $$;

-- Bootstrap helper: run manually in the SQL editor (postgres role) to make
-- the first super admin.  Not callable through the API.
create or replace function internal.grant_role_by_email(p_email text, p_role public.app_role)
returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then raise exception 'No auth user with email %', p_email; end if;
  insert into public.profiles (id, email) values (v_id, p_email) on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (v_id, p_role) on conflict do nothing;
end $$;
revoke all on function internal.grant_role_by_email(text, public.app_role) from public;

-- ---------------------------------------------------------------------------
-- Activity log (audit trail)
-- ---------------------------------------------------------------------------
create table if not exists public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  entity_type text not null,
  entity_id   text,
  summary     text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists activity_logs_created_idx on public.activity_logs (created_at desc);
create index if not exists activity_logs_entity_idx on public.activity_logs (entity_type, entity_id);
