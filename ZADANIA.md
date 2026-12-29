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
- [x] 1.9 Śmieszny efekt trafienia wroga: po poprawnym ciosie wróg się trzęsie i mruga, wylatują gwiazdki, pojawia się komiczny wykrzyknik („BUM!”, „ŁUP!”) i pasujący dźwięk; mocniejszy efekt przy ciosie specjalnym. → W-32

## Etap 2: prawdziwa runda

- [x] 2.1 Test głosów Seed-TTS: osobny skrypt sprawdza kilka głosów z Seed-TTS (Volcengine) na próbce słówek z `words.json`, zapisuje próbki w `public/assets/voice/test/`; Michał odsłuchuje i wybiera głos narratora i głosy wrogów; wybór zapisany w pliku konfiguracyjnym nagrań. → W-30
- [x] 2.2 Generator nagrań: skrypt czyta `words.json` i `sentences.json`, generuje przez Seed-TTS pliki mp3 dla każdego słówka i zdania (osobno wolno i normalnie), pomija pliki już istniejące i zapisuje listę nagrań w `src/data/voice.json` (mapowanie `id` → plik). Skrypt uruchamiany ręcznie, nie w grze. → W-30, W-72
- [x] 2.3 Głosy w grze: zamiast `speechSynthesis` gra odtwarza pliki mp3 z `voice.json`; przycisk głośnika ma dwa tryby (normalnie/wolno), działa też offline z cache PWA; awaryjnie dalej Web Speech API, gdy pliku brak. → W-30, W-31
- [x] 2.4 Talia kart i combo: gracz ma talię kart akcji (np. „Podwójny cios”, „Tarcza”, „Podpowiedź 50/50”) w `cards.json`; dobiera karty między walkami, zagrywa jedną na turę, a seria poprawnych odpowiedzi odblokowuje mocniejsze karty (combo z licznikiem widocznym na ekranie). → W-3–W-11, W-20, W-21, W-40, W-41

## Uzupełnienia po przeglądzie dokumentacji (2026-12-21)

Luki znalezione przy spisywaniu `docs/`. Kolejność to propozycja.

- [x] 2.11 Tura wroga: przycisk „Koniec tury”, atak wroga przez tarczę na serca, zerowanie tarczy, zapowiedź akcji nad wrogiem, lista akcji w `enemies.json`; pudło zabiera 1 punkt ciosu. Logika w `src/systems/combat.ts` z testami. → W-12, W-13, W-14, W-15, W-19 (balans W-18 do sprawdzenia w grze)
- [x] 2.12 Wymowa słowa w okienku odpowiedzi: przycisk głośnika (normalnie i wolno), działa offline. → W-24
- [ ] 2.13 Więcej rodzajów pytań w walce: EN→PL i „uzupełnij zdanie” (powtórka rozdziałów jest w 2.48). → W-23
- [ ] 2.15 Sprawdzenie układu na iPhonie w poziomie i na iPadzie (robi Michał; agent poprawia zgłoszone usterki i dopisuje je do `docs/UI.md`). → W-51
- [ ] 2.16 Przycisk „Koniec tury” w `layout.ts` i w teście układu (dziś liczony w scenie). → W-12

## Mini gry (decyzja 2026-12-22)

Zadania 1.7, 1.8, 2.5–2.10, 2.29 i 2.30 usunięte razem z wycofanymi wymaganiami; 2.14 weszło do 2.32.
Kolejne mini gry (W-98–W-102, boss W-63) dostaną zadania po teście kopalni z graczem.

- [x] 2.32 Kopalnia i stopnie słówek, logika: `src/systems/mine.ts`, stopnie słówek, rekord, przystanki, medale, pole `plural` w `words.json`, nowa wersja `SaveData` z migracją starego zapisu; tylko `src/systems/` i dane, z testami. → W-94, W-95, W-96, W-42
- [x] 2.33 Kopalnia, ekrany: ekran wyboru z `MenuScene`, scena kopalni, wybór startu windy, podsumowanie wyprawy, pasek krainy; test układu. → W-94, W-95, W-96, W-97
- [ ] 2.27 Arena, logika poziomów i różnych rund: `src/systems/run.ts` (skalowanie, kolejność, cechy, drużyny), zapis odblokowanego poziomu, testy. Po 2.33. → W-88, W-89
- [ ] 2.28 Arena, ekrany: wybór poziomu i drużyny przed walką, cechy przy imieniu wroga; test układu. → W-88, W-89

