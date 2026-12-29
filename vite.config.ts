import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { loadEnv, type Plugin } from 'vite';

/** Tells the Mini App which build it is, and leaves the number of the last one beside it: see lifeFresh in life.html. */
const stamp = (build: string): Plugin => ({
  name: 'stamp',
  apply: 'build',
  transformIndexHtml: (html) => html.replaceAll('__BUILD__', build),
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'life-build.txt', source: build }); },
});

export default defineConfig({
  base: '/tminus/',
  build: {
    // The Telegram Mini App is a second page on the same base and the same Supabase session.
    rolldownOptions: {
      input: { main: 'index.html', life: 'life.html' },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    stamp(loadEnv('production', '.', 'GITHUB_').GITHUB_SHA?.slice(0, 12) ?? String(Date.now())),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'T-minus',
        short_name: 'T-minus',
        description: 'Launch control for hackathons, internships, schools and trips.',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html}', 'hand.webp', 'fonts/{flex,onest}-{cyrillic,latin}.woff2'],
        navigateFallbackDenylist: [/^\/auth/, /^\/tminus\/record\//, /^\/tminus\/life/],
        runtimeCaching: [
          { urlPattern: /^https:\/\/fonts\.googleapis\.com\//, handler: 'StaleWhileRevalidate', options: { cacheName: 'font-styles' } },
          { urlPattern: 'https://telegram.org/js/telegram-web-app.js', handler: 'StaleWhileRevalidate', options: { cacheName: 'telegram' } },
          { urlPattern: /^https:\/\/fonts\.gstatic\.com\//, handler: 'CacheFirst', options: { cacheName: 'fonts', expiration: { maxEntries: 30, maxAgeSeconds: 365 * 24 * 60 * 60 }, cacheableResponse: { statuses: [0, 200] } } },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx,jsx}', 'supabase/functions/_shared/**/*.test.ts'],
  },
});
