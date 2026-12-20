import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Um único código (src/) para três destinos:
// - web/PWA:   npm run build            -> dist/          (GitHub Pages)
// - computador: npm run build:desktop    -> dist-desktop/  (Electron, sem service worker)
// - celular:   (futuro) Capacitor usa a mesma saída web
export default defineConfig(({ mode }) => {
  const isDesktop = mode === 'desktop';
  return {
    base: './',
    build: { outDir: isDesktop ? 'dist-desktop' : 'dist', emptyOutDir: true },
    plugins: [
      react(),
      ...(isDesktop
        ? []
        : [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: ['favicon.svg'],
              manifest: {
                name: 'YGO Deck Lab',
                short_name: 'YGO Lab',
                description: 'Banco de cartas, decks, mão inicial e combos de Yu-Gi-Oh!',
                lang: 'pt-BR',
                theme_color: '#15132a',
                background_color: '#0f0e1a',
                display: 'standalone',
                orientation: 'portrait',
                start_url: './',
                scope: './',
                icons: [
                  { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                  { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                  { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
                ]
              },
              workbox: {
                globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
                navigateFallback: 'index.html',
                // Imagens das cartas: baixadas uma vez e servidas do cache para sempre
                runtimeCaching: [
                  {
                    urlPattern: /^https:\/\/images\.ygoprodeck\.com\/images\//,
                    handler: 'CacheFirst',
                    options: {
                      cacheName: 'ygo-imagens',
                      cacheableResponse: { statuses: [0, 200] },
                      expiration: { maxEntries: 3000, purgeOnQuotaError: true }
                    }
                  }
                ]
              }
            })
          ])
    ]
  };
});
