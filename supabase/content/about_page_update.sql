-- Workmint: sync the live About page (/about) with "public/About Us.docx".
-- Updates ONE row (pages.slug = 'about'): summary, body, SEO description.
-- Non-destructive: no deletes, no other pages touched. The title "About Workmint" is kept.
-- NOTE: this replaces any edits made to the About page in Admin → Pages since launch.
begin;
update public.pages set
  summary = $s$Why we publish, what we cover and how we work.$s$,
  meta_description = $m$Workmint publishes clear, practical articles on technology, business, finance, health, travel and more. Learn Smart. Work Better.$m$,
  content_html = $h$
<p>WORKMINT is an online publication and publishing platform for clear, practical writing. We publish articles on technology, artificial intelligence, business, marketing, finance, productivity, education, health and wellness, lifestyle, travel, food and nutrition, and e-commerce, all written to be read properly rather than skimmed and forgotten.</p>
<p>Our tagline is also our promise: Learn Smart. Work Better. Every article should leave you knowing something useful, or able to do something a little better than you could before.</p>
<p>Whether you are a student, a professional, a business owner or simply curious, WORKMINT is here to keep you informed and help you put what you learn to good use.</p>
<h2>Why WORKMINT Exists</h2>
<p>A lot of what is published online is built for clicks rather than for readers: thin articles, cluttered pages and headlines that promise more than the content delivers. Good information is out there, but finding it, and knowing whether to trust it, takes more effort than it should.</p>
<p>WORKMINT exists to make that easier. The idea behind it began with technology: we believe technology should be easy to understand, accessible to everyone and useful in everyday life. The same thinking applies just as well to money, careers, health, travel and the other subjects that shape how people work and live, so that is where we write.</p>
<h2>Our Mission</h2>
<p>Our mission is simple: to make useful knowledge accessible, understandable and valuable for everyone.</p>
<p>We aim to publish informative, engaging and genuinely useful content that helps readers learn something new, make better decisions and keep up with a world that changes quickly.</p>
<h2>Our Vision</h2>
<p>We want WORKMINT to be a trusted source of information that people return to because it is reliable: a place where an article on budgeting, cybersecurity or a healthier routine is held to the same standard of clarity and care.</p>
<p>We are committed to continuously improving our content, and the platform it is published on, so that it remains something readers can rely on.</p>
<h2>What We Cover</h2>
<p>WORKMINT is organised into twelve categories, so readers can go straight to the subjects that matter to them:</p>
<ul>
<li><strong>Technology and Artificial Intelligence</strong>: practical guides to the tools, trends and security habits that affect everyday work.</li>
<li><strong>Business and E-commerce</strong>: starting, running and growing a business, from the first idea to a working online store.</li>
<li><strong>Marketing</strong>: digital marketing, branding, search and content that builds long-term trust.</li>
<li><strong>Finance</strong>: budgeting, saving and the basics of investing, explained in plain language.</li>
<li><strong>Productivity and Education</strong>: time management, better workflows, career skills and continuous learning.</li>
<li><strong>Health &amp; Wellness, Food &amp; Nutrition and Lifestyle</strong>: everyday habits, sleep, balanced eating and a more intentional way of living.</li>
<li><strong>Travel</strong>: planning trips with less stress, travelling on a budget and finding experiences worth the effort.</li>
</ul>
<p>Within each category, articles are tagged by topic, so it is easy to follow an idea from one subject to the next.</p>
<h2>How WORKMINT Supports Writers and Publishers</h2>
<p>WORKMINT is also the platform our articles are published on. It is built around the everyday work of writing, editing and publishing:</p>
<ul>
<li><strong>A focused article editor</strong>: for drafting and structuring articles with headings, images, captions, callouts and tables.</li>
<li><strong>A clear publishing workflow</strong>: so articles can be saved as drafts, scheduled for later or published, with role-based access for the editorial team.</li>
<li><strong>Search and sharing settings for every article</strong>: including a search title, meta description, focus keyword, social sharing image and structured data.</li>
<li><strong>Authors, categories and tags</strong>: that keep a growing library organised and easy to navigate.</li>
<li><strong>Clear labelling of sponsored content</strong>: so readers always know when a brand is involved.</li>
</ul>
<p>Writers who would like to contribute can send us a pitch through our <a href="/write-for-us">Write for Us</a> page.</p>
<h2>Our Approach to Quality, Readability and SEO</h2>
<p>We believe quality matters more than quantity. Our aim is to create original, useful and informative content backed by appropriate research and reliable sources, and to keep improving articles after they are published.</p>
<p>Readability is part of quality. We write in plain language, break articles up with clear headings and use examples to make ideas concrete. Longer articles include a table of contents and an estimated reading time, so you know what to expect before you start.</p>
<p>We treat SEO as a way to help readers find the right answer, not as a reason to write for algorithms. Every article has a descriptive title, an accurate summary and a clean structure that search engines can understand, and we do not use misleading headlines to win a click.</p>
<p>Articles about health, money and careers offer general information. They are not a substitute for advice from a qualified professional who knows your situation.</p>
<h2>How Readers Find Useful Articles</h2>
<ul>
<li><strong><a href="/categories">Categories and tags</a></strong>: to explore a subject in depth.</li>
<li><strong><a href="/search">Search</a></strong>: to look up a topic across the whole library.</li>
<li><strong><a href="/latest">Latest</a>, <a href="/trending">Trending</a> and <a href="/explore">Explore</a></strong>: to see what is new, what other readers are reading and a wider view of everything we publish.</li>
<li><strong><a href="/authors">Author pages</a></strong>: to follow the writers whose work you enjoy.</li>
<li><strong>Related articles</strong>: at the end of every piece, so one good read leads to the next.</li>
<li><strong><a href="/saved">Saved articles</a>, the <a href="/newsletter">newsletter</a> and our <a href="/feed.xml">RSS feed</a></strong>: to keep up with new writing in the way that suits you.</li>
</ul>
<h2>A Clean, Accessible Reading Experience</h2>
<p>We design WORKMINT for reading. Pages use calm, readable typography, generous spacing and layouts that adapt to phones, tablets and desktops. You can switch between light, dark and sepia themes and adjust the reading settings to suit you.</p>
<p>Advertising is limited to a small number of clearly marked spaces and is never disguised as editorial content. We also care about accessibility, including good contrast, descriptive image text and pages that work with a keyboard and screen reader. This is ongoing work, and we welcome feedback on anything that gets in your way.</p>
<h2>Where We Are Going</h2>
<p>Our direction is steady rather than flashy: more useful articles across the subjects we cover, more depth within each one, and continued improvements to both the reading and the publishing experience. We would rather grow carefully and keep our readers' trust than grow quickly and lose it.</p>
<h2>Join the WORKMINT Community</h2>
<p>Knowledge never stops evolving, and neither does the opportunity to learn.</p>
<p>Explore our latest articles, <a href="/newsletter">subscribe to the newsletter</a>, and get in touch through our <a href="/contact">Contact page</a> with ideas, questions or corrections.</p>
<p>Thank you for reading WORKMINT.</p>
<p><strong>WORKMINT – Learn Smart. Work Better.</strong></p>
<p><strong>Explore Technology. Discover Innovation. Grow Smarter.</strong></p>
$h$
where slug = 'about';
-- expect: UPDATE 1
select slug, title, status, char_length(content_html) as body_chars, updated_at from public.pages where slug = 'about';
commit;
