# Przewodnik po kodzie WordHill

Dla kogo: dla Michała, który programował ponad 20 lat temu i chce rozumieć, co pisze Hermes.
Ten plik tłumaczy narzędzia (TypeScript, Vite, Phaser, PWA, Vitest, GitHub Actions),
mapę folderów i to, jak jeden ruch gracza przechodzi przez kod. Zasady gry opisuje
[`GDD.md`](GDD.md), wygląd [`UI.md`](UI.md); tu jest tylko „jak to jest zbudowane”.

Stan opisu: 26.12.2026 (porządki W-173). Gdy kod się zmieni, nazwy funkcji mogą się
przesunąć, ale układ projektu powinien zostać ten sam.

---

## 1. Narzędzia w pigułce (słowniczek 2005 → dziś)

| Dziś | Co to jest | Odpowiednik z dawnych lat |
|---|---|---|
| **Node.js** | JavaScript uruchamiany poza przeglądarką. Tu tylko do narzędzi (build, testy, skrypty). Gra sama działa w przeglądarce. | Jak `java` / `perl` w konsoli do skryptów budujących |
| **npm** + `package.json` | Menedżer pakietów. `package.json` to lista zależności i skrótów poleceń (`scripts`). `package-lock.json` zamraża dokładne wersje. `node_modules/` to pobrane biblioteki (nie w repo). | Maven `pom.xml` / ręczne kopiowanie `.jar` do `lib/` |
| **TypeScript** (`.ts`) | JavaScript z typami. Typy istnieją tylko w czasie kompilacji; przeglądarka dostaje zwykły JS. Tryb `strict` = kompilator czepia się wszystkiego (null, nieużyte zmienne). | Java/C# składniowo, ale wynik to JS |
| **Vite** | Serwer deweloperski + bundler. `npm run dev` serwuje pliki i po zapisie od razu odświeża grę (HMR). `npm run build` skleja wszystko w kilka plików w `dist/`. | Ant/make + lokalny Apache w jednym |
| **Phaser 4** | Silnik gier 2D w przeglądarce. Rysuje na `<canvas>` (WebGL), ma pętlę gry, sceny, animacje (tweeny), dźwięk, dotyk. | Flash/ActionScript, tylko bez wtyczki |
| **PWA** | Strona, którą da się „zainstalować” na ekranie telefonu i która działa offline. Składa się z `manifest.webmanifest` (nazwa, ikony) i **service workera** (skrypt w tle, który trzyma pliki w cache). | Aplikacja z CD, ale aktualizowana z sieci |
| **Vitest** | Testy jednostkowe. Pliki `tests/*.test.ts`, polecenie `npm test`. | JUnit |
| **GitHub Actions** | Serwer CI w chmurze GitHuba. Po każdym pushu na `main` uruchamia testy, build i publikuje grę na GitHub Pages. | CruiseControl/Hudson |
| **GitHub Pages** | Darmowy hosting statycznych plików (HTML/JS/obrazki). Bez backendu. | Konto na serwerze FTP |

Polecenia, które warto znać (w `~/english-quest`):

```
npm ci               # pobierz zależności do node_modules/ (raz, i po zmianie package.json)
npm run dev -- --host  # serwer deweloperski, gra pod http://localhost:5173
npm test             # wszystkie testy Vitest
npm run build        # sprawdzenie typów (tsc) + build do dist/
npm run preview      # podgląd zbudowanej wersji (jak na Pages)
npm run voices       # nagranie głosów wrogów, Czekusia i ziemniaków przez OpenRouter (kosztuje, uruchamiasz ręcznie)
```

---

## 2. Jak to wszystko się uruchamia

