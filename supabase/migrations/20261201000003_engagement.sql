-- =============================================================================
-- WORKMINT · 0003 · Engagement: comments, bookmarks, subscribers, newsletter,
-- contact messages.  Public writes go through secret-protected RPCs that the
-- Next.js server calls after validation, bot checks and rate limiting.
-- =============================================================================

do $$ begin
  create type public.comment_status as enum ('pending','approved','rejected','spam');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.subscriber_status as enum ('pending','active','unsubscribed','bounced');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.campaign_status as enum ('draft','scheduled','sending','sent','failed');
exception when duplicate_object then null; end $$;

create table if not exists public.comments (
  id             uuid primary key default gen_random_uuid(),
  article_id     uuid not null references public.articles (id) on delete cascade,
  parent_id      uuid references public.comments (id) on delete cascade,
  author_name    text not null check (char_length(author_name) between 2 and 80),
  author_email   text not null,
  content        text not null check (char_length(content) between 2 and 5000),
  status         public.comment_status not null default 'pending',
  is_staff_reply boolean not null default false,
  user_id        uuid references public.profiles (id) on delete set null,
  report_count   integer not null default 0,
  ip_hash        text,
  user_agent     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists comments_article_idx on public.comments (article_id, status, created_at);
create index if not exists comments_status_idx on public.comments (status, created_at desc);
create trigger comments_updated_at before update on public.comments
  for each row execute function public.set_updated_at();

create table if not exists public.bookmarks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  article_id uuid not null references public.articles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, article_id)
);

