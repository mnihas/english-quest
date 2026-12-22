# ZADANIA.md: lista zadań dla Hermesa

Jedno zadanie = jedna sesja. Po wykonaniu zmień `[ ]` na `[x]`.

Każde zadanie wskazuje wymagania z `docs/WYMAGANIA.md` (np. `→ W-13`). Zadanie jest skończone,
gdy spełnia kryteria akceptacji tych wymagań. Zasady gry opisuje `docs/GDD.md`, wygląd `docs/UI.md`.
Nowe zadania dopisuj z numerami wymagań; jeśli wymagania jeszcze nie ma, najpierw dodaj je do `docs/`.

## Etap 0: przygotowanie

- [x] 0.1 Szkielet projektu: Vite + TypeScript + Phaser 4, `pixelArt: true`, scena Boot z ekranem „Dotknij, aby zacząć”. → W-54
- [x] 0.2 PWA: manifest (nazwa, ikony, orientacja dowolna, pełny ekran), service worker, działa offline. → W-53
- [x] 0.3 Vitest + pierwszy test `rng.ts` (to samo ziarno daje ten sam wynik). → W-73
- [x] 0.4 Dane: `src/data/words.json` i `sentences.json` (pliki startowe od Michała), typy w `src/systems/types.ts`, test wczytania danych. → W-73
- [x] 0.5 GitHub Actions: build, testy i wdrożenie na GitHub Pages po pushu na `main`. → W-74
- [x] 0.6 Grafika: wczytanie paczki pixel-art z `public/assets/`, jeden bohater i jeden wróg na ekranie testowym, wpisy w `CREDITS.md`. → W-70

## Etap 1: PoC walki

- [x] 1.1 `questions.ts`: pytania PL→EN, EN→PL (4 odpowiedzi) i „uzupełnij zdanie” z danych, z testami. → W-5, W-23
- [x] 1.2 Scena Battle: bohater, wróg z paskiem życia, pytanie, 4 duże przyciski odpowiedzi. → W-1, W-5
- [x] 1.3 Zasady walki: serca gracza, obrażenia, cios specjalny po 3 poprawnych z rzędu, pokazanie poprawnej odpowiedzi po błędzie. → W-2, W-8
- [x] 1.4 Kolejka 5 wrogów z `enemies.json`, ekran wygranej i przegranej. → W-1, W-17
- [x] 1.5 Dźwięki (jsfxr) i wymowa słówka po angielsku przyciskiem głośnika. → W-24, W-54
- [x] 1.6 Śmieszne głosy i okrzyki wrogów: pole `cry` w `enemies.json` (krótki okrzyk, np. „Muuu!”), dymek z okrzykiem i osobny głos jsfxr dla każdego wroga; okrzyk przy pojawieniu się wroga i po trafieniu. → W-30
- [ ] 1.7 Losowe przebrania wrogów ze słówek: przy losowaniu toru wróg dostaje przebranie z `words.json` (np. „Potwór w kurtce”, ikona ubrania); losowanie przez `rng.ts` i zapis w stanie runy, żeby to samo ziarno dawało te same przebrania; test w `tests/`. → W-33
- [ ] 1.8 Złoty wróg (rzadki wariant): ok. 10% szans na złoty wariant wroga (szansa w `enemies.json`): więcej życia i mocniejsze ciosy, ale po wygranej dodatkowe serce; złote barwy i inny okrzyk. → W-34
- [x] 1.9 Śmieszny efekt trafienia wroga: po poprawnym ciosie wróg się trzęsie i mruga, wylatują gwiazdki, pojawia się komiczny wykrzyknik („BUM!”, „ŁUP!”) i pasujący dźwięk; mocniejszy efekt przy ciosie specjalnym. → W-32

## Etap 2: prawdziwa runda

