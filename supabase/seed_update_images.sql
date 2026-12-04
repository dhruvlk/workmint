-- Run this ONLY if you loaded supabase/seed.sql before the December 2026 redesigns.
-- It points the SAMPLE content at the current editorial photography (.webp),
-- refreshes its alt text, and sets category accents to the current palette.
-- Rows you created yourself (is_sample = false) are never touched. Safe to re-run.

update public.articles   set cover_image_url = replace(cover_image_url, '.svg', '.webp') where is_sample and cover_image_url like '/demo/%.svg';
update public.categories set image_url       = replace(image_url, '.svg', '.webp')       where is_sample and image_url like '/demo/%.svg';
update public.authors    set avatar_url      = replace(avatar_url, '.svg', '.webp')      where is_sample and avatar_url like '/demo/%.svg';

update public.articles a set cover_image_alt = v.alt
from (values
  ('/demo/cover-1.webp',  'An open laptop and a phone on a white desk in soft window light'),
  ('/demo/cover-2.webp',  'A printed report, a navy pencil and a cup of coffee on a navy desk'),
  ('/demo/cover-3.webp',  'Stacks of silver coins rising in height beside a folded financial page'),
  ('/demo/cover-4.webp',  'A fan of colour swatches in aqua, navy and white on a white table'),
  ('/demo/cover-5.webp',  'An aqua notebook, a pencil and a small white desk clock on a navy desk'),
  ('/demo/cover-6.webp',  'A stack of books in navy, aqua and white beside an open journal'),
  ('/demo/cover-7.webp',  'A bedside scene with a white alarm clock, a glass of water and a book'),
  ('/demo/cover-8.webp',  'A folded topographic map, a small notebook and a cup of coffee on a navy desk'),
  ('/demo/cover-9.webp',  'An abstract white sculpture of interlocking rings beside a glass sphere'),
  ('/demo/cover-10.webp', 'A white ceramic vase, a pale aqua bowl and a book on white linen')
) v(url, alt)
where a.is_sample and a.cover_image_url = v.url;

update public.categories c set accent_color = v.color
from (values ('technology','#00CFCB'),('business','#69DCD8'),('finance','#102D40'),('marketing','#00CFCB'),('lifestyle','#69DCD8'),
             ('education','#102D40'),('health-wellness','#00CFCB'),('travel','#69DCD8'),('productivity','#102D40'),('artificial-intelligence','#00CFCB')) v(slug, color)
where c.slug = v.slug and c.is_sample;
