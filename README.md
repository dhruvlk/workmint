# Workmint

A blogging, publishing, SEO and advertising platform built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 and Supabase (Postgres, Auth, Storage, Row Level Security).

---

## 1. Quick start (local)

```bash
npm install
cp .env.local.example .env.local      # then fill in the values (section 3)
npm run dev                           # http://localhost:3000
```

The app runs before the database is set up, but every page shows empty states until you finish section 2.

## 2. Supabase setup (do this once)

Your project is `https://madjlkjssmucouapwwdw.supabase.co`.

1. **Run the migrations in order.** In Supabase, open the SQL Editor and paste and run each file in `supabase/migrations/`, oldest first (`…0001_core_identity.sql` through `…0011_editorial_defaults.sql`).
   **Already set up?** Run any migrations you haven't run yet (`…0010_redesign_defaults.sql`, `…0011_editorial_defaults.sql`). They only change the hero text, newsletter headline and homepage section order where you never customised them. If you loaded the sample content, also run `supabase/seed_update_images.sql`: it points the sample articles at the current photography and refreshes their alt text. It never touches your own content.
   If you use the Supabase CLI instead: `supabase link --project-ref madjlkjssmucouapwwdw` then `supabase db push`.
2. **(Optional) Load the sample content.** Run `supabase/seed.sql`. It adds 10 articles, 10 categories, 4 authors and 15 tags, all flagged `is_sample`. You can remove them later in **Admin → System status → Remove sample content**. No traffic, subscribers, advertisers or analytics are faked.
3. **Copy the server secret.** The migrations generate a random secret. Run:
   ```sql
   select value from internal.config where key = 'server_secret';
   ```
   Put the value in `WORKMINT_SERVER_SECRET`. Without it, comments, newsletter sign-ups, contact and advertiser forms, and analytics and ad tracking are switched off. The site tells visitors the form isn't available yet rather than failing silently.
4. **Create the first Super Admin.**
   - In Supabase, go to **Authentication → Users → Add user**. Enter your email and a password, and tick "Auto confirm".
   - In the SQL Editor, run:
     ```sql
     select internal.grant_role_by_email('you@example.com', 'super_admin');
     ```
   - Sign in at `/login`.
5. **Lock down sign-ups.** Go to **Authentication → Sign In / Providers** and turn off "Allow new users to sign up". New staff are added from **Admin → Users** (needs `SUPABASE_SECRET_KEY`) or in the Supabase dashboard, then given a role.
6. **Auth URLs.** Go to **Authentication → URL Configuration**. Set **Site URL** to your production URL and add `https://YOUR-DOMAIN/auth/callback` (and `http://localhost:3000/auth/callback`) to the redirect URLs. Password-reset and invite emails need these.
7. The `media` storage bucket and its access policies are created by migration `0008`. You don't need to set them up by hand.

## 3. Environment variables

| Variable | Required | Where it's used |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✅ | Publishable (anon) key. Safe to expose; RLS protects the data |
| `NEXT_PUBLIC_SITE_URL` | ✅ (prod) | Canonical URLs, sitemap, emails, e.g. `https://workmint.com` |
| `WORKMINT_SERVER_SECRET` | ✅ | Authorises server-only RPCs (forms, comments, tracking). Value from step 2.3 |
| `RESEND_API_KEY` | for email | Newsletters, double opt-in confirmation, welcome and notification emails |
| `EMAIL_FROM` | for email | e.g. `Workmint <newsletter@yourdomain.com>`, on a domain verified in Resend |
| `CRON_SECRET` | for cron | Protects `/api/cron/*` (at least 16 characters; generate with `openssl rand -hex 32`). Vercel Cron sends it automatically; the external hourly scheduler sends it as `Authorization: Bearer …` |
| `ADMIN_NOTIFICATION_EMAIL` | optional | Get an email for new comments, messages and inquiries |
| `CONTACT_FORM_TO_EMAIL` | optional | Inbox for contact-form messages. Defaults to Admin → Settings → General → Contact email, then `ADMIN_NOTIFICATION_EMAIL` |
| `ANALYTICS_HASH_SALT` | optional | Salt for visitor hashing. Falls back to the server secret |
| `SUPABASE_SECRET_KEY` | optional | `sb_secret_…`, server-only. Only used to invite users from the dashboard |