## Porządki w kodzie (W-103)

Kolejność prac: 2.34 → 2.32 → 2.33 → test kopalni z graczem → 2.35 → 2.36 → 2.27 → 2.28.
Każde zadanie robisz na osobnej gałęzi `porzadki/<numer>` (np. `porzadki/2.34`): commit, push gałęzi
i koniec. Nie scalaj jej do `main`; najpierw Claude porównuje zrzuty ekranu sprzed zmiany i po niej.
Przenoś działający kod, nie pisz go od nowa. Jeden wydzielony plik = jeden commit.

- [x] 2.34 Wspólne klocki dla walki i kopalni. Najpierw osobny commit z poprawką K-9 (wylatujące napisy przez `popupLabel`, z testem). Potem wydziel: `src/systems/gameData.ts` (jedno miejsce wczytania i sprawdzenia danych z `src/data/`, słowa bieżącego rozdziału; dziś powtórzone w `BootScene` i `BattleScene`), `src/ui/sfxPlayer.ts` (`playSfx`), `src/ui/modalPanel.ts` (przyciemnione tło blokujące dotyk i ramka; użyj w okienku pytania, wyjścia, ustawień i „Talia”, z zachowaniem ich obecnych kolorów, rozmiarów i głębokości), `src/ui/wordPairReveal.ts` (odczekanie min. 2 s i końca wymowy pary słów, z `beginMissFlow`). → W-103
- [x] 2.35 Podział walki, część 1. Wydziel z `BattleScene.ts`: `src/ui/enemyVoicePlayer.ts` (nagrania, awaryjna mowa, ucinanie poprzedniej kwestii, dymek), `src/ui/questionModal.ts` (okienko pytania z kropkami, wymową, wyborem „Uderz”/„Ryzykuj” i jego układem), `src/ui/exitConfirm.ts` (okienko wyjścia). Kolejność tury i czekanie na koniec kwestii (W-76–W-78, W-87) zostają bez zmian. → W-103
- [x] 2.36 Podział walki, część 2. Wydziel z `BattleScene.ts`: `src/ui/battleAnimations.ts` (cios, trafienie bohatera, wylatujące napisy, dobieranie, tasowanie, odrzucanie) i `src/ui/battleTutorial.ts` (podpowiedzi W-41). Połącz powtórzony kod zagrania karty z `playCorrectCard` i `finishMissFlow` w jedną metodę. Zamknij K-1 i popraw opis plików w `docs/PRZEWODNIK-PO-KODZIE.md`. → W-103

### Drobne poprawki wyglądu

Można zrobić w dowolnej chwili po scaleniu 2.34, na osobnej gałęzi `poprawki/2.37`; nie blokuje kopalni.

- [x] 2.37 Dwie poprawki, każda w osobnym commicie. (1) Okno „Talia”: nazwy kart nachodzą na siebie (np. „Podwójny atak”, „Uderzenie” i „Zasłona” obok siebie). Nazwa ma się mieścić w szerokości swojej miniatury: czcionka VT323 (min. rozmiar z `docs/UI.md`), najwyżej 2 linie, pod obrazkiem; w razie potrzeby większe miniatury, bo miejsca jest dużo. Sprawdź najdłuższe nazwy z `deck.json` po polsku i po angielsku. (2) Odmiana przy 5 i więcej: „+6 tarcz”, „+5 serc”, „+5 kart”, „+5 ciosów” zamiast „+6 tarcze” itd., a przy 22–24 znowu „tarcze”. Popraw `popupLabel` i `effectLabel` w `cardText.ts`, korzystając z tej samej reguły co podgląd „Uderz”/„Ryzykuj” (`pluralKey` w `cardChoice.ts`; przenieś ją do wspólnego miejsca, nie kopiuj). Nowe formy w `texts.json` po polsku i angielsku, test dla 1, 2, 5, 12 i 22. Dopisz zmianę okna „Talia” do dziennika w `docs/UI.md`. → W-51, W-83, W-92
- [x] 2.38 Mapa wyspy na ekranie wyboru i nowa grafika kopalni (W-104, W-105), poprawione pole dotyku skał i pól gier. Zrobione przez Claude.

