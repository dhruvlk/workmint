-- =============================================================================
-- WORKMINT · 0011 · Editorial redesign defaults (Dec 2026)
-- Content defaults for the calm editorial design: hero copy, newsletter
-- headline and homepage section order. Every update only touches values that
-- still hold an earlier, untouched default — anything an admin has customised
-- is left exactly as it is. Safe to run more than once.
-- =============================================================================

-- Hero copy (from either earlier default headline)
update public.site_settings
set value = value
  || jsonb_build_object(
       'headline', 'Stories, Ideas & Perspectives Worth Exploring.',
       'subheading', 'Thoughtful essays, practical guides and considered analysis on technology, business, money and modern life — written to be read slowly and used well.',
       'secondary_cta_label', 'Browse topics',
       'secondary_cta_href', '/categories')
where key = 'hero'
  and value ->> 'headline' in ('Fresh thinking for people who do serious work.', 'Ideas that inspire. Stories that move you.');

-- Newsletter headline
update public.site_settings
set value = value || jsonb_build_object('headline', 'Good reads, delivered.')
where key = 'newsletter'
  and value ->> 'headline' = 'The Workmint Weekly';

-- Homepage section order (only if it is still one of the shipped orders)
update public.site_settings
set value = jsonb_build_object('sections', jsonb_build_array(
    jsonb_build_object('key','featured','title','Featured stories','enabled',true),
    jsonb_build_object('key','latest','title','Latest articles','enabled',true),
    jsonb_build_object('key','trending','title','Trending','enabled',true),
    jsonb_build_object('key','categories','title','Explore by topic','enabled',true),
    jsonb_build_object('key','editors_picks','title','Editor''s picks','enabled',true),
    jsonb_build_object('key','authors','title','Our writers','enabled',true),
    jsonb_build_object('key','newsletter','title','Newsletter','enabled',true),
    jsonb_build_object('key','most_read','title','Most read','enabled',true),
    jsonb_build_object('key','sponsored','title','From our partners','enabled',true),
    jsonb_build_object('key','highlights','title','In brief','enabled',false)
  ))
where key = 'homepage'
  and (
    -- 0010 order
    (value -> 'sections' -> 0 ->> 'title' = 'Featured stories'
     and value -> 'sections' -> 1 ->> 'key' = 'categories'
     and value -> 'sections' -> 1 ->> 'title' = 'Explore topics')
    or
    -- original order
    (value -> 'sections' -> 0 ->> 'title' = 'Featured'
     and value -> 'sections' -> 1 ->> 'key' = 'latest')
  );
