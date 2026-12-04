-- =============================================================================
-- WORKMINT · SAMPLE CONTENT (optional)
-- Every row here is flagged is_sample = true.  Remove it all at any time from
-- Admin → System → "Remove sample content", or run:
--     select public.remove_sample_content();
-- No traffic, subscribers, advertisers or campaign analytics are fabricated.
-- =============================================================================

insert into public.authors (name, slug, designation, bio, avatar_url, social_links, is_featured, is_sample) values
('Maya Okafor','maya-okafor','Senior Technology Editor (sample author)',
 'Maya writes about software craft, infrastructure and the human side of engineering teams. Sample profile — replace with your own writers.',
 '/demo/avatar-1.webp', '{"x":"","linkedin":""}', true, true),
('Daniel Reyes','daniel-reyes','Business & Finance Writer (sample author)',
 'Daniel covers small-business strategy, pricing and personal finance with a bias toward the practical. Sample profile.',
 '/demo/avatar-2.webp', '{}', true, true),
('Priya Raman','priya-raman','Health & Lifestyle Editor (sample author)',
 'Priya translates research on sleep, focus and wellbeing into habits that survive real life. Sample profile.',
 '/demo/avatar-3.webp', '{}', true, true),
('Tomas Lindqvist','tomas-lindqvist','Contributing Writer, AI & Productivity (sample author)',
 'Tomas explores how knowledge workers can use new tools without losing the plot. Sample profile.',
 '/demo/avatar-4.webp', '{}', true, true)
on conflict (slug) do nothing;

insert into public.categories (name, slug, description, image_url, accent_color, sort_order, is_sample) values
('Technology','technology','Software, infrastructure and the craft of building things that last.','/demo/technology.webp','#00CFCB',10,true),
('Business','business','Strategy, operations and the decisions that shape durable companies.','/demo/business.webp','#69DCD8',20,true),
('Finance','finance','Clear-eyed thinking about money, saving and long-term security.','/demo/finance.webp','#102D40',30,true),
('Marketing','marketing','Positioning, storytelling and growth without the gimmicks.','/demo/marketing.webp','#00CFCB',40,true),
('Lifestyle','lifestyle','Living deliberately: home, habits, taste and time.','/demo/lifestyle.webp','#69DCD8',50,true),
('Education','education','Learning how to learn, and teaching what matters.','/demo/education.webp','#102D40',60,true),
('Health & Wellness','health-wellness','Evidence-informed guidance on sleep, movement, focus and recovery.','/demo/health.webp','#00CFCB',70,true),
('Travel','travel','Slower, richer ways to see the world — even on a busy schedule.','/demo/travel.webp','#69DCD8',80,true),
('Productivity','productivity','Systems and rituals for doing deep, meaningful work.','/demo/productivity.webp','#102D40',90,true),
('Artificial Intelligence','artificial-intelligence','How AI is changing work, and how to use it well.','/demo/ai.webp','#00CFCB',100,true)
on conflict (slug) do nothing;

