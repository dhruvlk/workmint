-- Workmint: which published articles hold the Featured / Editor's pick / Trending flags?
-- READ-ONLY (one SELECT). Changes nothing.
select
  case when a.schema_extra ->> 'workmint_demo' = 'true' then 'DEMO'
       when a.is_sample then 'OLD SAMPLE'
       else 'REAL' end                                   as kind,
  a.title,
  a.slug,
  a.is_featured                                          as featured,
  a.is_editors_pick                                      as editors_pick,
  a.is_trending                                          as trending,
  a.published_at,
  a.updated_at
from public.articles a
where a.status = 'published'
  and a.published_at <= now()
  and (a.is_featured or a.is_editors_pick or a.is_trending)
order by kind desc, a.published_at desc;
