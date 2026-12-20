import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Gra jest publikowana na GitHub Pages pod adresem
// https://<użytkownik>.github.io/english-quest/ — dlatego base musi zawierać nazwę repo.
const base = '/english-quest/';

export default defineConfig({
  base,
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'English Quest',
        short_name: 'English Quest',
        description: 'Karciana gra do nauki angielskiego',
        lang: 'pl',
        start_url: base,
        scope: base,
        display: 'fullscreen',
        orientation: 'any',
        theme_color: '#14121f',
        background_color: '#14121f',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Pliki gry muszą być w cache, żeby działała bez internetu.
        globPatterns: ['**/*.{js,css,html,png,svg,json,woff,woff2,mp3,ogg,wav}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