## Kopalnia przed testem z graczem

Kolejność: 2.39 → 2.40 → 2.42 → 2.43 → 2.44 → 2.41, każde na osobnej gałęzi od najnowszego `main`: `kopalnia/<nr>`, a dla 2.42 i 2.43 `ekrany/<nr>`. Potem 2.27 i 2.28.

- [x] 2.39 Samouczek kopalni „Jak grać?”: nowy plik `src/ui/mineTutorial.ts` (okienko z 5 stronami), układ w `mineLayout.ts`, przycisk „?” na pasku i „Jak grać?” w okienku przystanków, pole `mineTutorialSeen` w `save.ts`, teksty z tabeli w UI.md 5.3 w `texts.json`, testy. Otwarcie w czasie wyprawy nie może zmienić jej stanu ani czasu lampy. → W-106
- [x] 2.40 Dźwięk młota: `hit` i `hitDull` w `tools/make-sfx.mjs` (potem `npm run sfx`; istniejące pliki WAV mają zostać bez zmian), `sfx.ts`, CREDITS.md, kolejność dźwięków i mowy w `MineScene.ts`, zamach kilofa także przy złej skale, testy (w `tests/sfx.test.ts` lista ma teraz 10 dźwięków). → W-107
- [x] 2.41 Inny wygląd każdego poziomu: komory z gotowego `src/data/mineRooms.json` (nie zmieniaj rysunków), wczytanie przez `gameData.ts` ze sprawdzeniem danych, malowanie w `mineArt.ts`, ustawienie w `src/ui/mineBackdrop.ts`, numer poziomu w szumie ściany i skał, zjazd 300 ms po dobrej skale, testy. → W-108

### Ekran główny i postępy

- [x] 2.42 Jeden ekran główny: `BootScene` tylko wczytuje pliki i sama uruchamia `Menu`; w `MenuScene` tytuł na pasku górnym i wersja na dole; miejsce na nie w `menuLayout.ts`; `unlockSpeech()` przy pierwszym dotknięciu mapy, raz po wczytaniu strony. Usuń nieużywany kod i tekst `boot.tap`. Testy układu. Popraw opis scen w `docs/PRZEWODNIK-PO-KODZIE.md`, AGENTS.md i GDD.md. Układ: UI.md rozdział 5. → W-109
- [x] 2.43 Ekran „Postępy”. Najpierw osobny commit: pole `days` w `save.ts` i zliczanie dobrych odpowiedzi w `BattleScene.ts` i `MineScene.ts` (w kopalni także zdania, które nie mają `wordId`, więc dziś nic nie zapisują). Potem nowe pliki `src/systems/stats.ts` (podpowiedź do słowa, dni tygodnia, przycinanie), `src/systems/statsLayout.ts`, `src/scenes/StatsScene.ts`, przycisk „Postępy” na mapie, teksty i testy. Układ i teksty: UI.md rozdziały 5 i 5.4. Po 2.42. → W-110

### Warsztat

- [x] 2.44 Warsztat przy kopalni, gałąź `kopalnia/2.44`, po scaleniu 2.43. Dwa commity. **(1) Logika:** ceny i poziomy w `mine.json` i `types.ts`, nowy plik `src/systems/workshop.ts` (zakup, powód blokady, liczby kopalni po ulepszeniach), `orePercent` w `oreForLevel`, zapis, testy. Symulacja celności 70/85/95% daje pierwszy zakup po ok. 4, 2 i 1 wyprawie, a komplet po ok. 34, 12 i 7. **(2) Ekran:** okienko warsztatu, przyciski w okienku przystanków i podsumowaniu, kolor kilofa, do 5 rys. W `MineScene.ts` i samouczku zamień `MINE_DATA` na liczby po ulepszeniach wszędzie, gdzie chodzi o rudę, pęknięcia i lampę. Po otwarciu okienka wywołaj jego układ, nie tylko przy zmianie rozmiaru ekranu. → W-111

### Grafika