```
przeglądarka
  └─ index.html             strona: <div id="game">, czcionki, ekran „Obróć telefon”
       └─ src/main.ts       konfiguracja Phasera, czeka na czcionki, tworzy new Phaser.Game(...)
            ├─ src/pwa.ts   rejestruje service worker (tylko w wersji zbudowanej)
            └─ sceny:
                 BootScene  wczytuje grafiki i dźwięki (na tle w kolorze morza) i sama otwiera Menu
                   └─ MenuScene   ekran główny: mapa wyspy, wybór: Arena (walka) albo Kopalnia
                        ├─ BattleScene   cała walka (walka z wrogami na karcie)
                        ├─ SchoolScene   szkoła, lekcje gramatyki
                        ├─ ForgeScene    kuźnia zdań
                        ├─ BazaarScene   bazar, prośby klientów i ceny
                        ├─ HarbourScene  przystań, słuchanie i łowienie
                        ├─ AchievementsScene  osiągnięcia (z „Postępów”)
                        └─ MineScene     kopalnia słówek
```

**`index.html`** jest prawie pusty. Vite podmienia w nim `<script src="/src/main.ts">`
na zbudowany plik JS.

**`src/main.ts`** ustawia rozdzielczość logiczną 960×540, tryb `Phaser.Scale.EXPAND`
(wysokość zawsze 540, na szerszym ekranie gra się poszerza), `pixelArt: true` (bez rozmywania)
i listę scen. Pierwsza na liście (`BootScene`) startuje automatycznie.

Skąd napis „Dotknij, aby zacząć” na mapie (`src/ui/startPrompt.ts`, W-158)? iPhone i iPad pozwalają włączyć dźwięk i mowę
dopiero w reakcji na dotknięcie. `installSpeechUnlock(window)` z `systems/speech.ts` próbuje w tle
po każdym dotknięciu, aż Safari przyjmie głos (W-151): przesunięcie palcem i długie przytrzymanie
się nie liczą, więc jedna próba nie wystarcza. Muzykę odblokowuje Phaser, a napis pilnuje, żeby
pierwszym stuknięciem nie było pole gry. Gdy muzyka jest wyłączona, napisu nie ma.

---

## 3. Phaser w 10 minut

Wszystko, co potrzebne do czytania kodu tej gry.

### Scena

Scena to jeden „ekran” gry: klasa dziedzicząca po `Phaser.Scene`. Phaser woła jej metody
w ustalonej kolejności:

| Metoda | Kiedy | Co robimy w niej tutaj |
|---|---|---|
| `constructor()` | raz | `super('Battle')` nadaje scenie nazwę |
| `preload()` | przed startem | `this.load.image(...)`, `this.load.audio(...)`: kolejka plików do pobrania |
| `create()` | po wczytaniu plików | tworzymy obiekty na ekranie i stan walki |
| `update(time, delta)` | ~60 razy na sekundę | tylko tam, gdzie coś się rusza albo płynie czas: lampa w kopalni, żelazo w kuźni, cierpliwość na bazarze, hol w przystani. Arena reaguje na same zdarzenia |

Przejścia: `this.scene.start('Battle')` (zamyka bieżącą, włącza inną),
`this.scene.restart()` (od nowa ta sama; tak działa „Jeszcze raz”).

### Obiekty na ekranie (Game Objects)

- `this.add.image(x, y, klucz)`: obrazek z wcześniej wczytanej tekstury. Klucz to nazwa
  nadana w `preload` (np. `HERO_TEXTURE = 'hero-boy'` w `systems/assets.ts`).
- `this.add.text(...)`: napis. W tym projekcie zawsze przez `crispText(...)` z
  `ui/textResolution.ts`, żeby litery były ostre na ekranach Retina.
- `this.add.graphics()`: „płótno” do rysowania prostokątów i linii kodem. Tak powstają
  pasek życia, serca, ikony mieczy i tarcz (bez plików graficznych).
- `this.add.container(...)`: grupa obiektów przesuwana razem (np. jedna karta).
- `.setOrigin(0.5)`: punkt zaczepienia (0.5 = środek). `.setDepth(200)`: co jest na wierzchu.
- `.setInteractive()` + `.on('pointerdown', ...)`: reakcja na dotyk/klik.

