# ZADANIA.md: lista zadań dla Hermesa

Jedno zadanie = jedna sesja. Po wykonaniu zmień `[ ]` na `[x]`.

## Etap 0: przygotowanie

- [x] 0.1 Szkielet projektu: Vite + TypeScript + Phaser 4, `pixelArt: true`, scena Boot z ekranem „Dotknij, aby zacząć”.
- [x] 0.2 PWA: manifest (nazwa, ikony, orientacja dowolna, pełny ekran), service worker, działa offline.
- [ ] 0.3 Vitest + pierwszy test `rng.ts` (to samo ziarno daje ten sam wynik).
- [ ] 0.4 Dane: `src/data/words.json` i `sentences.json` (pliki startowe od Michała), typy w `src/systems/types.ts`, test wczytania danych.
- [ ] 0.5 GitHub Actions: build, testy i wdrożenie na GitHub Pages po pushu na `main`.
- [ ] 0.6 Grafika: wczytanie paczki pixel-art z `public/assets/`, jeden bohater i jeden wróg na ekranie testowym, wpisy w `CREDITS.md`.

## Etap 1: PoC walki

- [ ] 1.1 `questions.ts`: pytania PL→EN, EN→PL (4 odpowiedzi) i „uzupełnij zdanie” z danych, z testami.
- [ ] 1.2 Scena Battle: bohater, wróg z paskiem życia, pytanie, 4 duże przyciski odpowiedzi.
- [ ] 1.3 Zasady walki: serca gracza, obrażenia, cios specjalny po 3 poprawnych z rzędu, pokazanie poprawnej odpowiedzi po błędzie.
- [ ] 1.4 Kolejka 5 wrogów z `enemies.json`, ekran wygranej i przegranej.
- [ ] 1.5 Dźwięki (jsfxr) i wymowa słówka po angielsku przyciskiem głośnika.
