import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative URLs, so the build works under any GitHub Pages path or a custom domain.
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        id: './',
        name: 'GeoGuessSör',
        short_name: 'GeoGuessSör',
        description: 'See a beer, guess where it was brewed.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f6b21b',
        theme_color: '#f6b21b',
        categories: ['games', 'entertainment'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,json,woff2,png,svg}'],
        // Photos are cached as they are seen, to keep the install small. Their names
        // carry a fingerprint of the content, so a replaced photo is always fetched.
        maximumFileSizeToCacheInBytes: 4_000_000,
        globIgnores: ['photos/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.includes('/photos/'),
            handler: 'CacheFirst',
            options: { cacheName: 'beer-photos', expiration: { maxEntries: 1500 } },
          },
        ],
      },
    }),
  ],
})