### Czas i animacje

- `this.tweens.add({ targets, alpha, x, duration, yoyo, repeat })`: płynna zmiana
  właściwości (mruganie napisu, lot karty do stosu, trzęsienie wroga).
- `this.time.delayedCall(ms, () => ...)`: „zrób to za chwilę”. Zamiast `setTimeout`,
  bo zatrzymuje się razem ze sceną.
- `this.cameras.main.fadeOut(250)`: wygaszenie ekranu przy zmianie sceny.

### Zdarzenia (events)

Phaser jest sterowany zdarzeniami, jak dawne GUI. Przykłady z kodu:
- `this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this)`: obrót telefonu albo
  zmiana okna woła `layout()`, które przelicza pozycje wszystkiego.
- `this.events.once(Phaser.Scenes.Events.SHUTDOWN, ...)`: sprzątanie (odpinanie
  nasłuchu) przy zamknięciu sceny. Bez tego stare sceny dalej reagowałyby na resize.

---

## 4. Mapa folderów

```
src/
  main.ts, pwa.ts, buildInfo.ts, styles.css, vite-env.d.ts   start gry i drobiazgi
  scenes/    sceny Phasera (to, co widać)
  systems/   logika gry, czysty TypeScript BEZ Phasera (to, co się liczy)
  ui/        klocki wizualne Phasera używane przez sceny (przyciski, karty, paski)
  data/      dane JSON: słówka, wrogowie, karty, teksty
tests/       testy Vitest, głównie dla src/systems
public/      pliki kopiowane bez zmian: grafiki Kenney, dźwięki, głosy MP3, czcionki, ikony
scripts/     skrypty Node uruchamiane ręcznie (nagrania głosów przez OpenRouter)
tools/       generatory efektów dźwiękowych (make-sfx.mjs) i muzyki (make-music.mjs)
docs/        dokumentacja: GDD, WYMAGANIA, UI, DECYZJE, KWESTIE_OTWARTE, ten przewodnik
.github/workflows/deploy.yml   testy + build + publikacja na Pages
```

### Najważniejsza zasada architektury

**`systems/` liczy, `scenes/` i `ui/` rysują.** Pliki w `systems/` nie importują Phasera.
Dzięki temu:
- da się je testować w Vitest bez przeglądarki,
- zasady walki są w jednym miejscu (nie rozsiane po animacjach),
- później można podmienić np. zapis lokalny na serwer bez ruszania scen.

Kiedy chcesz zrozumieć **zasadę** (ile zadaje karta, kiedy KRYTYK), czytaj `systems/`.
Kiedy chcesz zrozumieć **wygląd albo animację**, czytaj `scenes/` i `ui/`.

### `src/systems/` (logika)

