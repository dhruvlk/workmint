-- =============================================================================
-- WORKMINT · 0009 · Production defaults: permissions matrix, ad inventory,
-- site settings, SEO settings, navigation and system pages.
-- (Sample articles live separately in supabase/seed.sql and are removable.)
-- =============================================================================

-- Permissions matrix -----------------------------------------------------------
with perms(permission) as (values
  ('dashboard.view'),('articles.create'),('articles.edit_own'),('articles.edit_any'),('articles.publish'),
  ('articles.delete'),('categories.manage'),('tags.manage'),('authors.manage'),('media.upload'),
  ('media.manage'),('comments.moderate'),('subscribers.manage'),('newsletter.manage'),('ads.manage'),
  ('advertisers.manage'),('sponsored.manage'),('seo.manage'),('settings.manage'),('navigation.manage'),
  ('pages.manage'),('users.manage'),('analytics.view'),('contact.manage'),('activity.view')
)
insert into public.role_permissions (role, permission)
select 'super_admin'::public.app_role, permission from perms
union all
select 'admin'::public.app_role, permission from perms
union all
select 'editor'::public.app_role, p from unnest(array[
  'dashboard.view','articles.create','articles.edit_own','articles.edit_any','articles.publish','articles.delete',
  'categories.manage','tags.manage','authors.manage','media.upload','media.manage','comments.moderate',
  'analytics.view','pages.manage']) p
union all
select 'author'::public.app_role, p from unnest(array[
  'dashboard.view','articles.create','articles.edit_own','media.upload']) p
union all
select 'marketing_manager'::public.app_role, p from unnest(array[
  'dashboard.view','ads.manage','advertisers.manage','sponsored.manage','seo.manage','subscribers.manage',
  'newsletter.manage','analytics.view','media.upload','contact.manage']) p
on conflict (role, permission) do nothing;

-- Ad inventory (all inactive until you switch them on) --------------------------
insert into public.ad_placements
  (key, name, description, page_scope, desktop_size, tablet_size, mobile_size, allowed_types, sort_order)
values
  ('home_hero_bottom','Homepage · below hero','Full-width leaderboard directly under the homepage hero.','home','970x250','728x90','320x100','{image,html,promo_banner,adsense}',10),
  ('home_between_sections','Homepage · between sections','Inline unit between the Latest and Trending sections.','home','728x90','728x90','300x250','{image,html,native,sponsored_card,adsense}',20),
  ('home_sidebar','Homepage · sidebar','Sticky rail unit beside Latest stories (desktop only).','home','300x600','300x250','300x250','{image,html,native,adsense}',30),
  ('category_top','Category · top','Leaderboard below the category header.','category','970x90','728x90','320x100','{image,html,promo_banner,adsense}',40),
  ('category_in_feed','Category · in-feed','Native unit placed after the sixth article card.','category','728x250','728x250','300x250','{image,native,sponsored_card,adsense}',50),
  ('article_top','Article · top','Unit above the article headline.','article','728x90','728x90','320x100','{image,html,adsense}',60),
  ('article_after_intro','Article · after introduction','In-content unit after the second paragraph.','article','728x250','600x250','300x250','{image,html,native,adsense}',70),
  ('article_middle','Article · middle','In-content unit at the midpoint of the article body.','article','728x250','600x250','300x250','{image,html,native,adsense}',80),
  ('article_conclusion','Article · near conclusion','In-content unit before the final two blocks.','article','728x250','600x250','300x250','{image,html,native,adsense}',90),
  ('article_sidebar','Article · sidebar','Sticky rail beside the article (desktop only).','article','300x600','300x250','300x250','{image,html,native,adsense}',100),
  ('article_footer','Article · footer','Unit after the article body, before related stories.','article','728x90','728x90','320x100','{image,html,native,sponsored_card,adsense}',110),
  ('newsletter_sponsor','Newsletter sponsorship','Sponsor block shown in newsletter sign-up modules and emails.','newsletter','600x200','600x200','320x120','{image,native,promo_banner}',120),
  ('custom_promo_banner','Custom promotional banner','Site-wide slim banner at the very top of every page.','any','1200x60','1024x60','360x60','{promo_banner,image}',130)
on conflict (key) do nothing;