- [x] 2.1 Test głosów Seed-TTS: osobny skrypt sprawdza kilka głosów z Seed-TTS (Volcengine) na próbce słówek z `words.json`, zapisuje próbki w `public/assets/voice/test/`; Michał odsłuchuje i wybiera głos narratora i głosy wrogów; wybór zapisany w pliku konfiguracyjnym nagrań. → W-30
- [x] 2.2 Generator nagrań: skrypt czyta `words.json` i `sentences.json`, generuje przez Seed-TTS pliki mp3 dla każdego słówka i zdania (osobno wolno i normalnie), pomija pliki już istniejące i zapisuje listę nagrań w `src/data/voice.json` (mapowanie `id` → plik). Skrypt uruchamiany ręcznie, nie w grze. → W-30, W-72
- [x] 2.3 Głosy w grze: zamiast `speechSynthesis` gra odtwarza pliki mp3 z `voice.json`; przycisk głośnika ma dwa tryby (normalnie/wolno), działa też offline z cache PWA; awaryjnie dalej Web Speech API, gdy pliku brak. → W-30, W-31
- [x] 2.4 Talia kart i combo: gracz ma talię kart akcji (np. „Podwójny cios”, „Tarcza”, „Podpowiedź 50/50”) w `cards.json`; dobiera karty między walkami, zagrywa jedną na turę, a seria poprawnych odpowiedzi odblokowuje mocniejsze karty (combo z licznikiem widocznym na ekranie). → W-3–W-11, W-20, W-21, W-40, W-41
- [ ] 2.5 Mapa z kart: scena Map rysuje tor runy jako przewijany szlak kart (wrogowie, skrzynie, ognisko, kupiec, boss) wylosowany przez `rng.ts`; gracz widzi najbliższe karty i klikając wybiera następny krok; stan toru zapisany w `SaveData`. → W-60
- [ ] 2.6 Skrzynie i przedmioty: karta skrzyni daje nagrodę z `items.json` (serce, dodatkowa karta, monety) z krótkim losowaniem animacji otwierania; część skrzyń jest pułapką, która zabiera serce — wynik zależy od poprawnie odpowiedzianego pytania. → W-61
- [ ] 2.7 Ognisko i wydarzenia: karta ogniska pozwala odpocząć (odzyskać serca) albo potrenować (dostać kartę) — wybór po jednym pytaniu; osobne karty wydarzeń z krótkim tekstem po polsku i wyborem jednej z dwóch odpowiedzi. → W-62
- [ ] 2.8 Boss Targu: ostatnia karta runy to boss (wpis w `enemies.json`, pole `boss: true`) z wieloma fazami i pytaniami trudniejszymi (poziom 1–2 z `words.json`); po wygranej ekran końca runy z podsumowaniem i nagrodą, po przegranej powrót do bazy. → W-63
- [ ] 2.9 Surowce, warsztat i stragan: monety i materiały zbierane w runie trafiają do zapisu; w scenie Camp (baza) warsztat ulepsza karty, a stragan pozwala kupić przedmioty; wszystko w danych JSON (ceny w `items.json`, ulepszenia w `cards.json`), stan w `SaveData`. → W-64, W-65, W-66, W-42
- [ ] 2.10 Ekran startowy: scena Menu z przyciskami „Graj”, „Baza”, „Ustawienia” (głośność, wybór głosu, reset postępu z potwierdzeniem) i ekranem „Dotknij, aby zacząć” przed dźwiękiem; menu po polsku, przyciski min. 44×44 pt, układ poziomy i pionowy. → W-67, W-31

## Uzupełnienia po przeglądzie dokumentacji (2026-12-21)

Luki znalezione przy spisywaniu `docs/`. Kolejność to propozycja.

- [x] 2.11 Tura wroga: przycisk „Koniec tury”, atak wroga przez tarczę na serca, zerowanie tarczy, zapowiedź akcji nad wrogiem, lista akcji w `enemies.json`; pudło zabiera 1 punkt ciosu. Logika w `src/systems/combat.ts` z testami. → W-12, W-13, W-14, W-15, W-19 (balans W-18 do sprawdzenia w grze)
- [x] 2.12 Wymowa słowa w okienku odpowiedzi: przycisk głośnika (normalnie i wolno), działa offline. → W-24
- [ ] 2.13 Więcej rodzajów pytań w walce: powtórka rozdziałów 0–2 obok rozdziału 3 oraz EN→PL i „uzupełnij zdanie”. → W-22, W-23
- [ ] 2.14 Migracja zapisu: zmiana wersji `SaveData` przenosi stare dane zamiast je kasować, z testem (przed 2.9). → W-42
- [ ] 2.15 Sprawdzenie układu na iPhonie w poziomie i na iPadzie (robi Michał; agent poprawia zgłoszone usterki i dopisuje je do `docs/UI.md`). → W-51
- [ ] 2.16 Przycisk „Koniec tury” w `layout.ts` i w teście układu (dziś liczony w scenie). → W-12

