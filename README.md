# English Quest

Karciana gra do nauki angielskiego (pixel-art). Projekt w Phaser 4 + TypeScript + Vite.
Zasady projektu opisuje `AGENTS.md`, listę zadań `ZADANIA.md`.
Dokumentacja gry (opis, wymagania, wygląd, decyzje) jest w folderze [`docs/`](docs/).
Jak zbudowany jest kod i co do czego służy: [`docs/PRZEWODNIK-PO-KODZIE.md`](docs/PRZEWODNIK-PO-KODZIE.md).

## Gra online

https://mnihas.github.io/english-quest/

Wdrożenie robi się samo po każdym pushu na `main` (`.github/workflows/deploy.yml`).

## Uruchomienie

```
npm install
npm run dev -- --host
```

Podgląd: `http://localhost:5173` (na Windows wystarczy otworzyć w Chrome).

## Build i testy

```
npm run build   # sprawdza typy (TypeScript strict) i buduje do dist/
npm test        # testy Vitest
npm run preview # podgląd zbudowanej wersji na http://localhost:4173/english-quest/
```

## GitHub Pages

Gra jest budowana z `base: "/english-quest/"`, więc po wdrożeniu działa pod adresem
`https://<użytkownik>.github.io/english-quest/`. To oznacza, że nazwa repozytorium musi
brzmieć `english-quest` — jeśli będzie inna, zmień `base` w `vite.config.ts`.

## PWA

`vite-plugin-pwa` generuje `manifest.webmanifest` i service worker (`sw.js`). Aplikacja
działa offline po pierwszym wczytaniu; instalacja na iPhonie: Safari → Udostępnij →
„Dodaj do ekranu początkowego”.
