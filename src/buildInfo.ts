/**
 * Wersja aplikacji i data builda, wstrzykiwane przez Vite
 * (`define: __APP_VERSION__` i `__BUILD_ID__` w vite.config.ts).
 * Dzięki nim na ekranie startowym widać, która wersja gry działa na telefonie.
 */
export const APP_VERSION: string =
  typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';

export const BUILD_NUMBER: string =
  typeof __BUILD_NUMBER__ === 'string' ? __BUILD_NUMBER__ : 'dev';

/** Krótki hash commita (7 znaków); pusty poza GitHub Actions. */
export const COMMIT_SHA: string =
  typeof __COMMIT_SHA__ === 'string' ? __COMMIT_SHA__ : '';

export const BUILD_ID: string = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';