Secret keys are only read in server-only modules (`src/lib/server-env.ts`, which imports `server-only`). They never reach the browser. No secret or service-role key is needed for normal operation.

## 4. Deploying to Vercel

1. Push this folder to a GitHub repository and import it in Vercel. The framework preset is Next.js and no build settings need changing.
2. Add every variable from section 3 under **Settings → Environment Variables** (Production and Preview).
3. Deploy, then set `NEXT_PUBLIC_SITE_URL` to the final domain and redeploy.
4. Scheduled jobs work on the free **Hobby** plan. `vercel.json` has two daily Vercel Cron jobs (maintenance at 03:30 UTC, and a daily newsletter backup run at 06:00 UTC). The **hourly** newsletter run comes from a free external scheduler (cron-job.org). Full setup, including the one database migration to run first, is in [`docs/scheduled-jobs.md`](docs/scheduled-jobs.md). Scheduled **articles** go live at their publish time even without cron, because visibility is enforced in the database. The jobs keep their status accurate and refresh cached pages.
5. In **Admin → SEO & marketing**, set the canonical base URL, add your Google and Bing verification codes, then submit `https://YOUR-DOMAIN/sitemap.xml` in Search Console.

## 4a. Current deployment (temporary URL, before the custom domain)

Status as of 8 December 2026:

| Item | State |
|---|---|
| Vercel project | `workmint` in *Dhruv's projects*, connected to `dhruvlk/workmint`, production branch `main` |
| Production URL | https://workmint-psi.vercel.app |
| Environment variables | all 10 set (Production + Preview): Supabase URL and publishable key, site URL, `CRON_SECRET`, `WORKMINT_SERVER_SECRET`, `ANALYTICS_HASH_SALT`, `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL`, `SUPABASE_SECRET_KEY` |
| Vercel Cron | maintenance 03:30 UTC and newsletter backup 06:00 UTC (Hobby-compatible) |
| Supabase | project `workmint` (Seoul); all migrations up to `20261204000012_cron_reliability` applied; RLS on every public table |
| Content | 1 real article, 33 clearly labelled demo articles by 10 demo authors, 3 demo ads |
| Verified live | all 164 linked pages load; sitemap (159 URLs), robots.txt, RSS, OG image and icons; cron endpoints reject unauthenticated calls (401); no horizontal overflow on mobile, tablet or desktop |

Still to do before the client review link is final:
1. Supabase → Authentication → URL Configuration: set **Site URL** to `https://workmint-psi.vercel.app` and add the redirect URL `https://workmint-psi.vercel.app/**`. It is still `http://localhost:3000`, so password-reset and invite links would point to localhost.
2. Admin → Settings: replace the placeholder addresses (`hello@`, `partners@` and `newsletter@workmint.example`) shown on the Contact and Advertise pages and used as the newsletter sender.
3. cron-job.org hourly job (see `docs/scheduled-jobs.md`, step 4) using the `.vercel.app` URL.

Blocked until a custom domain exists:
- **Email to readers.** Resend only sends from a verified domain. Without one, newsletters, confirmation emails and contact-form notifications cannot reach other people.
- **Supabase custom SMTP**, needed for reliable password-reset emails in production.
- Search Console and Bing verification, and the final canonical URL.

When the domain is connected: add it in Vercel → Domains, change `NEXT_PUBLIC_SITE_URL`, the Supabase Site URL/redirects and Admin → SEO canonical URL to it, verify it in Resend, set `EMAIL_FROM` and the newsletter sender to it, configure Supabase SMTP, update the cron-job.org URL, then redeploy.

## 5. What's in the box

