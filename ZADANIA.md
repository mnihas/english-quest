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
- [x] 1.6 Śmieszne głosy i okrzyki wrogów: pole `cry` w `enemies.json` (krótki okrzyk, np. „Muuu!”), dymek z okrzykiem i osobny głos jsfxr dla każdego wroga; okrzyk przy pojawieniu się wroga i po trafieniu.
- [ ] 1.7 Losowe przebrania wrogów ze słówek: przy losowaniu toru wróg dostaje przebranie z `words.json` (np. „Potwór w kurtce”, ikona ubrania); losowanie przez `rng.ts` i zapis w stanie runy, żeby to samo ziarno dawało te same przebrania; test w `tests/`.
- [ ] 1.8 Złoty wróg (rzadki wariant): ok. 10% szans na złoty wariant wroga (szansa w `enemies.json`): więcej życia i mocniejsze ciosy, ale po wygranej dodatkowe serce; złote barwy i inny okrzyk.
- [x] 1.9 Śmieszny efekt trafienia wroga: po poprawnym ciosie wróg się trzęsie i mruga, wylatują gwiazdki, pojawia się komiczny wykrzyknik („BUM!”, „ŁUP!”) i pasujący dźwięk; mocniejszy efekt przy ciosie specjalnym.

## Etap 2: prawdziwa runda

- [x] 2.1 Test głosów Seed-TTS: osobny skrypt sprawdza kilka głosów z Seed-TTS (Volcengine) na próbce słówek z `words.json`, zapisuje próbki w `public/assets/voice/test/`; Michał odsłuchuje i wybiera głos narratora i głosy wrogów; wybór zapisany w pliku konfiguracyjnym nagrań.
- [x] 2.2 Generator nagrań: skrypt czyta `words.json` i `sentences.json`, generuje przez Seed-TTS pliki mp3 dla każdego słówka i zdania (osobno wolno i normalnie), pomija pliki już istniejące i zapisuje listę nagrań w `src/data/voice.json` (mapowanie `id` → plik). Skrypt uruchamiany ręcznie, nie w grze.
- [x] 2.3 Głosy w grze: zamiast `speechSynthesis` gra odtwarza pliki mp3 z `voice.json`; przycisk głośnika ma dwa tryby (normalnie/wolno), działa też offline z cache PWA; awaryjnie dalej Web Speech API, gdy pliku brak.
- [x] 2.4 Talia kart i combo: gracz ma talię kart akcji (np. „Podwójny cios”, „Tarcza”, „Podpowiedź 50/50”) w `cards.json`; dobiera karty między walkami, zagrywa jedną na turę, a seria poprawnych odpowiedzi odblokowuje mocniejsze karty (combo z licznikiem widocznym na ekranie).
- [ ] 2.5 Mapa z kart: scena Map rysuje tor runy jako przewijany szlak kart (wrogowie, skrzynie, ognisko, kupiec, boss) wylosowany przez `rng.ts`; gracz widzi najbliższe karty i klikając wybiera następny krok; stan toru zapisany w `SaveData`.
- [ ] 2.6 Skrzynie i przedmioty: karta skrzyni daje nagrodę z `items.json` (serce, dodatkowa karta, monety) z krótkim losowaniem animacji otwierania; część skrzyń jest pułapką, która zabiera serce — wynik zależy od poprawnie odpowiedzianego pytania.
- [ ] 2.7 Ognisko i wydarzenia: karta ogniska pozwala odpocząć (odzyskać serca) albo potrenować (dostać kartę) — wybór po jednym pytaniu; osobne karty wydarzeń z krótkim tekstem po polsku i wyborem jednej z dwóch odpowiedzi.
- [ ] 2.8 Boss Targu: ostatnia karta runy to boss (wpis w `enemies.json`, pole `boss: true`) z wieloma fazami i pytaniami trudniejszymi (poziom 1–2 z `words.json`); po wygranej ekran końca runy z podsumowaniem i nagrodą, po przegranej powrót do bazy.
- [ ] 2.9 Surowce, warsztat i stragan: monety i materiały zbierane w runie trafiają do zapisu; w scenie Camp (baza) warsztat ulepsza karty, a stragan pozwala kupić przedmioty; wszystko w danych JSON (ceny w `items.json`, ulepszenia w `cards.json`), stan w `SaveData`.
- [ ] 2.10 Ekran startowy: scena Menu z przyciskami „Graj”, „Baza”, „Ustawienia” (głośność, wybór głosu, reset postępu z potwierdzeniem) i ekranem „Dotknij, aby zacząć” przed dźwiękiem; menu po polsku, przyciski min. 44×44 pt, układ poziomy i pionowy.
