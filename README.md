# Agatis Group Website

Website for **Agatis Group (PT Agatis Investama Abadi)**, an Indonesia-focused investment holding company.

**Live:** [www.agatisgroup.com](https://www.agatisgroup.com)

## Tech stack

- [Astro 7](https://astro.build), statically generated (`output: 'static'`)
- [Tailwind CSS v4](https://tailwindcss.com) via `@tailwindcss/vite` (CSS-first config, no `tailwind.config.js`)
- Self-hosted fonts (Fraunces, Inter) via [Fontsource](https://fontsource.org)
- `@astrojs/sitemap` for sitemap generation at build time

## Development

Requires **Node 22+** (pinned in `.nvmrc`).

```bash
npm install
npm run dev       # Dev server with HMR at http://localhost:4321
npm run build     # Production build → dist/
npm run preview   # Serve the built dist/ locally
npm run dev:api   # Contact API (copy worker/.dev.vars.example to worker/.dev.vars first)
```

There is no separate test suite. `npm run build` is the verification gate; it type-checks `.astro` files and fails on broken references.

## Project structure

```
src/
├── data/          # All copy & portfolio data (typed TS objects), edit content here
│   ├── site.ts        # Company facts, nav, contact, socials
│   ├── holdings.ts    # Public/private equity strategy & holdings
│   └── businesses.ts  # Homepage business arms
├── layouts/       # BaseLayout (SEO, OG meta, JSON-LD, header/footer)
├── components/    # Presentational components (Hero, Section, HoldingCard, …)
├── pages/         # File-based routes: /, /investments, /contact, …
└── styles/        # global.css: design tokens & component classes
worker/            # Contact API (Cloudflare Worker): enquiry emails & WhatsApp link
```

**Content is data-driven:** to change wording, holdings, navigation, or contact details, edit the files in `src/data/`, not the component markup.

## Deployment

Hosted on **Cloudflare Pages**, Git-connected: every push to `master` automatically builds and deploys. The contact API is a separate Cloudflare Worker: run `npm run deploy:api` after changing `worker/`.