**Public site**
- Home: animated hero with a lazy-loaded 3D visual, functional search, featured, latest, trending, editor's picks, topics, editorial highlights, most read, sponsored, authors and newsletter. Every section can be reordered, renamed or hidden from Admin → Settings → Homepage.
- Pages: article, category, tag, author, explore with filters, latest, trending, search (Postgres full-text search with typo tolerance), saved articles, about, contact, advertise (with inquiry form), write for us, editorial, privacy, terms, cookie and disclaimer pages, HTML sitemap, 404 and error pages.
- Article page: reading progress bar, table of contents, sponsored disclosure, three in-content ad slots plus sidebar and footer slots, share menu, copy link, bookmark, reading settings (size, typeface, spacing), focus mode, author bio, related articles, previous/next, and moderated comments with replies and reporting.
- Light, dark and comfortable-reading (sepia) themes, with no flash of the wrong theme on load. Respects `prefers-reduced-motion`.

**Admin (`/admin`)**
Dashboard; analytics; articles with a rich-text editor (headings, lists, quotes, code, images with captions, YouTube, embeds, tables, callouts), autosave, draft recovery, revisions, preview, schedule, duplicate, archive, SEO tab with Google and social previews and a checklist; media library; categories (reorderable, nested); tags; authors; comment moderation; CMS pages; subscribers with CSV export; newsletter campaigns (test send, schedule, send now, open and click stats); ad placements (visual manager); campaigns and creatives; advertisers; inquiries (convert to advertiser, then create a campaign); sponsored content; global SEO and marketing integrations (GA4, GTM, Google Ads, Meta Pixel, Clarity, AdSense); navigation; settings; users and roles; activity log; system status.

**Roles.** Super Admin, Admin, Editor, Author and Marketing Manager are enforced three times:
- in the admin UI
- in server actions (`requireAction`)
- in Postgres RLS and triggers

For example, an Author cannot publish even by calling the API directly.

**Security**
- RLS on every table.
- Public writes only go through secret-protected `SECURITY DEFINER` functions.
- Zod validation on every server input.
- Database-backed rate limiting, plus a honeypot and a minimum fill time on public forms.
- HTML sanitising for articles and ads; ads can't run scripts.
- Image uploads checked by their actual file contents and limited to 5 MB.
- Ad and newsletter redirect links can't be abused to send people to other sites.
- CSV formula-injection guard on exports, same-origin checks on route handlers, security headers, and an audit log.

**Analytics and ads tracking**
- Cookieless and first-party.
- Visitors are counted with a salted hash that rotates daily; raw IPs are never stored.
- Only daily totals are kept.
- Ad impressions count only when at least half the ad is on screen for one second.
- Clicks and impressions are counted once per visitor, ad and placement per day.
- Known bots and automated browsers are excluded.

**Consent.** Optional tracking scripts only load after the visitor consents in the cookie banner. Google Consent Mode v2 defaults are set to denied.

## 5b. Design system

Workmint uses exactly five official brand colours. They are defined once, as CSS variables in `src/app/globals.css` (`--wm-ice`, `--wm-turquoise`, `--wm-aqua`, `--wm-navy`, `--wm-white`). Places that can't read CSS, such as emails and share images, use `src/lib/brand.ts`, which holds the same five values. Text greys, borders and soft surfaces are tints of these five, mixed with `color-mix()`, never new hues.

| Colour | Hex | Used for |
|---|---|---|
| Ice Aqua | `#B8F3F0` | soft section bands (trending, newsletter, related), highlights, badges |
| Aqua Turquoise | `#69DCD8` | hover states, secondary accents, sponsored markers |
| Bright Aqua | `#00CFCB` | primary buttons, active nav/tab/filter indicators, reading progress, link underlines |
| Midnight Navy | `#102D40` | all text, footer, admin sidebar, dark mode surfaces, text on aqua |
| Pure White | `#FFFFFF` | page, article, card and form surfaces |

Bright Aqua is never used as small text on white, because its contrast is too low. Text on aqua backgrounds is always Midnight Navy.

The one exception to the palette is a functional red (`--wm-error`), used only for form errors and destructive actions so they stay unmistakable.

