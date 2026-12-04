-- =============================================================================
-- WORKMINT · 0007 · Row Level Security
-- Every table in `public` has RLS enabled.  Anonymous visitors can only read
-- published/active content; all writes require a staff permission or go
-- through validated SECURITY DEFINER RPCs.
-- =============================================================================

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','user_roles','role_permissions','activity_logs','authors','categories','tags','media',
    'articles','article_tags','article_revisions','comments','bookmarks','subscribers',
    'newsletter_campaigns','contact_messages','advertisers','advertiser_inquiries','ad_placements',
    'ad_campaigns','advertisements','ad_assignments','sponsored_content','ad_stats_daily',
    'page_views','analytics_events','site_settings','seo_settings','navigation_items','pages']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Helper: can the current user edit the given article?
create or replace function public.can_edit_article(p_article_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_permission('articles.edit_any') or exists (
    select 1 from public.articles a
    left join public.authors au on au.id = a.author_id
    where a.id = p_article_id
      and public.has_permission('articles.edit_own')
      and (a.created_by = auth.uid() or au.profile_id = auth.uid())
  );
$$;

create or replace function public.article_is_public(p_article_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.articles
    where id = p_article_id and status in ('published','scheduled') and published_at <= now());
$$;

-- profiles -------------------------------------------------------------------
create policy "profiles: self or staff read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy "profiles: self update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: users.manage update" on public.profiles for update to authenticated
  using (public.has_permission('users.manage')) with check (public.has_permission('users.manage'));

-- roles & permissions (writes only through set_user_role) ----------------------
create policy "user_roles: self or manager read" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_permission('users.manage'));
create policy "role_permissions: staff read" on public.role_permissions for select to authenticated
  using (public.is_staff());
create policy "role_permissions: super admin write" on public.role_permissions for all to authenticated
  using (public.has_role('super_admin')) with check (public.has_role('super_admin'));

-- activity log -----------------------------------------------------------------
create policy "activity: read" on public.activity_logs for select to authenticated
  using (public.has_permission('activity.view'));
create policy "activity: staff insert own" on public.activity_logs for insert to authenticated
  with check (public.is_staff() and actor_id = auth.uid());

-- authors ----------------------------------------------------------------------
create policy "authors: public read active" on public.authors for select to anon, authenticated
  using (status = 'active' or public.is_staff());
create policy "authors: manage" on public.authors for all to authenticated
  using (public.has_permission('authors.manage')) with check (public.has_permission('authors.manage'));
create policy "authors: self update" on public.authors for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- categories & tags --------------------------------------------------------------
create policy "categories: public read active" on public.categories for select to anon, authenticated
  using (status = 'active' or public.is_staff());
create policy "categories: manage" on public.categories for all to authenticated
  using (public.has_permission('categories.manage')) with check (public.has_permission('categories.manage'));

create policy "tags: public read" on public.tags for select to anon, authenticated using (true);
create policy "tags: manage" on public.tags for all to authenticated
  using (public.has_permission('tags.manage')) with check (public.has_permission('tags.manage'));
create policy "tags: writers create" on public.tags for insert to authenticated
  with check (public.has_permission('articles.create'));

-- media ------------------------------------------------------------------------
create policy "media: staff read" on public.media for select to authenticated using (public.is_staff());
create policy "media: upload" on public.media for insert to authenticated
  with check (public.has_permission('media.upload') and uploaded_by = auth.uid());
create policy "media: manage or own" on public.media for update to authenticated
  using (public.has_permission('media.manage') or uploaded_by = auth.uid())
  with check (public.has_permission('media.manage') or uploaded_by = auth.uid());
create policy "media: delete manage or own" on public.media for delete to authenticated
  using (public.has_permission('media.manage') or uploaded_by = auth.uid());

-- articles ---------------------------------------------------------------------
create policy "articles: public read published" on public.articles for select to anon, authenticated
  using (status in ('published','scheduled') and published_at <= now());
create policy "articles: staff read" on public.articles for select to authenticated
  using (public.has_permission('articles.edit_any')
         or (public.has_permission('articles.edit_own') and (created_by = auth.uid()
             or exists (select 1 from public.authors au where au.id = author_id and au.profile_id = auth.uid()))));
create policy "articles: create" on public.articles for insert to authenticated
  with check (public.has_permission('articles.create'));
create policy "articles: update" on public.articles for update to authenticated
  using (public.can_edit_article(id)) with check (public.has_permission('articles.edit_any')
         or (public.has_permission('articles.edit_own') and (created_by = auth.uid()
             or exists (select 1 from public.authors au where au.id = author_id and au.profile_id = auth.uid()))));
create policy "articles: delete" on public.articles for delete to authenticated
  using (public.has_permission('articles.delete')
         or (status = 'draft' and created_by = auth.uid() and public.has_permission('articles.edit_own')));

create policy "article_tags: public read" on public.article_tags for select to anon, authenticated
  using (public.article_is_public(article_id) or public.can_edit_article(article_id));
create policy "article_tags: write" on public.article_tags for all to authenticated
  using (public.can_edit_article(article_id)) with check (public.can_edit_article(article_id));

create policy "revisions: read" on public.article_revisions for select to authenticated
  using (public.can_edit_article(article_id));
