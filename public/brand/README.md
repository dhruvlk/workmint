# Workmint logo files used by the app

Originals supplied by Workmint live in `/public/logo` and are not modified. The files here are web-ready copies made from them. Transparent margins were trimmed and the images resized, but nothing was cropped from the logo itself, and proportions are kept.

| File | Made from | Used for |
|---|---|---|
| `workmint-logo-on-light.png` (1200×240, transparent) | `WORKMINT Growth Logo.png`, with the white "WORK" and tagline recoloured to Midnight Navy #102D40 | Site header (light/sepia themes), sign-in pages |
| `workmint-logo-on-dark.png` (1200×240, transparent) | `WORKMINT Growth Logo.png`, colours unchanged | Site header in dark mode, footer, admin sidebar |
| `workmint-logo-email.png` (480×96) | light version | Email and newsletter header |
| `workmint-icon.png` (512×512, transparent) | `Turquoise W Arrow Growth Emblem.png` | Icon-only mark, Organization schema logo |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | emblem on Midnight Navy | Web app manifest |

Also generated from the emblem: `src/app/icon.png`, `src/app/favicon.ico` (16/32/48, transparent) and `src/app/apple-icon.png` (180, navy background because iOS does not allow transparency). Social images use `src/lib/og/workmint-logo-on-light.png`.

Not used: `Neon Cyan W Orbital Logo.png` (square artwork with a dark background) and `WORKMINT_full_logo.jpg.jpeg` (lockup flattened onto navy, no transparency). The transparent PNG lockup replaces both.

If you get an official light-background version of the lockup, swap it in as `workmint-logo-on-light.png` at the same 5:1 size. No code changes are needed.