- [x] 2.46 Całe drzewa na mapie głównej, gałąź `grafika/2.46`. Układ z gotowego `src/data/worldTrees.json` (nie zmieniaj pozycji) zamiast listy `TREES` w `worldMapArt.ts`; typ w `types.ts`, wczytanie przez `gameData.ts` ze sprawdzeniem rodzaju. `WorldTile` dostaje opcjonalne pola na pierwszy wiersz i liczbę wierszy kafelka, a `drawImage` w `src/ui/worldMap.ts` z nich korzysta (bez nich rysuje cały kafelek). Części drzew: tabela w UI.md 5.1. Test w `tests/artwork.test.ts`: każde drzewo ma koronę i pień oraz stoi w dozwolonym miejscu (warunki w W-113). → W-113
- [x] 2.47 Arena w środku, gałąź `grafika/2.47`, dwa commity. **(1) Tło areny:** gotowy rysunek `src/data/arenaArt.json` (nie zmieniaj go i nie otwieraj w całości, wystarczy początek do `crowd`), wczytanie przez `gameData.ts` ze sprawdzeniem danych, typ w `types.ts`, malowanie bez Phasera w nowym `src/systems/arenaArt.ts` (`PixelBuffer`), obiekty w nowym `src/ui/arenaBackdrop.ts` (wzór: `mineBackdrop.ts`, `ensureArtTexture`). `BattleScene` tworzy tło przed bohaterem i układa je w `layout()` z `layoutBattle`, wysokością ekranu i informacją, czy trwa nagroda albo koniec runy. Wygląd: UI.md 3.4. → W-114. **(2) Podpowiedź:** `tutorial.maybeStart()` dopiero po animacji dobierania kart. → W-115

## Rozdziały gry

Kolejność: 2.48 → 2.49 → 2.50. Zrobione razem w jednym pull requeście.

- [x] 2.48 Rozdziały, logika bez nowych ekranów, dwa commity. **(1)** Pole `chapter` w `settings.ts`, funkcje słówek i zdań według rozdziału w `gameData.ts` zamiast stałych, wspólne losowanie 3:1 dla `BattleScene.ts` i `mine.ts`, pole `thing` w `types.ts`, poziomy 6–10, długie napisy. → W-116 (zapis), W-117. **(2)** Postęp kopalni osobno dla rozdziałów, migracja zapisu, warunek warsztatu. → W-118. Bez wyboru na ekranie gra dalej jest w rozdziale 3, ale dochodzą powtórki z rozdziałów 0–2.
- [x] 2.49 Wybór rozdziału: przycisk na górnym pasku w `menuLayout.ts` i `MenuScene.ts`, okienko `src/ui/chapterPicker.ts` (`ModalPanel`) z układem w `src/systems/chapterLayout.ts`, nazwy w `texts.json`, testy. Po 2.48. → W-116
- [x] 2.50 „Postępy” według rozdziału: strzałki, strony, kafelki z 2 liniami w `statsLayout.ts` i `StatsScene.ts`, potem 10 nowych słówek w `words.json` (popraw listę `plural` w `tests/data.test.ts`), testy. Po 2.49. → W-119
- [x] 2.51 Poprawki po próbie: nazwy zestawów zamiast numerów rozdziałów, czekanie na koniec wymowy (`src/ui/speakThen.ts`), kupione ulepszenia w czasie wyprawy (`src/ui/mineUpgradeBadges.ts`), rysy obok siebie. Zrobione przez Claude. → W-116, W-120
- [x] 2.52 Słówka z `docs/SLOWNICTWO.md` w `words.json` (57 nowych) i test zgodności obu list. Zrobione przez Claude. → W-121
- [x] 2.53 Animowana lekcja this / that / these / those (`src/systems/grammarLesson.ts`, `src/ui/grammarLesson.ts`). Zrobione przez Claude. → W-122

## Kuźnia

Zadania 2.54–2.60 zrobił Claude na prośbę Michała (2026-12-24), wszystko w jednym pull requeście.
2.61 dopiero po próbie z graczem. Dane i rysunki są gotowe: `src/data/forge.json`, `src/data/forgeSentences.json`, `public/assets/forge/`.
Nie zmieniaj ich i nie otwieraj `forgeSentences.json` w całości, wystarczy początek.