| Plik | Co robi |
|---|---|
| `types.ts` | Typy danych z plików JSON (`Word`, `Enemy`, `DeckCard`...). Zacznij czytanie tutaj. |
| `battle.ts` | Stan runy (`BattleState`) i zagranie karty (`playCard`): obrażenia, combo, KRYTYK, tarcza, leczenie, kolejny wróg, wygrana/przegrana. |
| `combat.ts` | Tura wroga (`resolveEnemyTurn`): akcje attack/block/strong z `enemies.json`. |
| `deck.ts` | Talia: dobieranie, ręka, stos odrzuconych, tasowanie, blokowanie karty po pudle, nagrody. |
| `questions.ts` | Pytania PL→EN, EN→PL i „uzupełnij zdanie” z 4 odpowiedziami. |
| `difficulty.ts` | Które słówko wylosować: opanowane rzadziej, pomylone częściej (powtórki). |
| `table.ts` | Karty zagrane w tej turze (miniatury na stole). |
| `tableLayout.ts` | Miejsca zagranych kart na stole. |
| `answers.ts` | Zapis odpowiedzi gracza dla wszystkich pięciu gier: stopnie słówek i dzień w „Postępach” (`recordAnswers`). |
| `summary.ts` | Podsumowanie jednej walki (obrażenia, najlepsza seria) dla ekranu nagrody. |
| `enemies.ts` | Sprawdza poprawność `enemies.json` przy starcie (`parseEnemies`), losuje okrzyki. |
| `effects.ts` | Efekty trafienia (squash, gwiazdki, komiks) z `effects.json`. |
| `rng.ts` | Losowość z ziarnem. Ten sam seed = ta sama runa. |
| `save.ts` | Zapis w `localStorage` (jeden obiekt `SaveData` z wersją). Jedyne miejsce, które dotyka zapisu. |
| `texts.ts` | `text('klucz')` zwraca napis z `texts.json`, z podstawieniem `{n}`. |
| `speech.ts` | Mowa przeglądarki (Web Speech API): wymowa słówek i awaryjne głosy wrogów. |
| `voices.ts` | Nagrania MP3 głosów wrogów (manifest z `public/assets/voices/voices.json`). |
| `sfx.ts` | Nazwy i ścieżki efektów dźwiękowych, wyciszenie. |
| `music.ts` | Plik, pętla i głośność muzyki ekranu głównego (odtwarza `src/ui/menuMusic.ts`). |
| `settings.ts` | Ustawienia w pamięci (np. dymki wrogów). |
| `layout.ts` | Prostokąty układu walki 960×540 (gdzie ręka, stół, arena) i marginesy telefonu `SafeAreaInsets`. Liczby z `UI.md`. |
| `gameFrame.ts` | Wspólna rama 960×540 na środku ekranu dla przystani i bazaru. |
| `timing.ts` | Wspólne czasy mini gier: chwila bez dotyku po zmianie ekranu, przerwy przed mową. |
| `validate.ts` | Wspólne sprawdzanie danych z JSON (obiekt, kolor `#rrggbb`). |
| `assets.ts`, `cardArt.ts` | Ścieżki i klucze grafik. |
| `version.ts` | Napis wersji w stopce („v 0.1.0 · build 42 · ...”). |

### `src/ui/` (klocki wizualne)

