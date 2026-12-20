/**
 * Wersja builda wstrzykiwana przez Vite (`define: __BUILD_ID__` w vite.config.ts,
 * deklaracja w `src/vite-env.d.ts`). Dzięki niej na ekranie startowym widać,
 * która wersja gry działa na telefonie.
 */
export const BUILD_ID: string = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';
