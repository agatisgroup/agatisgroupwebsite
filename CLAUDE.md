# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Website for **Agatis Group (PT Agatis Investama Abadi)**, an Indonesia-focused investment holding company. This is a redesign of the previous Google Sites site (agatisgroup.com), rebuilt as a statically-generated **Astro** site with a "refined institutional" aesthetic.

## Commands

```bash
npm run dev       # Dev server with HMR at http://localhost:4321
npm run build     # Static production build → dist/ (also generates sitemap)
npm run preview   # Serve the built dist/ locally
npm run dev:api   # Contact API at :8787 (dev server proxies /api to it)
npm run deploy:api  # Deploy the contact API Worker (NOT done by git push)
```

There is no test suite or linter configured. The build is the verification gate: `npm run build` type-checks `.astro` files and fails on broken references.

When previewing via the Claude Preview MCP, use the `astro` config in `.claude/launch.json`.

## Architecture

Astro 7 (static output) + **Tailwind CSS v4** (via `@tailwindcss/vite`, no `tailwind.config.js`; theme tokens live in CSS). `@astrojs/sitemap` generates the sitemap at build. Fonts (Fraunces, Inter) are self-hosted via Fontsource and subset automatically into the build.

**Content is data-driven.** All copy and portfolio data lives in `src/data/*.ts` as typed objects/arrays, rendered by presentational components. To change wording, holdings, nav, or contact details, edit `src/data`, not the markup.

- `src/data/site.ts`: company facts, `nav` (drives header, footer + mobile menu; `footerOnly` items skip the header and mobile menu), `turnstileSitekey`, `socials` (with inline SVG icon paths). The email address and WhatsApp number are deliberately NOT in this public repo or on any page, because spam bots harvest them. They are Worker secrets.
- `src/data/holdings.ts`: `publicEquity`/`privateEquity` strategy + performance, and `publicHoldings`/`privateHoldings` arrays (typed `Holding`).
- `src/data/businesses.ts`: the three homepage business arms.

**Design system** is entirely in `src/styles/global.css`:
- Brand tokens in `@theme` (Tailwind v4 CSS-first config). Brand green is `#008037`; usable as `bg-brand`, `text-brand-dark`, `bg-cream`, etc.
- Reusable component classes in `@layer components`: `.container-x`, `.eyebrow`, `.btn`/`.btn-primary`/`.btn-on-dark`/`.btn-outline-light`, `.display`, `.heading-lg`.

**Layout & components:**
- `src/layouts/BaseLayout.astro`: `<head>` (SEO, OG/Twitter meta, JSON-LD Organization, favicons), renders `Header` + `<slot>` + `Footer`. Accepts `title`/`description`/`image` props per page.
- `src/components/Section.astro`: standard padded section; `bg` prop = `cream | tint | white | dark`.
- `Hero.astro` (`size="lg|sm"`, named `actions` slot), `Header.astro`, `Footer.astro`, `BusinessPillars.astro`, `StatBand.astro` (performance bars), `HoldingCard.astro`, `CTASection.astro`.

**Contact API** (`worker/`): a separate Cloudflare Worker, `agatisgroup-contact-api`, on the route `www.agatisgroup.com/api/*`.
- `POST /api/contact` emails an enquiry; `POST /api/whatsapp` returns the WhatsApp link. Both check the origin, a per-IP rate limit, and a Turnstile token; the form also has a honeypot field (`website`).
- Browser side: `src/lib/contact-api.ts`, used by `ContactForm.astro` and `WhatsAppDialog.astro` (opened by any `WhatsAppButton.astro`).
- Secrets: `TURNSTILE_SECRET_KEY`, `CONTACT_TO` (must be a verified Email Routing address), `WHATSAPP_NUMBER`. Change one with `npx wrangler secret put NAME -c worker/wrangler.jsonc`. Never write their values into the repo.
- Local: copy `worker/.dev.vars.example` to `worker/.dev.vars`, then run `dev` and `dev:api` together. Dev uses Cloudflare's Turnstile test keys and doesn't send real email.

**Routing:** file-based in `src/pages`: `/`, `/investments`, `/investments/public-companies`, `/investments/private-companies`, `/contact`. The blog is an external Substack link (in `nav`).

### Reveal animations: important invariant

Scroll-in animations use `[data-reveal]` + an IntersectionObserver in `BaseLayout.astro`. The hiding CSS is gated behind a `.js` class (added to `<html>` by an inline head script). **Never hide `[data-reveal]` content with un-gated CSS**: the `.js` gate guarantees content is fully visible if JS is absent/fails. There is also an on-load "sweep" that reveals in-viewport elements as a safety net.

## Brand assets

Logos in `public/` were derived from the source kit at `H:\My Drive\# AGATIS Group Logo\Agatis Holding` (white Agathis-tree-in-green-circle + AGATIS wordmark): `logo-horizontal.png` (light bg), `logo-horizontal-white.png` (dark bg), `tree-white.png`/`tree-black.png` (watermark motif), `favicon.png`, `apple-touch-icon.png`, `og-image.png`.

## Deployment

- Hosted on **Cloudflare Pages** (project `agatisgroupwebsite`), Git-connected. Every push to `master` auto-builds (`npm run build`) and deploys. No manual step.
- **Node is pinned to 22 via `.nvmrc`**: Astro 7 requires Node >=22.12.0, so a Node 20 build environment fails. Do not lower it.
- Live at `www.agatisgroup.com` (canonical) and apex `agatisgroup.com`. DNS and SSL are managed by Cloudflare (the zone is already on Cloudflare). Temp URL: `agatisgroupwebsite.pages.dev`.
- Do NOT touch the `agatisgroup.com` MX records: email runs on Cloudflare Email Routing, separate from the web records.
- Remote: `origin` → https://github.com/agatisgroup/agatisgroupwebsite (public, branch `master`). Push with `git push`.