create policy "revisions: insert" on public.article_revisions for insert to authenticated
  with check (public.can_edit_article(article_id) and created_by = auth.uid());

-- comments (public reads go through the public_comments view) --------------------
create policy "comments: moderators" on public.comments for all to authenticated
  using (public.has_permission('comments.moderate')) with check (public.has_permission('comments.moderate'));

create or replace view public.public_comments with (security_barrier = true) as
  select c.id, c.article_id, c.parent_id, c.author_name, c.content, c.is_staff_reply, c.created_at
  from public.comments c
  where c.status = 'approved' and public.article_is_public(c.article_id);
alter view public.public_comments owner to postgres;
grant select on public.public_comments to anon, authenticated;

-- bookmarks --------------------------------------------------------------------
create policy "bookmarks: own" on public.bookmarks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- subscribers / newsletter / contact ----------------------------------------------
create policy "subscribers: manage" on public.subscribers for all to authenticated
  using (public.has_permission('subscribers.manage')) with check (public.has_permission('subscribers.manage'));
create policy "newsletter: manage" on public.newsletter_campaigns for all to authenticated
  using (public.has_permission('newsletter.manage')) with check (public.has_permission('newsletter.manage'));
create policy "contact: manage" on public.contact_messages for all to authenticated
  using (public.has_permission('contact.manage')) with check (public.has_permission('contact.manage'));

-- advertising --------------------------------------------------------------------
create policy "advertisers: manage" on public.advertisers for all to authenticated
  using (public.has_permission('advertisers.manage') or public.has_permission('ads.manage'))
  with check (public.has_permission('advertisers.manage'));
create policy "inquiries: manage" on public.advertiser_inquiries for all to authenticated
  using (public.has_permission('advertisers.manage')) with check (public.has_permission('advertisers.manage'));
create policy "placements: public read" on public.ad_placements for select to anon, authenticated using (true);
create policy "placements: manage" on public.ad_placements for all to authenticated
  using (public.has_permission('ads.manage')) with check (public.has_permission('ads.manage'));
create policy "campaigns: manage" on public.ad_campaigns for all to authenticated
  using (public.has_permission('ads.manage')) with check (public.has_permission('ads.manage'));
create policy "ads: manage" on public.advertisements for all to authenticated
  using (public.has_permission('ads.manage')) with check (public.has_permission('ads.manage'));
create policy "assignments: manage" on public.ad_assignments for all to authenticated
  using (public.has_permission('ads.manage')) with check (public.has_permission('ads.manage'));
create policy "ad stats: read" on public.ad_stats_daily for select to authenticated
  using (public.has_permission('ads.manage') or public.has_permission('analytics.view'));

create policy "sponsored: public read" on public.sponsored_content for select to anon, authenticated
  using (public.article_is_public(article_id) or public.is_staff());
create policy "sponsored: manage" on public.sponsored_content for all to authenticated
  using (public.has_permission('sponsored.manage')) with check (public.has_permission('sponsored.manage'));

-- analytics --------------------------------------------------------------------
create policy "page_views: read" on public.page_views for select to authenticated
  using (public.has_permission('analytics.view') or public.has_permission('dashboard.view'));
create policy "events: read" on public.analytics_events for select to authenticated
  using (public.has_permission('analytics.view'));

-- settings & CMS -------------------------------------------------------------------
create policy "site_settings: public read" on public.site_settings for select to anon, authenticated
  using (is_public or public.is_staff());
create policy "site_settings: manage" on public.site_settings for all to authenticated
  using (public.has_permission('settings.manage')
         or (key = 'integrations' and public.has_permission('seo.manage')))
  with check (public.has_permission('settings.manage')
         or (key = 'integrations' and public.has_permission('seo.manage')));

create policy "seo_settings: public read" on public.seo_settings for select to anon, authenticated using (true);
create policy "seo_settings: manage" on public.seo_settings for update to authenticated
  using (public.has_permission('seo.manage')) with check (public.has_permission('seo.manage'));

create policy "navigation: public read" on public.navigation_items for select to anon, authenticated
  using (is_active or public.is_staff());
create policy "navigation: manage" on public.navigation_items for all to authenticated
  using (public.has_permission('navigation.manage')) with check (public.has_permission('navigation.manage'));

create policy "pages: public read" on public.pages for select to anon, authenticated
  using (status = 'published' or public.is_staff());
create policy "pages: manage" on public.pages for all to authenticated
  using (public.has_permission('pages.manage')) with check (public.has_permission('pages.manage'));

-- Admin-only RPCs: deny anonymous execution outright (they also check
-- permissions internally).
revoke execute on function public.admin_traffic_series(integer) from anon;
revoke execute on function public.admin_top_articles(integer, integer) from anon;
revoke execute on function public.admin_top_paths(integer, integer) from anon;
revoke execute on function public.admin_ad_performance(integer) from anon;
revoke execute on function public.admin_dashboard_counts() from anon;
revoke execute on function public.set_user_role(uuid, public.app_role, boolean) from anon;
revoke execute on function public.convert_inquiry_to_advertiser(uuid) from anon;
revoke execute on function public.remove_sample_content() from anon;