**Dark mode** uses Midnight Navy surfaces, Pure White text and aqua accents. A "Soft aqua" reading theme adds a faint Ice Aqua tint behind the page.

**Type** (self-hosted via `next/font`)
- Instrument Serif: display headlines (the last two words of the hero are set in italic).
- Newsreader: article text and card headlines.
- Inter: navigation and interface.
- JetBrains Mono: code.

**Where it lives**
- `src/app/globals.css`: tokens for all three themes, the `surface-navy` block utility, the article typography (about a 720px measure with 1.75 line height), and the helpers `display`, `kicker`, `frame`, `link-underline` and `headline-hover`.
- `src/components/site/article-cards.tsx`: the card system (featured, standard, horizontal, compact, trending, sponsored).
- `SectionHeading` and `PageHeader`: the ruled magazine headers.

**Motion** is deliberately small. Every effect respects `prefers-reduced-motion`, nothing hijacks scrolling, and Three.js is no longer used.
- Motion for React: gentle section reveals, staggered cards and navigation transitions.
- GSAP ScrollTrigger: the article reading-progress line.

**Reading mode**: the book icon on an article hides everything except the text. Press Esc, or use the floating button, to leave it.

**Imagery**: the sample photographs in `public/demo/` are still-life renders made for this project. To use your own hero photograph, go to **Admin → Site settings → Hero → Hero photograph**. If that field is empty, the hero shows the lead story's cover instead.

The admin uses the same tokens but stays functional: a Midnight Navy sidebar with Bright Aqua active items, hairline tables and cards, and a centred writing surface in the editor.

## Demo content (33 articles)

`supabase/demo/workmint_demo_content.sql` populates Workmint with a professional demo set:
- 33 full articles across 12 categories, with SEO metadata, tags and two images each in `public/demo/articles/`.
- 10 fictional demo authors.
- 3 clearly labelled demo ads from fictional brands, plus one disclosed sponsored article.

To load it, paste the file into the Supabase SQL Editor and run it. It is idempotent, so running it again updates the demo rows rather than duplicating them.

Every demo row is flagged `is_sample`, so **Admin → System → Remove sample content** deletes it all. Real articles, categories and authors are never overwritten. Canonical URLs come from **Admin → SEO → Canonical base URL**, so set that to your production domain.

## 6. Testing

| Command | What it checks |
|---|---|
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint (Next.js rules) |
| `npm test` | Unit tests: sanitising, TOC, validation, settings, slugs, image sniffing |
| `npm run build` | Production build |
| `npm run test:db` | Applies every migration and the seed to a throwaway local Postgres 15+ database, then runs the RLS and RPC suite (`supabase/tests/10_rls_tests.sql`). Needs `psql`, `createdb` and `dropdb`, e.g. `PGUSER=postgres npm run test:db` |

`tests/e2e/` holds the browser QA harness used during development:
- a small mock of Supabase's REST endpoints that runs real SQL against the local test database as the `anon` role
- Playwright scripts for screenshots and user journeys

## 7. Things that need your credentials or manual activation

- **Migrations and the first Super Admin** (section 2). Nothing was run against your live Supabase project, because there are no database credentials here.
- **Resend** (`RESEND_API_KEY`, `EMAIL_FROM` and a verified domain). Until it's set:
  - newsletter sign-ups are single opt-in (confirmation emails can't be sent)
  - campaigns can't be sent
  - the dashboard warns about this
- **Supabase SMTP.** Supabase's built-in email is rate-limited. For password resets and invites in production, set custom SMTP under Authentication → SMTP (you can use Resend's SMTP).
- **Marketing IDs** (GA4, GTM, Google Ads, Meta Pixel, Clarity, AdSense). Enter them in Admin → SEO & marketing → Analytics & ads. Nothing loads while they're empty.
- **AdSense** also needs your site approved by Google and an `ads.txt` file in `public/`.
- **Legal pages** are sensible templates. Have the privacy policy, terms and cookie policy reviewed by a lawyer before launch; they're all editable in Admin → Pages.