-- Site settings --------------------------------------------------------------------
insert into public.site_settings (key, value, is_public) values
('general', jsonb_build_object(
  'site_name','Workmint',
  'tagline','Ideas that work. Writing that lasts.',
  'description','Workmint is an independent publication of considered, well-researched writing on technology, business, money, health and the craft of doing good work.',
  'contact_email','hello@workmint.example',
  'advertising_email','partners@workmint.example',
  'phone','',
  'address',''
), true),
('hero', jsonb_build_object(
  'eyebrow','An independent publication',
  'headline','Fresh thinking for people who do serious work.',
  'subheading','Long-form essays, practical guides and sharp analysis across technology, business, money and modern life — written to be read slowly and used immediately.',
  'primary_cta_label','Start reading',
  'primary_cta_href','/explore',
  'secondary_cta_label','Browse categories',
  'secondary_cta_href','/categories',
  'show_3d', true
), true),
('homepage', jsonb_build_object(
  'sections', jsonb_build_array(
    jsonb_build_object('key','featured','title','Featured','enabled',true),
    jsonb_build_object('key','latest','title','Latest stories','enabled',true),
    jsonb_build_object('key','trending','title','Trending now','enabled',true),
    jsonb_build_object('key','editors_picks','title','Editor''s picks','enabled',true),
    jsonb_build_object('key','categories','title','Explore by topic','enabled',true),
    jsonb_build_object('key','highlights','title','Editorial highlights','enabled',true),
    jsonb_build_object('key','most_read','title','Most read','enabled',true),
    jsonb_build_object('key','sponsored','title','From our partners','enabled',true),
    jsonb_build_object('key','authors','title','Featured writers','enabled',true),
    jsonb_build_object('key','newsletter','title','Newsletter','enabled',true)
  )
), true),
('social', jsonb_build_object('x','','linkedin','','instagram','','facebook','','youtube','','threads',''), true),
('footer', jsonb_build_object(
  'about','Workmint publishes thoughtful, practical writing for curious professionals. Independent, reader-first and ad-light by design.',
  'copyright','Workmint Media'
), true),
('comments', jsonb_build_object(
  'enabled', true,
  'moderation','manual',
  'blocked_words', jsonb_build_array('viagra','casino bonus','crypto giveaway'),
  'max_links', 2
), true),
('newsletter', jsonb_build_object(
  'enabled', true,
  'double_opt_in', true,
  'from_name','Workmint',
  'from_email','newsletter@workmint.example',
  'reply_to','hello@workmint.example',
  'welcome_enabled', true,
  'headline','The Workmint Weekly',
  'description','One thoughtful email every week: our best new writing, a few ideas worth stealing, and nothing you will want to unsubscribe from.',
  'consent_text','I agree to receive the Workmint newsletter. I can unsubscribe at any time.'
), true),
('sponsored', jsonb_build_object(
  'default_disclosure','This article is sponsored content produced in partnership with {sponsor}. Workmint retains full editorial control over what we publish.',
  'label','Sponsored',
  'default_position','top'
), true),
('integrations', jsonb_build_object(
  'ga4_measurement_id','',
  'gtm_container_id','',
  'google_ads_id','',
  'google_ads_conversion_label','',
  'meta_pixel_id','',
  'clarity_project_id','',
  'adsense_client_id','',
  'consent_required', true
), true)
on conflict (key) do nothing;

insert into public.seo_settings (id, site_title, title_template, site_description, default_keywords, organization_name, home_seo_title, home_meta_description)
values (1, 'Workmint', '%s · Workmint',
  'Workmint publishes considered, practical writing on technology, business, finance, productivity and modern life.',
  array['workmint','articles','technology','business','productivity','finance','AI'],
  'Workmint',
  'Workmint — Fresh thinking for people who do serious work',
  'Long-form essays, practical guides and sharp analysis on technology, business, money, health and the craft of doing good work.')
on conflict (id) do nothing;

-- Navigation ---------------------------------------------------------------------
insert into public.navigation_items (location, label, href, sort_order) values
  ('header','Home','/',0),
  ('header','Explore','/explore',10),
  ('header','Categories','/categories',20),
  ('header','Latest','/latest',30),
  ('header','Trending','/trending',40),
  ('header','About','/about',50),
  ('footer_explore','Latest','/latest',0),
  ('footer_explore','Trending','/trending',10),
  ('footer_explore','Categories','/categories',20),
  ('footer_explore','Authors','/authors',30),
  ('footer_explore','Saved articles','/saved',40),
  ('footer_company','About','/about',0),
  ('footer_company','Contact','/contact',10),
  ('footer_company','Advertise with us','/advertise',20),
  ('footer_company','Write for us','/write-for-us',30),
  ('footer_company','Editorial policy','/editorial-policy',40),
  ('footer_legal','Privacy policy','/privacy-policy',0),
  ('footer_legal','Terms & conditions','/terms',10),
  ('footer_legal','Cookie policy','/cookie-policy',20),
  ('footer_legal','Disclaimer','/disclaimer',30),
  ('footer_legal','Sitemap','/sitemap',40)