insert into public.tags (name, slug, is_sample) values
('Software Design','software-design',true),('Engineering Culture','engineering-culture',true),
('Pricing','pricing',true),('Small Business','small-business',true),('Personal Finance','personal-finance',true),
('Saving','saving',true),('Brand Strategy','brand-strategy',true),('Deep Work','deep-work',true),
('Habits','habits',true),('Research Skills','research-skills',true),('Sleep','sleep',true),
('Slow Travel','slow-travel',true),('AI Tools','ai-tools',true),('Minimalism','minimalism',true),('Guides','guides',true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Articles
-- ---------------------------------------------------------------------------
insert into public.articles
  (title, subtitle, slug, excerpt, cover_image_url, cover_image_alt, author_id, category_id, status, published_at,
   is_featured, is_editors_pick, is_trending, focus_keyword, meta_description, is_sample, content_html)
select v.title, v.subtitle, v.slug, v.excerpt, v.cover, v.alt,
       (select id from public.authors where slug = v.author),
       (select id from public.categories where slug = v.category),
       'published', now() - (v.days_ago || ' days')::interval,
       v.featured, v.pick, v.trending, v.keyword, v.excerpt, true, v.html
from (values
-- 1 ---------------------------------------------------------------------------
('The Quiet Architecture of Software That Lasts',
 'Durable systems are rarely clever. They are legible, boring in the right places and kind to the next person.',
 'quiet-architecture-of-software-that-lasts',
 'Why the most durable software systems favour legibility over cleverness — and the five habits teams use to keep them that way.',
 '/demo/cover-1.webp','An open laptop and a phone on a white desk in soft window light','maya-okafor','technology',2,true,false,true,'durable software architecture',
$h$<p>Every engineer has met a system that seemed impossible to kill. It was not elegant. It was not fashionable. But years after its authors moved on, it was still quietly doing its job. Meanwhile, newer and cleverer systems came and went around it.</p>
<p>Software that lasts tends to share a handful of unglamorous traits. None of them require genius. All of them require discipline.</p>
<h2>1. Legibility beats cleverness</h2>
<p>The single best predictor of a system's lifespan is how quickly a new engineer can form an accurate mental model of it. Clever abstractions compress code, but they also compress understanding — and understanding is the scarce resource on any team.</p>
<blockquote><p>Write code for the reader who joins in three years, is tired, and has an incident open in another tab.</p></blockquote>
<h2>2. Boring at the core, interesting at the edges</h2>
<p>Durable systems keep their foundations conventional: a well-understood database, plain HTTP, explicit data flow. Experimentation happens at the edges, where it can be replaced without surgery on the heart of the system.</p>
<h2>3. Names that tell the truth</h2>
<p>A function called <code>processData</code> tells you nothing. A function called <code>reconcileInvoicesWithLedger</code> tells you what it does, what it touches and roughly how worried you should be before changing it.</p>
<h2>4. Deletion is a feature</h2>
<p>Teams that keep systems healthy treat removing code as seriously as adding it. Feature flags get retired, dead endpoints get deleted, and every dependency has to justify its presence.</p>
<ul><li>Schedule a quarterly "subtraction sprint".</li><li>Track the number of feature flags older than ninety days.</li><li>Make it socially rewarding to delete code in review.</li></ul>
<h2>5. Documentation that lives next to the code</h2>
<p>Architecture decision records, short READMEs in each module and comments that explain <em>why</em> rather than <em>what</em> outlive any wiki. If documentation is more than one click away from the code, it will drift.</p>
<h2>The long game</h2>
<p>None of these habits produce a dramatic demo. Their payoff is the absence of drama: fewer late-night incidents, faster onboarding and a codebase people are not afraid to change. That quiet is the sound of software that lasts.</p>$h$),
-- 2 ---------------------------------------------------------------------------
('What Small Businesses Get Wrong About Pricing',
 'Most owners set prices once, out of fear, and never look again. Here is a calmer way to think about it.',
 'what-small-businesses-get-wrong-about-pricing',
 'Pricing is the most powerful lever in a small business and the least examined. A practical framework for pricing on value, not fear.',
 '/demo/cover-2.webp','A printed report, a navy pencil and a cup of coffee on a navy desk','daniel-reyes','business',4,false,true,false,'small business pricing',
$h$<p>Ask a small-business owner how they arrived at their prices and you will often hear some version of: "I looked at what competitors charged and went a bit lower." It feels safe. It is usually the most expensive decision they ever make.</p>
<h2>The cost-plus trap</h2>
<p>Cost-plus pricing — add up your costs, add a margin — is easy to calculate and easy to defend. But your customer does not care about your costs. They care about the outcome you deliver. When you price from cost, you cap your upside at exactly the point where you create the most value.</p>
<h2>Start with the outcome</h2>
<p>A better starting question is: <strong>what is this worth to the person paying for it?</strong> A bookkeeper who saves a café owner five hours a week and prevents a tax penalty is not selling hours of data entry. They are selling time and peace of mind.</p>
<h3>Three questions to ask customers</h3>
<ol><li>What were you doing before you found us?</li><li>What would happen if we disappeared tomorrow?</li><li>What almost stopped you from buying?</li></ol>
<p>The answers reveal both the value you create and the objections your pricing page needs to address.</p>
<h2>Offer a range, not a number</h2>
<p>Good, better, best packaging lets customers self-select. Most will choose the middle option, and the top tier gives your most enthusiastic customers a way to pay you more for more.</p>
<h2>Raise prices like an adult</h2>
<p>Price increases go best when they are predictable, explained and paired with real improvements. Give existing customers notice, honour commitments, and be clear about what they get.</p>
<blockquote><p>If nobody ever pushes back on your price, it is almost certainly too low.</p></blockquote>
<p>Pricing is not a one-time decision. Review it at least twice a year, test changes on new customers first, and let evidence — not anxiety — guide the next step.</p>$h$),
-- 3 ---------------------------------------------------------------------------
('A Calm Guide to Building an Emergency Fund',
 'A financial cushion is less about willpower and more about design. Start small, automate, and protect it.',
 'calm-guide-to-building-an-emergency-fund',
 'A step-by-step, no-drama approach to building an emergency fund — how much to aim for, where to keep it and how to stay consistent.',
 '/demo/cover-3.webp','Stacks of silver coins rising in height beside a folded financial page','daniel-reyes','finance',6,false,false,true,'emergency fund',
$h$<p><em>This article is general information, not personal financial advice. Consider your own circumstances or speak with a qualified adviser.</em></p>
<p>An emergency fund is the least exciting part of personal finance and possibly the most important. It turns a broken laptop, a medical bill or a gap between jobs from a crisis into an inconvenience.</p>
<h2>Step 1: Pick a first milestone, not a final number</h2>
<p>Common guidance suggests saving three to six months of essential expenses. That target can feel impossibly far away. Instead, start with a first milestone — enough to cover one unexpected bill — and celebrate reaching it.</p>
<h2>Step 2: Calculate essential expenses honestly</h2>
<ul><li>Housing and utilities</li><li>Groceries and basic transport</li><li>Insurance and minimum debt payments</li><li>Essential medical costs</li></ul>
<p>Leave out the things you would cut immediately in a real emergency. The number you get is your monthly baseline.</p>
<h2>Step 3: Automate the habit</h2>
<p>Schedule a transfer for the day after you are paid. Even a small, automatic amount beats a larger amount you have to remember. Increase it whenever your income rises.</p>
<h2>Step 4: Keep it separate and accessible</h2>
<p>Your emergency fund should be easy to reach in a day or two, but not so easy that it blends into everyday spending. A separate, clearly named account works well for many people.</p>
<h2>Step 5: Define what counts as an emergency</h2>
<p>Write down, in advance, what the fund is for. A useful test: is it <strong>unexpected</strong>, <strong>necessary</strong> and <strong>urgent</strong>? If it fails any of the three, it probably belongs in a different savings goal.</p>
<blockquote><p>The best emergency fund is the one you rebuild quietly after you use it.</p></blockquote>
<p>Progress here is slow by design. That is the point: a steady, boring habit that gives you room to make good decisions when life is anything but.</p>$h$),
-- 4 ---------------------------------------------------------------------------
('Positioning Before Promotion: A Marketing Primer',
 'If customers cannot explain what you are in one sentence, no ad budget will save you.',
 'positioning-before-promotion',
 'Before you spend on promotion, get positioning right. A clear primer on audience, alternatives and the one sentence your brand must own.',
 '/demo/cover-4.webp','A fan of colour swatches in aqua, navy and white on a white table','tomas-lindqvist','marketing',9,false,false,false,'brand positioning',
$h$<p>Many marketing problems are positioning problems wearing a disguise. Low conversion rates, confused sales calls and expensive ads that do not land often share a root cause: the market does not understand what you are, who you are for, or why you are different.</p>
<h2>Positioning is a decision, not a slogan</h2>
<p>Positioning is the deliberate choice of how you want a specific group of people to think about your product relative to their alternatives. A tagline might express it, but the decision comes first.</p>
<h2>The four questions</h2>
<ol><li><strong>Who is it for?</strong> Be uncomfortably specific.</li><li><strong>What would they use instead?</strong> Including doing nothing.</li><li><strong>What can you do that the alternatives cannot?</strong></li><li><strong>Why does that matter to them?</strong></li></ol>
<h2>Write the one sentence</h2>
<p>Combine the answers into a single sentence your team can repeat. For example: "For independent clinics that outgrew spreadsheets, we provide scheduling that takes ten minutes to learn — unlike enterprise systems that take months."</p>
<h2>Then, and only then, promote</h2>
<p>With positioning settled, every channel gets easier. Your homepage headline writes itself. Your ads target the right people. Sales conversations start further along.</p>
<blockquote><p>Promotion amplifies whatever is already there — including confusion.</p></blockquote>$h$),
-- 5 ---------------------------------------------------------------------------
('Designing a Workday That Doesn''t Drain You',
 'Energy, not time, is the real constraint. Build your day around it.',
 'designing-a-workday-that-doesnt-drain-you',
 'A practical approach to structuring your workday around energy instead of the clock, with rituals for focus, recovery and a clean finish.',
 '/demo/cover-5.webp','An aqua notebook, a pencil and a small white desk clock on a navy desk','tomas-lindqvist','productivity',1,true,false,true,'productive workday',
$h$<p>Most productivity advice treats time as the scarce resource. But almost everyone has had a day with plenty of hours and nothing left to give. Energy is the constraint we rarely plan for.</p>
<h2>Map your energy, not your calendar</h2>
<p>For one week, note three times a day how alert you feel on a scale of one to five. Patterns appear quickly. Most people have a reliable window of sharp focus, a mid-day dip and a second, smaller peak.</p>
<h2>Protect the peak</h2>
<p>Put your hardest, most valuable work in your highest-energy window and defend it like a meeting with your most important client. Notifications off, door closed, one task.</p>
<h2>Batch the shallow work</h2>
<p>Email, approvals and quick replies belong in the dip. They are necessary, but they do not need your best mind.</p>
<h3>A sample structure</h3>
<ul><li><strong>Morning peak:</strong> 90–120 minutes of deep work.</li><li><strong>Late morning:</strong> meetings and collaboration.</li><li><strong>Early afternoon:</strong> admin, email, planning.</li><li><strong>Late afternoon:</strong> lighter creative work or learning.</li></ul>
<h2>Recover on purpose</h2>
<p>Short breaks with movement, daylight or a genuine change of scene restore attention far better than scrolling. Treat them as part of the work, not a reward for finishing it.</p>
<h2>Shut down cleanly</h2>
<p>End each day by writing down what is unfinished and the first step for tomorrow. Closing the loop on paper makes it far easier to switch off in your head.</p>$h$),
-- 6 ---------------------------------------------------------------------------
('How to Read a Research Paper Without Drowning',
 'A three-pass method for getting the signal out of academic writing.',
 'how-to-read-a-research-paper',
 'A three-pass reading method that helps busy professionals extract what matters from research papers in a fraction of the time.',
 '/demo/cover-6.webp','A stack of books in navy, aqua and white beside an open journal','maya-okafor','education',12,false,true,false,'how to read a research paper',
$h$<p>Research papers are written for other researchers, not for busy people who need the findings. That does not mean you cannot read them well. You just need a different strategy than reading from top to bottom.</p>
<h2>Pass one: the five-minute survey</h2>
<p>Read the title, abstract, introduction's final paragraph, section headings and conclusion. Glance at the figures. Then answer: what problem is this solving, and is it relevant to me?</p>
<h2>Pass two: the structured read</h2>
<p>Read the paper properly, but skip dense proofs and derivations. Pay close attention to figures and tables — they often carry the real argument. Note anything you do not understand.</p>
<h3>Questions to keep in mind</h3>
<ul><li>What exactly was measured, and how?</li><li>How large was the sample, and who was in it?</li><li>What would have to be true for the conclusion to be wrong?</li></ul>
<h2>Pass three: the reconstruction</h2>
<p>Only for papers that really matter: try to rebuild the argument yourself. Could you explain the method to a colleague? Could you anticipate the results from the setup?</p>
<blockquote><p>A paper is a claim with evidence attached. Your job is to weigh the evidence, not admire the claim.</p></blockquote>
<h2>Keep a reading log</h2>
<p>Write three sentences after each paper: the claim, the evidence and your confidence in it. Over months, this becomes a personal map of a field.</p>$h$),
-- 7 ---------------------------------------------------------------------------
('Sleep Is a Skill: Evidence-Informed Habits for Better Rest',
 'You cannot force sleep, but you can make it far more likely.',
 'sleep-is-a-skill',
 'Practical, evidence-informed habits that make good sleep more likely — from light and timing to the wind-down routine.',
 '/demo/cover-7.webp','A bedside scene with a white alarm clock, a glass of water and a book','priya-raman','health-wellness',3,false,false,true,'better sleep habits',
$h$<p><em>This article is general information and not medical advice. If you have persistent sleep problems, please speak with a qualified health professional.</em></p>
<p>Sleep is not something you can will into existence. Trying harder usually makes it worse. What you can do is shape the conditions that make sleep more likely — and that is a skill you can practise.</p>
<h2>Anchor your wake-up time</h2>
<p>A consistent wake time, even at weekends, is one of the most frequently recommended habits for steadier sleep. Your bedtime tends to follow.</p>
<h2>Get daylight early</h2>
<p>Morning light helps set your internal clock. A short walk outside soon after waking is a simple, pleasant way to get it.</p>
<h2>Build a wind-down routine</h2>
<ul><li>Dim the lights an hour before bed.</li><li>Put work and bright screens away.</li><li>Choose a calming, repeatable ritual: reading, stretching, a warm shower.</li></ul>
<h2>Mind caffeine and alcohol</h2>
<p>Caffeine can stay in your system for many hours, so many people do better keeping it to the morning. Alcohol may make you drowsy but often disrupts sleep later in the night.</p>
<h2>If you cannot sleep, get up</h2>
<p>Lying awake and frustrated teaches your brain that bed is a place for worrying. If you have been awake for a while, get up, do something quiet in low light, and return when you feel sleepy.</p>
<blockquote><p>Treat sleep like a garden, not a machine: tend the conditions and let it grow.</p></blockquote>$h$),
-- 8 ---------------------------------------------------------------------------
('Slow Travel for Busy People',
 'You do not need a sabbatical to travel more deeply. You need fewer places and more time in each.',
 'slow-travel-for-busy-people',
 'How to bring the spirit of slow travel to short trips: fewer destinations, deeper routines and itineraries with room to breathe.',
 '/demo/cover-8.webp','A folded topographic map, a small notebook and a cup of coffee on a navy desk','priya-raman','travel',15,false,false,false,'slow travel',
$h$<p>Slow travel is often imagined as months in a Tuscan farmhouse. Lovely, but unrealistic for most of us. The good news is that the core idea — depth over breadth — works just as well on a long weekend.</p>
<h2>Choose one base</h2>
<p>Every move between cities costs half a day in packing, transit and orientation. Staying in one place lets you settle in, learn the neighbourhood and say yes to spontaneous plans.</p>
<h2>Plan one thing per day</h2>
<p>Pick a single anchor activity each day — a museum, a hike, a market — and leave the rest open. The best travel memories often come from the unplanned hours.</p>
<h2>Borrow a local routine</h2>
<ul><li>Find a café and go back every morning.</li><li>Shop at a neighbourhood market and cook one meal.</li><li>Walk the same route at different times of day.</li></ul>
<h2>Leave room for nothing</h2>
<p>Schedule unscheduled time. Sitting in a park watching a city go about its day is not wasted time; it is the point.</p>$h$),
-- 9 ---------------------------------------------------------------------------
('Working Alongside AI Assistants: A Practical Field Guide',
 'Treat AI tools like a capable new colleague: brief them well, check their work and keep the judgement for yourself.',
 'working-alongside-ai-assistants',
 'A practical field guide to using AI assistants at work: writing good briefs, verifying output, protecting data and knowing when not to use them.',
 '/demo/cover-9.webp','An abstract white sculpture of interlocking rings beside a glass sphere','tomas-lindqvist','artificial-intelligence',0,true,true,true,'AI assistants at work',
$h$<p>AI assistants have moved from novelty to everyday tool for many knowledge workers. Used well, they remove drudgery and speed up first drafts. Used carelessly, they produce confident errors at scale. The difference is mostly in how you work with them.</p>
<h2>Brief it like a colleague</h2>
<p>Vague requests get vague results. Give context, constraints and an example of what good looks like.</p>
<pre><code>Context: I'm preparing a one-page summary for our finance team.
Task: Summarise the attached quarterly notes into five bullet points.
Constraints: Plain language, no jargon, flag anything uncertain.
Format: Bullets, each under 25 words.</code></pre>
<h2>Verify what matters</h2>
<p>Assistants can be wrong in fluent, convincing ways. Check facts, figures, names and citations against primary sources before anything goes out under your name.</p>
<h2>Protect sensitive information</h2>
<p>Follow your organisation's policy on which tools are approved and what data may be shared with them. When in doubt, remove personal or confidential details first.</p>
<h2>Know when not to use it</h2>
<ul><li>Decisions that need accountability and context only you have.</li><li>Messages where your own voice and care are the point.</li><li>Anything you could not explain or defend if asked.</li></ul>
<h2>Keep a prompt library</h2>
<p>When a prompt works well, save it. A small, shared library of tested prompts is one of the highest-leverage habits a team can build.</p>
<blockquote><p>Delegate the draft, never the judgement.</p></blockquote>$h$),
-- 10 --------------------------------------------------------------------------
('The Art of Owning Less, Deliberately',
 'Minimalism is not about empty rooms. It is about making space for what you actually use and love.',
 'the-art-of-owning-less-deliberately',
 'A gentle, practical approach to owning less: start with friction, keep what earns its place and build habits that stop clutter returning.',
 '/demo/cover-10.webp','A white ceramic vase, a pale aqua bowl and a book on white linen','priya-raman','lifestyle',20,false,true,false,'owning less',
$h$<p>The internet's version of minimalism tends toward white walls and a single chair. Real life is messier. A deliberate approach to owning less is not about aesthetics; it is about reducing the friction between you and the life you want.</p>
<h2>Start where the friction is</h2>
<p>Do not begin with a grand purge. Begin with the drawer you fight every morning or the cupboard you avoid opening. Small wins build momentum.</p>
<h2>Keep what earns its place</h2>
<p>For each item ask: do I use this, do I love this, or would I buy this again today? If the answer to all three is no, it is probably ready to go.</p>
<h2>Give things a good exit</h2>
<ul><li>Donate items in good condition.</li><li>Sell the few things worth the effort.</li><li>Recycle responsibly.</li></ul>
<h2>Stop the inflow</h2>
<p>A simple rule — wait a week before any non-essential purchase — prevents more clutter than any weekend of decluttering.</p>$h$)
) as v(title, subtitle, slug, excerpt, cover, alt, author, category, days_ago, featured, pick, trending, keyword, html)
on conflict (slug) do nothing;

-- Derive plain text, word counts and reading time from the HTML.
update public.articles
set content_text = trim(regexp_replace(regexp_replace(content_html, '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'))
where is_sample;
update public.articles
set word_count = coalesce(array_length(regexp_split_to_array(content_text, '\s+'), 1), 0),
    reading_time = greatest(1, ceil(coalesce(array_length(regexp_split_to_array(content_text, '\s+'), 1), 0) / 225.0))::int
where is_sample;

-- Tags
insert into public.article_tags (article_id, tag_id)
select a.id, t.id from (values
  ('quiet-architecture-of-software-that-lasts','software-design'),('quiet-architecture-of-software-that-lasts','engineering-culture'),
  ('what-small-businesses-get-wrong-about-pricing','pricing'),('what-small-businesses-get-wrong-about-pricing','small-business'),
  ('calm-guide-to-building-an-emergency-fund','personal-finance'),('calm-guide-to-building-an-emergency-fund','saving'),('calm-guide-to-building-an-emergency-fund','guides'),
  ('positioning-before-promotion','brand-strategy'),('positioning-before-promotion','small-business'),
  ('designing-a-workday-that-doesnt-drain-you','deep-work'),('designing-a-workday-that-doesnt-drain-you','habits'),
  ('how-to-read-a-research-paper','research-skills'),('how-to-read-a-research-paper','guides'),
  ('sleep-is-a-skill','sleep'),('sleep-is-a-skill','habits'),
  ('slow-travel-for-busy-people','slow-travel'),
  ('working-alongside-ai-assistants','ai-tools'),('working-alongside-ai-assistants','guides'),('working-alongside-ai-assistants','deep-work'),
  ('the-art-of-owning-less-deliberately','minimalism'),('the-art-of-owning-less-deliberately','habits')
) as m(article_slug, tag_slug)
join public.articles a on a.slug = m.article_slug
join public.tags t on t.slug = m.tag_slug
on conflict do nothing;
