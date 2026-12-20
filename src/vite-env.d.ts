/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/** Data i godzina builda, podstawiana przez Vite (patrz vite.config.ts). */
declare const __BUILD_ID__: string;

/** Numer wersji z package.json, podstawiany przez Vite (patrz vite.config.ts). */
declare const __APP_VERSION__: string;

/** Numer builda (z GitHub Actions), podstawiany przez Vite (patrz vite.config.ts). */
declare const __BUILD_NUMBER__: string;

/** Krótki hash commita, podstawiany przez Vite w GitHub Actions (patrz vite.config.ts). */
declare const __COMMIT_SHA__: string;