create table if not exists public.subscribers (
  id                uuid primary key default gen_random_uuid(),
  email             extensions.citext not null unique,
  name              text,
  status            public.subscriber_status not null default 'pending',
  source            text not null default 'website',
  confirm_token     text unique default encode(extensions.gen_random_bytes(24), 'hex'),
  unsubscribe_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  consent_text      text,
  consented_at      timestamptz,
  confirmed_at      timestamptz,
  unsubscribed_at   timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists subscribers_status_idx on public.subscribers (status, created_at desc);
create trigger subscribers_updated_at before update on public.subscribers
  for each row execute function public.set_updated_at();

create table if not exists public.newsletter_campaigns (
  id               uuid primary key default gen_random_uuid(),
  subject          text not null check (char_length(subject) between 3 and 200),
  preheader        text,
  content_html     text not null default '',
  status           public.campaign_status not null default 'draft',
  scheduled_at     timestamptz,
  sent_at          timestamptz,
  recipients_count integer not null default 0,
  sent_count       integer not null default 0,
  failed_count     integer not null default 0,
  open_count       integer not null default 0,
  click_count      integer not null default 0,
  sponsor_ad_id    uuid,
  last_error       text,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger newsletter_campaigns_updated_at before update on public.newsletter_campaigns
  for each row execute function public.set_updated_at();

create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null default 'contact' check (kind in ('contact','pitch')),
  name       text not null check (char_length(name) between 2 and 120),
  email      text not null,
  subject    text not null check (char_length(subject) between 2 and 200),
  message    text not null check (char_length(message) between 10 and 8000),
  status     text not null default 'new' check (status in ('new','read','replied','archived')),
  ip_hash    text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists contact_messages_status_idx on public.contact_messages (status, created_at desc);
create trigger contact_messages_updated_at before update on public.contact_messages
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Public RPCs (server-secret protected)
-- ---------------------------------------------------------------------------

create or replace function public.submit_comment(
  p_secret text, p_article_id uuid, p_parent_id uuid, p_name text, p_email text,
  p_content text, p_ip_hash text, p_user_agent text, p_status public.comment_status
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_allowed boolean;
begin
  perform internal.check_server_secret(p_secret);
  select allow_comments into v_allowed from public.articles
   where id = p_article_id and status in ('published','scheduled') and published_at <= now();
  if v_allowed is null then raise exception 'article not found'; end if;
  if not v_allowed then raise exception 'comments are closed'; end if;
  if p_parent_id is not null and not exists (
     select 1 from public.comments where id = p_parent_id and article_id = p_article_id and status = 'approved') then
    raise exception 'invalid parent comment';
  end if;
  insert into public.comments (article_id, parent_id, author_name, author_email, content, status, ip_hash, user_agent)
  values (p_article_id, p_parent_id, p_name, lower(p_email), p_content, p_status, p_ip_hash, left(p_user_agent, 300))
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'status', p_status);
end $$;

create or replace function public.report_comment(p_secret text, p_comment_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  update public.comments set report_count = report_count + 1 where id = p_comment_id and status = 'approved';
end $$;

-- Returns tokens so the server can email confirmation / unsubscribe links.
create or replace function public.subscribe_email(
  p_secret text, p_email text, p_name text, p_source text, p_double_opt_in boolean, p_consent_text text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.subscribers;
begin
  perform internal.check_server_secret(p_secret);
  select * into r from public.subscribers where lower(email::text) = lower(p_email);
  if found then
    if r.status = 'active' then
      return jsonb_build_object('state', 'already_active');
    end if;
    update public.subscribers
       set status = case when p_double_opt_in then 'pending'::public.subscriber_status else 'active'::public.subscriber_status end,
           confirm_token = case when p_double_opt_in then encode(extensions.gen_random_bytes(24), 'hex') else null end,
           confirmed_at = case when p_double_opt_in then null else now() end,
           unsubscribed_at = null,
           name = coalesce(p_name, name),
           consent_text = p_consent_text, consented_at = now()
     where id = r.id returning * into r;
  else
    insert into public.subscribers (email, name, source, status, confirm_token, confirmed_at, consent_text, consented_at)
    values (lower(p_email), p_name, coalesce(p_source, 'website'),
            case when p_double_opt_in then 'pending'::public.subscriber_status else 'active'::public.subscriber_status end,
            case when p_double_opt_in then encode(extensions.gen_random_bytes(24), 'hex') else null end,
            case when p_double_opt_in then null else now() end,
            p_consent_text, now())
    returning * into r;
  end if;
  return jsonb_build_object('state', r.status, 'confirm_token', r.confirm_token,
                            'unsubscribe_token', r.unsubscribe_token, 'email', r.email::text);
end $$;

-- Token-based actions: the token itself is the credential, so these are
-- callable by anyone holding the link.
create or replace function public.confirm_subscription(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.subscribers;
begin
  if p_token is null or length(p_token) < 32 then return jsonb_build_object('ok', false); end if;
  update public.subscribers set status = 'active', confirmed_at = now(), confirm_token = null
   where confirm_token = p_token and status = 'pending'
  returning * into r;
  if not found then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'email', r.email::text, 'unsubscribe_token', r.unsubscribe_token);
end $$;

create or replace function public.unsubscribe_email(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.subscribers;
begin
  if p_token is null or length(p_token) < 32 then return jsonb_build_object('ok', false); end if;
  update public.subscribers set status = 'unsubscribed', unsubscribed_at = now()
   where unsubscribe_token = p_token
  returning * into r;
  if not found then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'email', r.email::text);
end $$;

create or replace function public.submit_contact_message(
  p_secret text, p_kind text, p_name text, p_email text, p_subject text, p_message text, p_ip_hash text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform internal.check_server_secret(p_secret);
  insert into public.contact_messages (kind, name, email, subject, message, ip_hash)
  values (p_kind, p_name, lower(p_email), p_subject, p_message, p_ip_hash)
  returning id into v_id;
  return v_id;
end $$;

-- Recipients for a scheduled send triggered by cron (no user session).
create or replace function public.server_campaign_recipients(p_secret text, p_campaign_id uuid)
returns table (email text, name text, unsubscribe_token text)
language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  return query select s.email::text, s.name, s.unsubscribe_token
    from public.subscribers s where s.status = 'active' order by s.created_at;
end $$;

create or replace function public.server_due_campaigns(p_secret text)
returns setof public.newsletter_campaigns
language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  return query
    update public.newsletter_campaigns set status = 'sending'
     where status = 'scheduled' and scheduled_at <= now()
    returning *;
end $$;

create or replace function public.server_finish_campaign(
  p_secret text, p_campaign_id uuid, p_recipients integer, p_sent integer, p_failed integer, p_error text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform internal.check_server_secret(p_secret);
  update public.newsletter_campaigns
     set status = case when p_sent = 0 and p_recipients > 0 then 'failed'::public.campaign_status else 'sent'::public.campaign_status end,
         sent_at = now(), recipients_count = p_recipients, sent_count = p_sent,
         failed_count = p_failed, last_error = p_error
   where id = p_campaign_id;
end $$;