- [x] 2.54 Kucie, logika bez ekranu: typy, wczytanie obu plików w `gameData.ts` ze sprawdzeniem danych, nowy `src/systems/forge.ts` (wybór zdań, płytki, dobra kolejność, żużel, ciepło, miech, hartowanie, wynik kucia), testy. Czas i losowanie podawane z zewnątrz. → W-123–W-127
- [x] 2.55 Album, rozbudowa i zapis, logika, dwa commity. **(1)** `cardWithQuality`, odkrywanie kart, zakup jakości, stojak, medal, wspólna część warsztatów z `workshop.ts`. → W-128–W-130. **(2)** pole `forge` w zapisie, powtórki, gra `forge` w `GAME_IDS`. → W-131
- [x] 2.56 Ekran kucia: `src/scenes/ForgeScene.ts` (zarejestruj scenę), układ w `src/systems/forgeLayout.ts`, tło w `src/ui/forgeBackdrop.ts`, kucie i hartowanie w `src/ui/forgeWorkView.ts`, wynik w `src/ui/forgeResultView.ts`, teksty, testy układu 960, 1168 i 1280 px. Najdłuższe zdanie ma 7 słów. Wygląd: UI.md 5.7. → W-101, W-123–W-127
- [x] 2.57 Album i rozbudowa, ekrany: `src/ui/forgeAlbumView.ts` jako pierwszy ekran kuźni, stojak, okienko rozbudowy na wspólnym `src/ui/upgradePanel.ts`, testy układu. Po otwarciu okienka wywołaj jego układ. → W-128–W-130
- [x] 2.58 Karty z kuźni na arenie: talia ze stojakiem w `deck.ts` i `BattleScene.ts`, jakość kart z nagrody, kolor ramki w `cardView.ts`, testy. → W-129
- [x] 2.59 Kuźnia na mapie i w „Postępach”: liczby i lista drzew z UI.md 5.8, wpis w `games.json`, pole kuźni w `MenuScene.ts`, album i medal w `StatsScene.ts`, testy. → W-131, W-133
- [x] 2.60 Samouczek i dźwięki: strony z UI.md 5.7 na wspólnym kodzie z samouczkiem kopalni, `bellows` i `quench` w `tools/make-sfx.mjs` (istniejące WAV bez zmian), CREDITS.md, testy. → W-132
- [ ] 2.61 Zamówienia. Najpierw Michał i Claude dopisują szczegóły po próbie. → W-134

## Osiągnięcia

Zrobił Claude na prośbę Michała (2026-12-24), wszystko w jednym pull requeście.

- [x] 2.62 Logika i zapis: `src/data/achievements.json`, `src/systems/achievements.ts`, pole `achievements` w `save.ts`, testy. → W-135
- [x] 2.63 Ekran `AchievementsScene.ts` z układem w `achievementsLayout.ts` i przycisk w `StatsScene.ts`. → W-136
- [x] 2.64 Komunikat `src/ui/achievementBanner.ts` na podsumowaniu areny, kopalni i kuźni. → W-137

## Przystań

Zrobił Claude na prośbę Michała (2026-12-24), wszystko w jednym pull requeście.

- [x] 2.65 Dane i logika: `src/data/harbour.json`, `src/data/harbourSentences.json`, `src/systems/harbour*.ts`, pola `harbour` i `coins` w `save.ts`, testy. → W-99, W-138, W-139, W-142
- [x] 2.66 Ekrany: `HarbourScene.ts` z widokami `src/ui/harbour*.ts`, szopa na wspólnym `upgradePanel.ts`, samouczek, dźwięk `splash`. → W-99, W-138–W-143
- [x] 2.67 Przesuwana mapa z czwartą grą: `menuLayout.ts`, `MenuScene.ts`, `worldMap.ts`, `worldMapArt.ts`. → W-144
- [x] 2.68 Zupa na arenie, kanapka w kopalni, „Album ryb” w „Postępach”. → W-139, W-141

## Bazar

Zrobił Claude na prośbę Michała (2026-12-24), wszystko w jednym pull requeście.