on conflict do nothing;

-- System pages -------------------------------------------------------------------
insert into public.pages (slug, title, summary, is_system, content_html) values
('about','About Workmint','An independent publication for people who take their work — and their reading — seriously.', true, $html$
<h2>Why we exist</h2>
<p>Most of what is published online is written to be skimmed. Workmint is written to be read. We publish long-form essays, careful explainers and practical guides on technology, business, money, health and the craft of doing good work — the subjects that shape our professional lives but rarely get the patient treatment they deserve.</p>
<h2>What we believe</h2>
<ul>
<li><strong>Depth over volume.</strong> We would rather publish one piece you remember than ten you forget.</li>
<li><strong>Useful beats clever.</strong> Every article should leave you able to think or act a little better.</li>
<li><strong>Independence is non-negotiable.</strong> Sponsors never shape our editorial judgement, and paid content is always clearly labelled.</li>
<li><strong>Reading should feel good.</strong> Calm typography, honest layouts and no dark patterns.</li>
</ul>
<h2>Who writes for us</h2>
<p>Our contributors are practitioners first: engineers, operators, founders, clinicians, researchers and editors who write from experience. Every piece is edited, fact-checked and reviewed before it is published.</p>
<h2>Get in touch</h2>
<p>Have an idea, a correction or a story we should know about? <a href="/contact">Write to us</a>. Interested in partnering with Workmint? Visit <a href="/advertise">Advertise with us</a>.</p>
$html$),
('contact','Contact us','Questions, corrections, partnerships or just a good idea — we read everything.', true, $html$
<p>We read every message and aim to reply within two working days. For corrections, please include the article link and the passage in question.</p>
$html$),
('privacy-policy','Privacy policy','How Workmint collects, uses and protects your information.', true, $html$
<p><em>Last updated: please review and adapt this policy with legal counsel before launch.</em></p>
<h2>Information we collect</h2>
<p><strong>Information you give us.</strong> When you subscribe to our newsletter, comment, contact us or submit an advertising inquiry, we collect the details you provide, such as your name, email address and message.</p>
<p><strong>Information collected automatically.</strong> We measure readership with first-party, cookieless analytics. We compute a daily-rotating, salted hash of your IP address and browser user agent to count unique visits; the raw IP address is never stored and the hash cannot be used to identify you across days.</p>
<p><strong>Optional third-party tools.</strong> If enabled by us, tools such as Google Analytics, Google Tag Manager, Microsoft Clarity, Meta Pixel or Google AdSense load only after you grant consent in our cookie banner.</p>
<h2>How we use information</h2>
<ul><li>To deliver the newsletter you requested and honour unsubscribes immediately.</li><li>To moderate and display comments.</li><li>To respond to messages and partnership inquiries.</li><li>To understand which articles are useful so we can publish better work.</li><li>To prevent spam, fraud and abuse.</li></ul>
<h2>Your rights</h2>
<p>Depending on where you live, you may have the right to access, correct, export or delete your personal data, and to withdraw consent at any time. Every newsletter includes a one-click unsubscribe link. To make any other request, <a href="/contact">contact us</a>.</p>
<h2>Retention</h2>
<p>Raw visitor hashes are deleted within three days; only aggregated daily totals are kept. Subscriber records are retained until you unsubscribe and ask us to delete them.</p>
<h2>Contact</h2>
<p>Questions about this policy can be sent through our <a href="/contact">contact page</a>.</p>
$html$),
('terms','Terms & conditions','The rules for using Workmint.', true, $html$
<p><em>Template terms — have them reviewed by qualified counsel before launch.</em></p>
<h2>Using Workmint</h2>
<p>By accessing Workmint you agree to these terms. You may read, share and link to our articles for personal, non-commercial purposes. Republishing full articles requires written permission.</p>
<h2>Intellectual property</h2>
<p>All content, design and branding on Workmint are owned by Workmint or its contributors and are protected by copyright and trademark law.</p>
<h2>Comments and submissions</h2>
<p>You are responsible for what you post. We may moderate, edit or remove any comment, and we will remove content that is unlawful, abusive, spam or off-topic. By submitting a comment you grant us a licence to display it alongside the relevant article.</p>
<h2>Advertising and sponsored content</h2>
<p>Advertisements and sponsored articles are clearly labelled. We are not responsible for the products, services or claims of advertisers.</p>
<h2>No professional advice</h2>
<p>Content is provided for general information only. See our <a href="/disclaimer">disclaimer</a>.</p>
<h2>Changes</h2>
<p>We may update these terms from time to time. Continued use of the site after changes take effect constitutes acceptance.</p>
$html$),
('disclaimer','Disclaimer','Important context for how to use what you read on Workmint.', true, $html$
<p>The information published on Workmint is for general informational and educational purposes only. It is not financial, investment, legal, medical, tax or other professional advice, and should not be relied upon as such.</p>
<p>Always seek the advice of a qualified professional regarding your specific circumstances. Never disregard professional advice or delay seeking it because of something you have read here.</p>
<h2>Affiliate and sponsored links</h2>
<p>Some articles contain affiliate or sponsored links. When they do, the article carries a clear disclosure and links are marked accordingly. Our recommendations are never for sale.</p>
<h2>Accuracy</h2>
<p>We work hard to ensure our content is accurate at the time of publication, but facts change. If you spot an error, please <a href="/contact">tell us</a> and we will correct it transparently.</p>
$html$),
('advertise','Advertise with Workmint','Reach a thoughtful, professional audience with partnerships designed around trust.', true, $html$
<h2>Why partner with us</h2>
<p>Workmint readers are decision-makers, builders and lifelong learners who choose to spend real time with long-form writing. We keep advertising deliberate and limited so that every placement is noticed — and respected.</p>
<h2>Partnership formats</h2>
<ul>
<li><strong>Display placements</strong> — tasteful, fixed-position units on the homepage, category and article pages.</li>
<li><strong>Native placements</strong> — sponsored cards that match our editorial design and are clearly labelled.</li>
<li><strong>Sponsored articles</strong> — collaborations produced with our editorial team, always disclosed.</li>
<li><strong>Newsletter sponsorship</strong> — a single sponsor slot in The Workmint Weekly.</li>
</ul>
<h2>Our standards</h2>
<p>We accept partners whose products we would be comfortable recommending to our readers. Every paid placement is labelled, every sponsored link uses the appropriate <code>rel</code> attributes, and sponsors never review or approve independent editorial content.</p>
$html$),
('write-for-us','Write for Workmint','We are always looking for practitioners with something worth saying.', true, $html$
<h2>What we publish</h2>
<p>Original, deeply-researched essays and practical guides (typically 1,500–3,500 words) on technology, business, finance, marketing, productivity, education, health, travel and artificial intelligence.</p>
<h2>What makes a strong pitch</h2>
<ul><li>A specific, useful argument — not a general overview.</li><li>First-hand experience or original research.</li><li>A clear reader: who is this for, and what will they be able to do afterwards?</li></ul>
<h2>What we do not accept</h2>
<p>Previously published work, AI-generated drafts submitted as original writing, promotional content disguised as editorial, or paid link placements.</p>
<h2>How to pitch</h2>
<p>Send a short pitch (under 300 words) with a working headline, a three-sentence summary and two links to your published writing using the form below. We reply to every pitch within two weeks.</p>
$html$),
('editorial-policy','Editorial policy','The standards behind everything we publish.', true, $html$
<h2>Independence</h2>
<p>Editorial decisions are made solely by our editors. Advertisers and sponsors have no influence over independent coverage and never see stories before publication.</p>
<h2>Accuracy and corrections</h2>
<p>Every article is edited and fact-checked. When we make a mistake, we correct it promptly and note the correction at the end of the article.</p>
<h2>Sponsored and affiliate content</h2>
<p>Paid content is always labelled with a prominent disclosure stating who paid for it. Sponsored and affiliate links carry <code>rel="sponsored"</code> and, where appropriate, <code>nofollow</code>.</p>
<h2>Use of AI</h2>
<p>We may use software tools for research assistance, transcription and proofreading. Every published article is written, reviewed and approved by a human editor who takes responsibility for it.</p>
<h2>Sources</h2>
<p>We link to primary sources wherever possible and clearly distinguish reporting from opinion.</p>
$html$),
('cookie-policy','Cookie policy','What we store in your browser and why.', true, $html$
<h2>Strictly necessary</h2>
<p>We use a small number of first-party cookies and local storage entries to keep you signed in (staff only), remember your theme and reading preferences, store your saved articles and remember your consent choices. These are required for the site to work and do not track you.</p>
<h2>Analytics (optional)</h2>
<p>If enabled, Google Analytics 4, Google Tag Manager and Microsoft Clarity help us understand how the site is used. They load only after you allow analytics in the consent banner.</p>
<h2>Advertising (optional)</h2>
<p>If enabled, Google AdSense, Google Ads conversion tracking and Meta Pixel may set cookies to measure and personalise advertising. They load only after you allow marketing cookies.</p>
<h2>Changing your mind</h2>
<p>You can change your choices at any time using the “Cookie settings” link in the footer.</p>
$html$)
on conflict (slug) do nothing;