Każdy plik to mała klasa albo funkcja, która dostaje scenę i rysuje jedną rzecz:
`cardView.ts` (karta w ręce), `cardMiniature.ts` i `tableArea.ts` (stół), `pileView.ts`
(stosy), `deckOverlay.ts` (okno „Talia”), `healthBar.ts` (pasek życia wroga),
`statusBar.ts` + `hearts.ts` (serca, tarcza, combo), `pixelButton.ts` (przycisk),
`hitEffects.ts`, `floatingText.ts` (wylatujące „-2”), `speechBubble.ts`, `hintBubble.ts`,
`modalPanel.ts`, `questionModal.ts` (okienko pytania i wyboru „Uderz”/„Ryzykuj”),
`exitConfirm.ts` (okienko wyjścia z walki), `enemyVoicePlayer.ts` (głosy wroga i dymek), `voiceFilePlayer.ts` (odtwarzanie nagrań głosów),
`battleAnimations.ts` (cios, trafienie bohatera, wylatujące napisy, dobieranie, tasowanie,
odrzucanie kart), `battleTutorial.ts` (pierwsze podpowiedzi w walce), `grammarLesson.ts` (animowana lekcja gramatyki, tylko w Szkole), `mineTutorial.ts` (samouczek kopalni
„Jak grać?”), `sfxPlayer.ts`,
`wordPairReveal.ts` (para słów po pudle), `speakThen.ts` (czytanie i czekanie na koniec wymowy), `mineUpgradeBadges.ts` (kupione ulepszenia w kopalni), `visitor.ts` i `visitorPeek.ts` (Czekuś, zasady w `systems/visitor.ts`, zdania w `data/visitor.json`; `visitorBubble.ts` to jego dymek, a `visitorLift.ts`, `visitorNap.ts`, `visitorScare.ts` i `forgeJokeView.ts` żarty W-179–W-182), `choicePanel.ts`, `gameCard.ts`,
`icons.ts`, `cardIcons.ts`, `cardArtGraphics.ts` (ikony rysowane kodem),
`textStyles.ts` (wszystkie czcionki i kolory napisów), `textResolution.ts`,
`safeArea.ts` (marginesy pod notchem iPhone'a), `factions.ts`, `effectLabels.ts`
(odmiana: „1 cios, 2 ciosy”).

Dobry pierwszy plik do przeczytania: `ui/healthBar.ts` (84 linie, cały wzorzec w małej skali:
konstruktor tworzy obiekty, `setRect` ustawia pozycję, `setValue` zmienia stan, `redraw` rysuje).

### `src/scenes/`

- `BootScene.ts`: wczytanie plików, bez napisów; od razu przechodzi do `MenuScene`. Krótka, dobra na początek.
- `BattleScene.ts` (~1870 linii): cała walka. Duża, bo łączy wszystkie klocki z `ui/` i animacje.
  Nie czytaj jej od góry do dołu; patrz rozdział 6.
- `MenuScene.ts`: ekran główny z mapą wyspy, tytułem, paskiem krainy, wersją, zębatką ustawień i przesuwanym rzędem pól gier.
- `SchoolScene.ts`: Szkoła (W-155); gwiazdki i polecana lekcja w `systems/school.ts`, okienko lekcji w `ui/grammarLesson.ts`, treść w `data/lessons.json`.
  Klucze do mini gier (W-184) i premie (W-185) liczy `systems/gameKeys.ts`, kłódkę rysuje `ui/padlock.ts`.
  O co gra może pytać, wybiera `learnedSentences` w `systems/school.ts` (W-188): nowe zdanie w `forgeSentences.json` musi mieć `lessons`.
- `MiniGameScene.ts`: wspólna część kuźni, przystani i bazaru (W-173): zapis, okienka, blokada dotyku, wyciszenie i odświeżanie ekranu. Nowa mini gra dziedziczy po niej i pisze tylko to, co jej własne: `isPlaying()`, `drawScreen()` i zasady.
- Licznik gry (W-192): czas liczy `ui/playClock.ts`, a scena nowej gry woła tylko `playLog.started()` i `playLog.ended()` z `systems/playLog.ts`; nazwę sceny dopisz w `systems/gameScenes.ts`.
- `ForgeScene.ts`: kuźnia zdań (W-101); zasady w `systems/forge*.ts`, widoki w `ui/forge*.ts`, które rysuje pomocnik `ui/sketch.ts`.
- `BazaarScene.ts`: bazar (W-100); zasady w `systems/bazaar*.ts`, widoki w `ui/bazaar*.ts`, liczby, towary i klienci w `data/bazaar.json`.
- `HarbourScene.ts`: przystań (W-99); zasady w `systems/harbour*.ts`, widoki w `ui/harbour*.ts`, liczby w `data/harbour.json`. Wielkie ryby zestawów (W-194): `systems/legends.ts`, `ui/harbourLegendViews.ts`, `data/legends.json`.
- `AchievementsScene.ts`: osiągnięcia (W-136); lista w `data/achievements.json`, zasady w `systems/achievements.ts`, komunikat po grze w `ui/achievementBanner.ts`.
- `TrophiesScene.ts`: zdobycze Czekusia (W-174); lista w `systems/visitorTrophies.ts`, zguby z kopalni w `systems/visitorFinds.ts` i `finds.json` (W-197), a taniec po udanej grze w `ui/visitorDance.ts` (W-175).
- `PotatoesScene.ts`: album magicznych ziemniaków (W-204); teksty w `data/potatoes.json`, zasady kartek w `systems/potatoes.ts`, ziemniak w lekcji w `ui/potatoStage.ts`, rysunki ze skryptu `tools/make-potatoes.py`. Nowa lekcja w `lessons.json` potrzebuje swojego ziemniaka i tła.
- `MineScene.ts`: kopalnia słówek (ćwiczenie słów i zdań); pilnuje kolejności: pytanie, odpowiedź, wymowa, następne pytanie albo podsumowanie. Zasady w `systems/mine.ts`, lampa w `systems/mineLamp.ts`, uderzenie w złotą żyłę w `systems/mineStrike.ts` (zguby Czekusia w `systems/visitorFinds.ts`), a skały, rysy, pasek lampy i okienka w `ui/mine*.ts`.

Sceny da się testować bez przeglądarki: `tests/fakePhaser.ts` udaje Phasera (czas, dotyk, napisy, dźwięki),
a `tests/mineScene.test.ts` gra na nim w kopalnię. Nowe testy scen warto pisać tak samo, zamiast szukać tekstu w kodzie.

### `src/data/` (dane)

| Plik | Zawartość |
|---|---|
| `words.json` | Słówka: `en`, `pl`, `unit` (numer rozdziału gry), `topic`, `level`, `thing` (pasuje do this/that). |
| `sentences.json` | Zdania z luką `___`, poprawna odpowiedź i 3 błędne. |
| `lessons.json` | Lekcje gramatyki: scenki (`steps`) i zadania (`tasks`). Nowa lekcja = uzupełnione obie listy; pusta pokazuje „Wkrótce”. |
| `enemies.json` | Wrogowie w kolejności walk: życie, grafika, głos, okrzyki EN + PL, akcje. |
| `deck.json` | Karty (`cards`) i talia startowa (`startingDeck`, lista id). |
| `texts.json` | Wszystkie napisy interfejsu, po polsku i angielsku. |
| `effects.json` | Efekty trafienia i komiksowe wykrzykniki. |

Każdy plik ma pole `version`. Typy tych danych są w `systems/types.ts`; jeśli dodajesz pole
w JSON, dodaj je też tam, inaczej TypeScript go „nie zobaczy”.

---

## 5. Wzorce w kodzie, które mogą dziwić

**Stan niezmienny (immutable).** `playCard(battle, ...)` nie zmienia `battle`, tylko zwraca
nowy obiekt. Zapis `{ ...battle, playerHp, combo: 0 }` znaczy „kopia `battle` z podmienionymi
polami”. Scena po każdym ruchu robi `this.battle = result.battle`. Zaleta: łatwo testować
i nie ma ukrytych zmian w tle. `readonly` przy polach pilnuje tego na etapie kompilacji.

**Funkcja zwraca „raport”.** `playCard` zwraca `CardPlayResult`: nowy stan plus to, co się
stało (`damage`, `critic`, `heartsLost`, `pauseMs`...). Scena na podstawie raportu odgrywa
animacje i dźwięki. Logika nie wie nic o animacjach.

**Typy jako lista dozwolonych wartości.** `type BattleStatus = 'ongoing' | 'won' | 'lost'`
to coś jak `enum`: kompilator nie pozwoli wpisać `'wygrana'`.

**Znaki, które warto rozpoznać:**
- `x?: number`: pole opcjonalne. `a ?? b`: „a, a jeśli brak, to b”. `a?.b`: „b, jeśli a istnieje”.
- `private hero!: Phaser.GameObjects.Image`: `!` mówi „obiecuję, że ustawię to w `create()`”.
- `enemies[0]!`: „wiem, że ten element istnieje”.
- `rawEnemies as unknown as EnemiesData`: „ufam, że JSON ma ten kształt”. Dlatego
  `parseEnemies` i testy sprawdzają dane naprawdę.
- `import type { ... }`: import samego typu, znika po kompilacji.
- `async`/`await`: czekanie na coś bez blokowania (np. na czcionki w `main.ts`).
- `void startGame()`: „uruchom i nie czekaj na wynik”.

**Losowość z ziarnem.** Każde losowanie idzie przez `rng` z `rng.ts`, nigdy przez
`Math.random()`. Dodaj do adresu `?seed=123` (np. `http://localhost:5173/?seed=123`),
a talia i pytania ułożą się zawsze tak samo. Przydatne, gdy zgłaszasz Hermesowi błąd.

**Dane zamiast kodu.** Nowy wróg albo karta to wpis w JSON, nie nowa klasa.

---

## 6. Jedna odpowiedź gracza krok po kroku

Najlepszy sposób, żeby zrozumieć `BattleScene.ts`: prześledzić jeden ruch.

1. **Start walki** (`BattleScene.create()`): czyta ziarno (`readSeed`), zapis (`loadSave`),
   tworzy `createBattle({ enemies })` i `createDeck(...)`, buduje wszystkie obiekty na
   ekranie i woła `startTurn()`.
2. **Nowa tura** (`startTurn()`): `beginTurn(battle)` czyści frakcje z poprzedniej tury,
   `drawCards(deck, 3, rng, { words, progress })` dobiera 3 karty i każdej przypisuje słówko
   (wybrane przez `difficulty.pickWord`). `showHand()` rysuje rękę.
3. **Dotyk karty** (`onCardButton`): ze słówka karty powstaje pytanie (`questionById`;
   na dziś tylko PL→EN/EN→PL, zdania z luką nie są jeszcze podłączone do walki),
   `showQuestion()` pokazuje okno z 4 przyciskami i zapamiętuje czas (`questionShownAt`).
4. **Odpowiedź** (`answer(index)`), serce całej gry:
   - liczy `isCorrect` i czas odpowiedzi,
   - `playCard(battle, { card, correct, answerMs })` z `systems/battle.ts` liczy wynik,
   - `recordAnswers(...)` z `systems/answers.ts` aktualizuje postęp słówka i licznik dnia,
   - dobrze: `playFromHand` zdejmuje kartę z ręki, `recordPlay` kładzie ją na stół,
   - źle: `blockCard` przygasza kartę do końca tury,
   - potem animacje: `playAttack`, `playHitEffect`, `sayEnemyCry`, `playSfx`,
   - `time.delayedCall(result.pauseMs, ...)` czeka i wraca do ręki.
5. **Koniec tury** (przycisk → `onEndTurn` → `finishTurn`): karty lecą na stos odrzuconych
   (`discardHand`), potem `beginEnemyTurn()` woła `resolveEnemyTurn(battle)` z
   `systems/combat.ts`, odgrywa cios wroga i zaczyna nową turę.
6. **Pokonany wróg**: `result.enemyDefeated` → ekran nagrody (`showReward`, `pickReward`,
   `addCard`). **Koniec runy**: `finishBattle()` zapisuje rekordy (`updateRecords`, `writeSave`)
   i pokazuje „Jeszcze raz”.

Pole `mode` (`'hand' | 'answer' | 'enemy' | 'reward' | 'end'`) mówi, w jakim stanie jest
ekran. Większość metod zaczyna się od sprawdzenia `mode`, żeby podwójny dotyk nic nie zepsuł.

---

## 7. Typowe zmiany: gdzie zajrzeć

| Chcesz... | Plik | Uwagi |
|---|---|---|
| Dodać słówko | `src/data/words.json` | `unit` to rozdział 0–8. Gry biorą słówka przez `wordsUpToChapter` z `gameData.ts`, a wybrany rozdział losuje się 3 razy częściej (`systems/chapters.ts`). |
| Zmienić napis w grze | `src/data/texts.json` | Klucz jak `battle.yourTurn`; w kodzie `text('battle.yourTurn')`. |
| Dodać wroga | `src/data/enemies.json` | Grafika z `public/assets/kenney-*`; `parseEnemies` sprawdzi, czy wpis jest kompletny. Głosy: `npm run voices -- --only=id`. |
| Dodać kartę | `src/data/deck.json` | `cards` + ewentualnie `startingDeck`. |
| Zmienić liczbę serc, czas KRYTYKA, karę za pudło | stałe na górze `src/systems/battle.ts` | To zmiana zasad: najpierw wpis w `docs/` (GDD, WYMAGANIA, DECYZJE). |
| Przesunąć element ekranu | `src/systems/layout.ts`, `layout()` w scenie | Opisz w dzienniku zmian w `docs/UI.md`. |
| Zmienić czcionkę/kolor napisu | `src/ui/textStyles.ts` | |

Po każdej zmianie: `npm test` i `npm run build`. Test `tests/data.test.ts` pilnuje,
żeby pliki JSON miały poprawny kształt, więc literówkę w danych zwykle złapie od razu.

---

## 8. Testy

- Pliki w `tests/` odpowiadają modułom z `systems/` (`battle.test.ts` → `battle.ts`).
- Budowa testu: `describe('co testujemy', () => { it('co ma się stać', () => { expect(wynik).toBe(oczekiwane) }) })`.
- Dobry pierwszy test do przeczytania: `tests/rng.test.ts`.
- Jeden plik: `npx vitest run tests/battle.test.ts`. Tryb ciągły (po zapisie pliku): `npx vitest`.
- Testy nie sprawdzają wyglądu ani animacji; to sprawdzasz Ty, grając.

---

## 9. Od commita do telefonu

1. Hermes robi commit i `git push` na `main`.
2. GitHub Actions (`.github/workflows/deploy.yml`): `npm ci` → `npm test` → `npm run build`
   → publikacja `dist/` na GitHub Pages. Wynik w zakładce **Actions** repozytorium.
   Jeśli testy nie przejdą, nowa wersja się nie opublikuje (stara działa dalej).
3. Telefon: service worker pobiera nową wersję w tle. Gra **nie** przeładowuje się w trakcie
   walki (`src/pwa.ts`); nowa wersja wchodzi przy następnym uruchomieniu.
4. Która wersja działa? Stopka ekranu głównego: `v 0.1.0 · build 42 · a037b4e · data`.
   `build` to numer uruchomienia Actions, `a037b4e` to początek hasha commita.

`base: '/english-quest/'` w `vite.config.ts` jest potrzebne, bo gra mieszka pod
`mnihas.github.io/english-quest/`, a nie w katalogu głównym domeny.

---

## 10. Plan nauki (ok. 2–3 wieczory)

1. `src/systems/types.ts` + jeden wpis z `enemies.json` i `deck.json`: zobacz, jak dane
   odpowiadają typom.
2. `src/systems/battle.ts` + `tests/battle.test.ts`: zasady walki i jak się je sprawdza.
3. `src/main.ts` + `src/scenes/BootScene.ts`: start Phasera i najprostsza scena.
4. `src/ui/healthBar.ts`: wzorzec klocka UI.
5. `BattleScene.ts`: tylko metody z rozdziału 6, w tej kolejności.

Ćwiczenia, które nic nie psują (cofniesz je `git checkout .`):
- Zmień `PLAYER_MAX_HP` w `battle.ts` z 5 na 10, uruchom `npm test` i zobacz, które testy
  zauważą zmianę.
- Zmień kolor wypełnienia w `ui/healthBar.ts` i obejrzyj wynik w `npm run dev`
  (po zapisie pliku strona sama się odświeży).
- Otwórz grę z `?seed=1`, zagraj dwa razy i porównaj karty w ręce.
- Dodaj nowy napis w `texts.json` i wstaw go w `MenuScene` przez `text('...')`.

---

## 11. Gdzie kod i dokumenty się rozjeżdżają (stan 26.12.2026)

- `BattleScene.ts` ma ~1870 linii. Następny podział robimy razem z poziomami areny (W-88);
  wspólne klocki są w `src/ui/`, a logika w `src/systems/`.
- `tests/battleSceneWiring.test.ts` sprawdza tekst `BattleScene.ts` (podpięcie stopni słówek
  w walce, K-11) — jeśli kod odpowiedzi przeniesie się do innego pliku, popraw ścieżkę w teście.