- [x] 2.69 Dane i logika: `src/data/bazaar.json`, `src/systems/bazaar*.ts`, pola `bazaar` i `bazaarTutorialSeen` w `save.ts`, testy. → W-100, W-145–W-149
- [x] 2.70 Ekrany: `BazaarScene.ts` z widokami `src/ui/bazaar*.ts`, rysunki 54 towarów w `bazaarArt.ts`, rozbudowa na wspólnym `upgradePanel.ts`, samouczek. → W-100, W-145–W-149
- [x] 2.71 Bazar na mapie i w „Postępach”: `worldMapArt.ts`, `worldMap.ts`, `MenuScene.ts`, `StatsScene.ts`. → W-147, W-150
- [x] 2.72 Poprawka: głos na iPhonie po przesunięciu mapy, `installSpeechUnlock` w `speech.ts`. → W-151
- [x] 2.73 Poprawka: złowiona ryba ma ten sam kształt co wybrany cień, `drawShoal` w `harbour.ts`. → W-152
- [x] 2.81 Czytelny poranek: jedna rzecz dla każdego klienta, `packStall` i `pickGood` w `bazaar.ts`, okienka na karteczkach. → W-159

## Muzyka

Zrobił Claude na prośbę Michała (2026-12-25).

- [x] 2.74 Muzyka na ekranie głównym: `tools/make-music.mjs`, `music.ts`, `menuMusic.ts`, wiersz „Muzyka” w ustawieniach, testy. → W-153
- [x] 2.75 Głośność muzyki w ustawieniach: `musicLevel` w `settings.ts`, `musicGain` w `music.ts`, „-” i „+” w `SettingsOverlay.ts`, testy. → W-154
- [x] 2.80 Napis „Dotknij, aby zacząć” na mapie: `startPrompt.ts`, `MenuScene.ts`. → W-158
- [x] 2.86 Poprawka: muzyka od razu z głośnością z ustawień, `menuMusic.ts`, test. → W-164
- [x] 2.88 Tytuł „WordHill” i nowa ikona: `texts.json`, `index.html`, `vite.config.ts`, `menuLayout.ts`, `tools/make-icons.mjs`. → W-166

## Kuźnia bez stojaka

Zrobił Claude na prośbę Michała (2026-12-25).

- [x] 2.82 Usunięcie stojaka, jakość kart w talii startowej, zwrot rudy ze starego zapisu, testy: `forgeAlbum.ts`, `deck.ts`, `save.ts`, `forgeAlbumView.ts`. → W-160
- [x] 2.83 Wykute karty same w talii: `arenaDeck` w `forgeAlbum.ts`, `BattleScene.ts`, napis „w talii” w albumie, testy. → W-161
- [x] 2.84 Jeden próg kucia i napisy „na czas”: `forge.json`, `texts.json`, testy. → W-162

## Szkoła

Zrobił Claude na prośbę Michała (2026-12-25).

- [x] 2.76 Szkoła na mapie, ekran lekcji, gwiazdki i 4 lekcje: `SchoolScene.ts`, `school.ts`, `schoolLayout.ts`, `lessons.json`, `grammarLesson.ts`. → W-155, W-156, W-157
- [x] 2.77 Lekcje, etap 2: am / is / are, mam i nie mam, he plays, co robi teraz. → W-156
- [x] 2.78 Lekcje, etap 3: a / an, czyje to, some / any, do i does. → W-156
- [x] 2.79 Lekcje, etap 4: zrób to, kto / co / gdzie, in / on / at, teraz czy zwykle. → W-156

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
- [x] 2.31 Gra w dwóch językach: `src/systems/i18n.ts` z `SUPPORTED_LANGS`, dane na mapach językowych, ustawienie „Język gry” (`uiLang`), angielskie wersje wszystkich napisów, test kompletności tłumaczeń, bez ponownego nagrywania istniejących głosów. → W-92, W-93

## Luka w zdaniu

Zrobił Claude na prośbę Michała (2026-12-25).

- [x] 2.85 Tyle podkreśleń, ile znaków ma wyraz: `gap.ts`, `MineScene.ts`, `forgeWorkView.ts`, `grammarLesson.ts`, testy. → W-163

## Drobne poprawki

Zrobił Claude na prośbę Michała (2026-12-25).

