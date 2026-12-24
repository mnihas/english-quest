import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json';
import { formatBuildId } from './src/systems/version.ts';

// Vite config działa w Node, ale projekt nie ma @types/node — deklarujemy tylko
// to jedno pole, żeby odczytać numer builda bez dokładania zależności.
declare const process: { env: Record<string, string | undefined> };

// Gra jest publikowana na GitHub Pages pod adresem
// https://<użytkownik>.github.io/english-quest/ — dlatego base musi zawierać nazwę repo.
const base = '/english-quest/';

// Data i godzina builda — pokazywana na ekranie startowym, żeby dało się sprawdzić,
// która wersja działa na telefonie. Wstrzykiwana do kodu przez `define`.
const buildId = formatBuildId(new Date());

// Numer builda: GitHub Actions ustawia GITHUB_RUN_NUMBER, który rośnie z każdym
// uruchomieniem workflow. Lokalnie pokazujemy "dev", żeby nie udawać numeru z CI.
const buildNumber = process.env.GITHUB_RUN_NUMBER ?? process.env.BUILD_NUMBER ?? 'dev';

// Krótki hash commita — w Actions jest w GITHUB_SHA; lokalnie go pomijamy.
const commitSha = (process.env.GITHUB_SHA ?? process.env.COMMIT_SHA ?? '').slice(0, 7);

export default defineConfig({
  base,
  define: {
    __BUILD_ID__: JSON.stringify(buildId),
    __BUILD_NUMBER__: JSON.stringify(buildNumber),
    __COMMIT_SHA__: JSON.stringify(commitSha),
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // Rejestrację robi src/pwa.ts, żeby nie przeładowywać strony w środku walki.
      injectRegister: false,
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
        // Plik gry z Phaserem i danymi ma ponad 2 MiB, czyli domyślny limit; bez tego build się nie udaje.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        // Nowy service worker od razu przejmuje kontrolę. Samo `registerType: 'autoUpdate'`
        // ustawia te flagi tylko przy `injectRegister: 'auto'`, a my rejestrujemy SW ręcznie.
        // Bez tego nowa wersja czekałaby w kolejce i nie wiadomo kiedy by się włączyła.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
});
