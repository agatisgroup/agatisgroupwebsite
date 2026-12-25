// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://www.agatisgroup.com',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
    // Contact API, run locally with `npm run dev:api`
    server: { proxy: { '/api': 'http://localhost:8787' } },
  },
});
