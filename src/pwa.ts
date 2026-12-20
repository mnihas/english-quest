import { registerSW } from 'virtual:pwa-register';

/**
 * Rejestracja service workera z automatyczną aktualizacją.
 *
 * `registerType: 'autoUpdate'` w vite.config.ts sprawia, że nowy service worker
 * od razu przejmuje kontrolę (skipWaiting + clientsClaim), a przeglądarka
 * pobiera nowe pliki w tle.
 *
 * `onNeedReload` jest celowo puste: strona NIE przeładowuje się w środku walki,
 * bo to wyrzuciłoby gracza z runy. Nowa wersja JS wczyta się przy następnym
 * uruchomieniu gry — bez żadnych dodatkowych kroków dla gracza.
 *
 * W trybie `npm run dev` service worker nie istnieje, więc rejestrujemy go
 * tylko w zbudowanej grze (bez tego dev sypie błędem 404).
 */
if (import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onNeedReload: () => undefined,
  });
}