- [x] 2.87 Jeden grzyb na obrazku w lekcjach: `lessonTextures.ts`, `grammarLesson.ts`. → W-165
- [x] 2.89 Czekuś, losowy gość na mapie, arenie i w przystani: `visitor.ts`, `visitorArt.ts`, `visitor.json`. → W-167
- [x] 2.90 Nagrody i czapki za spotkania z Czekusiem: `visitor.ts`, `visitorArt.ts`, `visitor.json`. → W-168
- [x] 2.91 Czekuś w kopalni, kuźni, na bazarze i w Szkole: `visitorPeek.ts`, `visitor.json`. → W-169
- [x] 2.92 Nagrany głos Czekusia: `generate-voices.mjs`, `voiceFilePlayer.ts`, `visitor.ts`. → W-170
- [x] 2.93 Czekuś czeka na listę nagrań zamiast od razu mówić syntezatorem: `visitor.ts`, `visitorPeek.ts`. → W-170
- [x] 2.94 Czekuś pojawia się częściej: `visitor.json`. → W-171
- [x] 2.95 Czekuś bez syntezatora, nagrania pobierane z góry: `visitor.ts`, `visitorPeek.ts`. → W-172
- [x] 2.99 Zdobycze Czekusia: `TrophiesScene.ts`, `visitorTrophies.ts`, `visitorTrophyArt.ts`, przycisk w „Postępach”. → W-174
- [x] 2.100 Taniec Czekusia po udanej grze: `visitorDance.ts`, `visitorDanceArt.ts`, `dance.wav`. → W-175
- [x] 2.101 Czekuś na haczyku i w kolejce: `HarbourScene.ts`, `BazaarScene.ts`, `visitorVoice.ts`, `visitor.json`. → W-176, W-177
- [x] 2.103 Czekuś w windzie i drzemka na mapie: `visitorLift.ts`, `visitorNap.ts`, `visitorBubble.ts`, `MineScene.ts`, `MenuScene.ts`, `visitor.json`. → W-179, W-180
- [x] 2.104 Wróg ucieka przed Czekusiem i karta z Czekusiem: `battle.ts`, `visitorScare.ts`, `forgeJokeView.ts`, `BattleScene.ts`, `ForgeScene.ts`, `visitor.json`. → W-181, W-182

## Porządki w kodzie, druga część (W-173)

Robi Claude na prośbę Michała (2026-12-26). Gra działa tak samo jak przedtem.

- [x] 2.96 Drobiazgi: usunięte nieużywane fragmenty, jedne marginesy telefonu, `gameFrame.ts`, `timing.ts`, `validate.ts`, aktualny przewodnik po kodzie. → W-173
- [x] 2.97 Wspólna baza kuźni, przystani i bazaru; zapis odpowiedzi gracza w jednym miejscu dla pięciu gier: `MiniGameScene.ts`, `answers.ts`. → W-173
- [x] 2.98 Kopalnia w mniejszych plikach (`mineLamp.ts`, `mineReveal.ts`, `ui/mineRock.ts`, `ui/mineCracks.ts`, `ui/mineLampBar.ts`, `ui/mine*Panel.ts`), testy działania zamiast testów szukających tekstu w kodzie: `tests/mineScene.test.ts`. → W-173

## Lampa w kopalni

- [x] 2.102 Dwa nowe poziomy lampy: `mine.json`, `workshopArt.json`, `workshopArt.ts`, `achievements.json`. → W-178

## Lekcje tylko w Szkole

- [x] 2.105 Kopalnia nie otwiera sama lekcji gramatyki: `MineScene.ts`, `save.ts`. → W-183
- [x] 2.106 Klucze do mini gier: `gameKeys.ts`, `padlock.ts`, `MenuScene.ts`, `SchoolScene.ts`, `games.json`. → W-184
- [x] 2.107 Podwójna nagroda w pierwszej grze: `gameKeys.ts`, `keyBonusToast.ts`, sceny czterech gier. → W-185
- [x] 2.108 Zapowiedź przed lekcją z mapy i samo „Gotowe” po zdobyciu klucza: `MenuScene.ts`, `exitConfirm.ts`, `grammarLesson.ts`, `padlock.ts`. → W-186
- [x] 2.110 Pytania tylko z gramatyki ukończonych lekcji: `school.ts`, `mine.ts`, `harbour.ts`, `gameKeys.ts`, `forgeSentences.json`, `games.json`. → W-188
- [x] 2.111 Dopisek o nowych zdaniach po lekcji: `gameKeys.ts`, `gameCard.ts`, `MenuScene.ts`, `texts.json`. → W-189