## Nowe wymagania

- [x] 2.17 Przechwałki wroga po udanym ciosie: pole `tauntLinesPl` (8 kwestii z tagiem emocji) dla każdego wroga w `enemies.json`, walidacja w `parseEnemies`, losowanie bez powtórki, odtwarzanie w turze wroga po utracie serca, grupa `taunt` w `scripts/generate-voices.mjs` i w `voices.ts`. Nagrania uruchamia Michał (`npm run voices`). → W-76
- [x] 2.18 Przechwałka wroga przy pudle: po złej odpowiedzi przy zagrywaniu karty wróg mówi kwestię z `tauntLinesPl` (wspólna pamięć ostatniej kwestii z turą wroga), bez blokowania gry; nowa kwestia ucina poprzednią; test w `tests/`. → W-77
- [x] 2.19 Poprawka: po pudle na ostatniej karcie (albo po szybkim „Koniec tury”) wróg mówi tylko kwestię z pudła, do końca; tura wroga czeka na nią (najwyżej ok. 3 s) i pomija swoją przechwałkę; test w `tests/`. → W-78
- [x] 2.20 Język wrogów w ustawieniach: `enemyCryLang` i `enemyLineLang` w `settings.ts` (domyślnie `'pl'`), `hitLinesEn` i `tauntLinesEn` w `enemies.json`, wybór wersji w `voices.ts`, nagrania brakujących wersji w `scripts/generate-voices.mjs` bez zmiany nazw istniejących plików; testy 4 kombinacji. Nagrania uruchamia Michał (`npm run voices`). → W-79
- [x] 2.21 Okienko „Ustawienia”: zębatka na ekranie głównym, 4 przełączniki (dźwięk, dymki, język okrzyków, język kwestii), zapis w `localStorage` pod `english-quest/settings` przez `settings.ts` (także wyciszenie z walki), odporność na zły zapis, testy. → W-80, W-31
- [x] 2.22 Licznik „Do pokonania: N” na pasku górnym walki: liczba z kolejki wrogów runy w `src/systems/` z testem, mignięcie po pokonaniu wroga, test układu. → W-81
- [x] 2.23 Angielskie teksty kart i nazwy wrogów: `cardLang` w `settings.ts`, wiersz „Karty i wrogowie” w okienku ustawień, `nameEn` w `deck.json` i `enemies.json`, angielskie wersje tekstów kart, frakcji i efektów w `texts.json`, test kompletności tłumaczeń. → W-83
- [x] 2.24 Wyjście z walki: przycisk na pasku górnym, okienko „Zostań” / „Wyjdź”, powrót do sceny Menu z zatrzymaniem dźwięków, przerwana runa bez wpływu na rekordy; test układu. → W-84
- [x] 2.25 Uderz albo ryzykuj, logika: 1–3 słowa na kartę, siła x1–x3, pudło przy ryzyku, KRYTYK +1, seria bez mnożnika, kolejka pomylonych słów, nowe życie wrogów w `enemies.json`; tylko `src/systems/` i dane, z testami; stare testy combo i KRYTYKA dostosowane do nowych zasad. → W-85, W-86
- [x] 2.26 Uderz albo ryzykuj, ekran: okienko z wyborem „Uderz” / „Ryzykuj” i podglądem działania, kropki słów, para słów z wymową po pudle, jedna animacja i jedna kwestia wroga po karcie, „Seria: N” na pasku, podpowiedź w pierwszej walce (W-41); test układu. Wdrażać razem z 2.25, żeby na `main` nie trafiła połowa zmiany. → W-85, W-87
- [ ] 2.27 Poziomy i różne rundy, logika: `src/systems/run.ts` (skalowanie, kolejność, cechy, drużyny), `SaveData` w wersji 3 z migracją, testy. → W-88, W-89, W-42
- [ ] 2.28 Tablica spraw i wybór drużyny, cechy przy imieniu wroga; test układu. → W-88, W-89, W-90
- [ ] 2.29 Sceny historii: `story.json` z `docs/HISTORIA.md`, dymki przed rundą i po niej, głośnik i tłumaczenie zdań. → W-90
- [ ] 2.30 Akta i wskazanie szefa przed sprawą 10. → W-91
