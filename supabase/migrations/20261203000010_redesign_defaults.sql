-- =============================================================================
-- WORKMINT · 0010 · Redesign defaults (Dec 2026)
-- Updates the hero copy and homepage section order for the new design — but
-- ONLY where they still hold the original, untouched defaults, so anything an
-- admin has customised is left alone.
-- =============================================================================

update public.site_settings
set value = value
  || jsonb_build_object(
       'headline', 'Ideas that inspire. Stories that move you.',
       'primary_cta_label', 'Explore articles',
       'secondary_cta_label', 'Discover stories',
       'secondary_cta_href', '/trending')
where key = 'hero'
  and value ->> 'headline' = 'Fresh thinking for people who do serious work.';

update public.site_settings
set value = jsonb_build_object('sections', jsonb_build_array(
    jsonb_build_object('key','featured','title','Featured stories','enabled',true),
    jsonb_build_object('key','categories','title','Explore topics','enabled',true),
    jsonb_build_object('key','trending','title','Trending now','enabled',true),
    jsonb_build_object('key','latest','title','Latest stories','enabled',true),
    jsonb_build_object('key','authors','title','Meet the writers','enabled',true),
    jsonb_build_object('key','newsletter','title','Newsletter','enabled',true),
    jsonb_build_object('key','editors_picks','title','Editor''s picks','enabled',true),
    jsonb_build_object('key','highlights','title','Editorial highlights','enabled',true),
    jsonb_build_object('key','most_read','title','Most read','enabled',true),
    jsonb_build_object('key','sponsored','title','From our partners','enabled',true)
  ))
where key = 'homepage'
  and value -> 'sections' -> 0 ->> 'title' = 'Featured'
  and value -> 'sections' -> 1 ->> 'key' = 'latest';