## Poprawki interfejsu

- [x] 2.109 Pytanie przed powrotem windą z kopalni: `MineScene.ts`, `exitConfirm.ts`, `texts.json`. → W-187
- [x] 2.112 Przyciski areny jak w innych grach: `layout.ts`, `BattleScene.ts`, `icons.ts`. → W-190
- [x] 2.113 Karty na stole areny bez nachodzących napisów: `tableLayout.ts`, `tableArea.ts`, `cardMiniature.ts`. → W-191

## Statystyki gry

Zrobił Claude na prośbę Michała (2026-12-27).

- [x] 2.114 Licznik gry na urządzeniu: `playLog.ts`, `gameScenes.ts`, `playClock.ts`, sceny gier, `MenuScene.ts`. → W-192, W-71
- [x] 2.115 Okienko „Statystyki gry” z „Kopiuj”: `playReport.ts`, `playStatsLayout.ts`, `playStatsPanel.ts`, `SettingsOverlay.ts`. → W-193

## Wielka ryba zestawu

Zrobił Claude na prośbę Michała (2026-12-27).

- [x] 2.116 Wielka ryba: `legends.json`, `legends.ts`, `legendArt.ts`, zapis, pas na pomoście, napis na mapie. → W-194
- [x] 2.117 Wielki połów, pożegnanie i pocztówka: `harbourLegendViews.ts`, `HarbourScene.ts`. → W-195

## Złota żyła

- [x] 2.118 Uderzenie w złotą żyłę: `mineStrike.ts`, `mineStrikePanel.ts`, `MineScene.ts`. → W-196
- [x] 2.119 Zguby Czekusia, 7 na zestaw: `finds.json`, `findsData.ts`, `visitorFinds.ts`, `findArt.ts`, `TrophiesScene.ts`, `chapterPicker.ts`. → W-197
- [x] 2.120 Wyraźne znalezienie zguby: `mineFindView.ts`, `mineStrikePanel.ts`, `timing.ts`. → W-198
- [x] 2.121 Wprowadzenie z Czekusiem: `intro.json`, `intro.ts`, `introTour.ts`, `MenuScene.ts`, „Jak grać?” w `SettingsOverlay.ts`, `introSeen` w `save.ts`. → W-199
- [x] 2.122 Prośby Czekusia na mapie: `meals.json`, `visitorMeals.ts`, `visitorRequest.ts`, `visitor.ts`, `MenuScene.ts`. → W-200
- [x] 2.123 Karmienie po udanej grze: `visitorMealSave.ts`, `visitorMeal.ts`, `topToast.ts`, sceny gier. → W-201

## Magiczne ziemniaki

Zrobił Claude na prośbę Michała (2026-12-28).

- [x] 2.124 Ziemniak na początku lekcji i rozmowa z Czekusiem: `potatoes.json`, `potatoes.ts`, `potatoStage.ts`, `grammarLesson.ts`, `make-potatoes.py`. → W-202
- [x] 2.125 Kartki, złote i tajna: `potatoes.ts`, `grammarLesson.ts`, `SchoolScene.ts`. → W-203
- [x] 2.126 Album w „Postępach”: `PotatoesScene.ts`, `potatoesLayout.ts`, `StatsScene.ts`. → W-204
- [x] 2.127 Głos ziemniaków: `lineVoice.ts`, `generate-voices.mjs`, 67 nagrań. → W-205

## Gwiazdki w Szkole

Zrobił Claude na prośbę Michała (2026-12-29).

- [x] 2.128 Gwiazdka tylko za lekcję bez pomyłki: `school.ts`, `gameKeys.ts`, `potatoes.ts`, `SchoolScene.ts`, `grammarLesson.ts`. → W-206

## Zacznij od nowa

Zrobił Claude na prośbę Michała (2026-12-26).

- [x] 2.45 „Zacznij od nowa”: przycisk w okienku ustawień, okienko potwierdzenia, `resetProgress()` w `save.ts` (ustawienia zostają), powrót na ekran startowy, test, napisy PL i EN. → W-112
