# ZADANIA.md: lista zadań dla Hermesa

Jedno zadanie = jedna sesja. Po wykonaniu zmień `[ ]` na `[x]`.

## Etap 0: przygotowanie

- [x] 0.1 Szkielet projektu: Vite + TypeScript + Phaser 4, `pixelArt: true`, scena Boot z ekranem „Dotknij, aby zacząć”.
- [x] 0.2 PWA: manifest (nazwa, ikony, orientacja dowolna, pełny ekran), service worker, działa offline.
- [x] 0.3 Vitest + pierwszy test `rng.ts` (to samo ziarno daje ten sam wynik).
- [x] 0.4 Dane: `src/data/words.json` i `sentences.json` (pliki startowe od Michała), typy w `src/systems/types.ts`, test wczytania danych.
- [x] 0.5 GitHub Actions: build, testy i wdrożenie na GitHub Pages po pushu na `main`.
- [x] 0.6 Grafika: wczytanie paczki pixel-art z `public/assets/`, jeden bohater i jeden wróg na ekranie testowym, wpisy w `CREDITS.md`.

## Etap 1: PoC walki

- [x] 1.1 `questions.ts`: pytania PL→EN, EN→PL (4 odpowiedzi) i „uzupełnij zdanie” z danych, z testami.
- [x] 1.2 Scena Battle: bohater, wróg z paskiem życia, pytanie, 4 duże przyciski odpowiedzi.
- [x] 1.3 Zasady walki: serca gracza, obrażenia, cios specjalny po 3 poprawnych z rzędu, pokazanie poprawnej odpowiedzi po błędzie.
- [x] 1.4 Kolejka 5 wrogów z `enemies.json`, ekran wygranej i przegranej.
- [x] 1.5 Dźwięki (jsfxr) i wymowa słówka po angielsku przyciskiem głośnika.
- [ ] 1.6 Śmieszne głosy i okrzyki wrogów: pole `cry` w `enemies.json` (krótki okrzyk, np. „Muuu!”), dymek z okrzykiem i osobny głos jsfxr dla każdego wroga; okrzyk przy pojawieniu się wroga i po trafieniu.
- [ ] 1.7 Losowe przebrania wrogów ze słówek: przy losowaniu toru wróg dostaje przebranie z `words.json` (np. „Potwór w kurtce”, ikona ubrania); losowanie przez `rng.ts` i zapis w stanie runy, żeby to samo ziarno dawało te same przebrania; test w `tests/`.
- [ ] 1.8 Złoty wróg (rzadki wariant): ok. 10% szans na złoty wariant wroga (szansa w `enemies.json`): więcej życia i mocniejsze ciosy, ale po wygranej dodatkowe serce albo przedmiot; złote barwy i inny okrzyk.
- [ ] 1.9 Śmieszny efekt trafienia wroga: po poprawnym ciosie wróg się trzęsie i mruga, wylatują gwiazdki, pojawia się komiczny wykrzyknik („BUM!”, „ŁUP!”) i pasujący dźwięk; mocniejszy efekt przy ciosie specjalnym.
