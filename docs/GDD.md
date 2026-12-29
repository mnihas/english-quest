# WordHill: opis gry (GDD)

Ten dokument mówi, **jak gra działa**. Jest źródłem prawdy razem z
[WYMAGANIA.md](WYMAGANIA.md) (co ma działać i jak to sprawdzić), [UI.md](UI.md)
(jak to wygląda) i [DECYZJE.md](DECYZJE.md) (dlaczego tak). Numery `W-xx` odsyłają
do wymagań.

Stan opisu: 2026-12-22, kod po zadaniach 2.24–2.26 (wyjście z walki, uderz albo ryzykuj).
Rzeczy oznaczone **[plan]** jeszcze nie działają w grze.

## 1. Wizja

- Karciana gra roguelike w stylu pixel-art 16-bit dla początkujących (poziom A1).
- Angielski jest **bronią, nie sprawdzianem**: żeby zagrać kartę, trzeba przetłumaczyć słowo.
  Na ekranie nie ma słów „pytanie”, „błąd”, „wynik” (W-25).
- Ma przede wszystkim bawić. Bez magii i bajkowości: bohater to wojownik.
- Mechaniki z gier, które gracz lubi (bez ich nazw i grafik): budowanie talii i sojusze
  frakcji (Star Realms), surowce i crafting (Minecraft), baza rosnąca między runami
  (Stardew Valley), bicie własnych rekordów (Forza Horizon).
- Runa trwa 5–7 minut. Lepiej skończyć z niedosytem niż ze zmęczeniem.
- Treść: słówka i własne zdania na poziomie A1, ułożone w rozdziały według tematów
  (W-75). Kraina = rozdział. PoC: rozdział 3 (Targ).

## 2. Pętla gry

**Dziś:** ekran główny z mapą wyspy (W-109), z niego ekran „Postępy” (W-110) → wybór gry:
Arena (walka), Szkoła, Kuźnia, Bazar, Kopalnia albo Przystań → wygrana albo przegrana → „Jeszcze raz”.
Wszystkie gry uczą tych samych słówek i mają wspólny postęp (W-96).

**Najbliższy krok [plan]:** poziomy na arenie (W-88).

**Docelowo [plan]:** wioska z mini grami (W-98–W-101), a wygrane na arenie odsłaniają krótkie sceny
historii i otwierają następną krainę (W-102). Szczegóły w punkcie 8.

## 3. Walka

### 3.1 Uczestnicy

- **Bohater:** 5 serc (`PLAYER_MAX_HP`), tarcza (punkty), licznik serii (W-2, W-85).
- **Wróg:** życie 1–6, tarcza wroga, imię, sprite, głos, kwestie i lista akcji
  z `src/data/enemies.json`. Kolejność w pliku = kolejność walk (W-1).
- Gracz widzi na pasku górnym, ilu wrogów zostało do pokonania w runie, łącznie z obecnym (W-81).
- Cała gra ma wersję polską i angielską (ustawienie „Język gry”, `uiLang` w `settings.ts`,
  domyślnie polski, W-92, W-93). Wszystkie napisy interfejsu leżą w `texts.json` jako mapy
  po kodzie języka; nowy język to dopisanie kodu do `SUPPORTED_LANGS` w `src/systems/i18n.ts`
  i tłumaczeń w danych. Brak tłumaczenia pokazuje polski tekst. Pytania zawsze sprawdzają
  angielski (słowa i zdania to pary PL–EN).
- Nazwy i opisy kart, frakcje, podpowiedzi i efekty oraz nazwy wrogów mają osobne ustawienie
  „Karty i wrogowie” (`cardLang` w `settings.ts`, domyślnie polski, W-83).
- Z walki można wyjść do ekranu głównego (scena Menu) po potwierdzeniu; runa przepada,
  postęp słówek i rekordy zostają (W-84).

Wrogowie w kolejności walk:

| Wróg | Życie | Akcje (w pętli) |
|---|---|---|
| Śluz | 1 | atak 1 |
| Nietoperz | 3 | atak 1, atak 1, atak 2 |
| Pająk | 4 | atak 1, obrona 1, atak 2 |
| Duch | 5 | obrona 1, atak 2, mocny 3 |
| Wilkołak | 6 | atak 2, obrona 2, mocny 4 |
| Troll | 6 | atak 2, mocny 3, obrona 2 |

### 3.2 Talia

- Karty są w `src/data/deck.json`. Talia startowa ma 8 kart: 5× Uderzenie,
  Podwójny atak, Zasłona, Miedziany grosz (W-3).
- Każdy egzemplarz ma unikalne id, np. `cios#3` (W-4).
- Trzy frakcje (drużyny):

| Frakcja | Kolor | Styl | Karty |
|---|---|---|---|
| Kowale | pomarańczowy | obrażenia | Uderzenie, Podwójny atak, Kowadło, Iskry, Młot |
| Kupcy | złoty | dobieranie kart, leczenie | Miedziany grosz, Sakiewka, Targ, Kontrakt |
| Strażnicy | niebieski | tarcza, leczenie | Zasłona, Włócznia, Zioła, Wielka tarcza |

- Karta ma: obrażenia (`damage`), efekt (`effect`: obrażenia, serce, tarcza, dobierz)
  i premię sojuszu (`ally`), która działa, gdy w tej turze zagrano już inną kartę
  tej samej frakcji (W-7).

### 3.3 Tura gracza

1. Na początku tury gracz dobiera 3 karty (`HAND_SIZE`). Ręka mieści najwyżej 6 (W-4).
2. Każda dobrana karta dostaje losowe słówko (W-20). Słowa **nie widać na karcie**:
   karta pokazuje, co daje.
3. Gracz dotyka karty → okienko z polskim słowem i 4 odpowiedziami po angielsku (W-5).
4. **Dobrze (W-85):** po każdym trafionym słowie gracz wybiera „Uderz” (na karcie
   bez obrażeń „Zagraj”) albo „Ryzykuj” (kolejne słowo). Na karcie są najwyżej 3 słowa,
   a siła karty to x1, x2, x3 za 1, 2, 3 trafione słowa. Siła mnoży wszystkie efekty karty
   razem z premią sojuszu: `obrażenia = (damage karty + premie obrażeń) × siła` (plus +1,
   gdy KRYTYK i karta bije). Jeśli wróg ma tarczę (po akcji „obrona”), najpierw ona
   pochłania obrażenia, reszta zdejmuje życie. KRYTYK: odpowiedź w 3 s na słowo, którego
   ostatnia odpowiedź była dobra (W-9, W-85). Efekt „dobierz” od razu dokłada karty do ręki.
5. **Pudło (W-85, W-86, W-87):** na 1. słowie karta zostaje w ręce przygaszona i nie da
   się jej zagrać do końca tury (W-6). Na 2. albo 3. słowie (przy „Ryzykuj”) karta działa
   z siłą x1, chyba że punkt ciosu zabrał ostatnie serce — wtedy przegrana i karta nie
   działa. Za każdy punkt pudła gracz traci od razu 1 punkt ciosu: najpierw tarcza, potem
   serce (W-19). Po pudle okienko pokazuje i czyta poprawną parę słów („kurtka = jacket”)
   przez min. 2 s, potem wróg mówi jedną kwestię, a pomylone słowo wraca na pewno
   w następnej turze. Seria spada do 0 (W-8, W-85).
6. Gracz kończy turę przyciskiem „Koniec tury”, a tura kończy się też sama, gdy w ręce
   nie ma kart do zagrania (W-12). Potem jest tura wroga (3.4). Stół i ręka idą na stos
   odrzuconych; gdy stos do dobrania jest pusty, odrzucone są tasowane (W-10).

### 3.4 Tura wroga (W-13–W-15)

- Przez całą turę gracza nad wrogiem (na lewo od imienia) widać zapowiedź jego następnej
  akcji: miecz + liczba (atak), czaszka + liczba (mocny atak), tarcza + liczba (obrona) (W-14).
- Po końcu tury gracza wróg wykonuje tę akcję (W-13):
  - **atak / mocny atak:** najpierw zdejmuje tarczę gracza, nadmiar odbiera serca;
  - **obrona:** wróg dostaje tarczę, która chroni go w następnej turze gracza.
- Na końcu tury wroga tarcza gracza spada do 0. Tarcza wroga zeruje się na początku
  kolejnej tury wroga. Indeks akcji przesuwa się o jeden, w pętli (W-15).
- Nowy wróg zaczyna od pierwszej akcji na swojej liście.
- Logika: `src/systems/combat.ts` (`resolveEnemyTurn`, `currentEnemyAction`), testy `tests/combat.test.ts`.

### 3.5 Koniec walki i runy

- Wróg pokonany → ekran nagrody „Wybierz jedną kartę do talii”: 3 karty do wyboru,
  wybrana trafia na wierzch stosu do dobrania; podsumowanie walki: zadane obrażenia
  i najdłuższa seria (W-11).
- Ostatni wróg pokonany → „Wygrana!”. 0 serc → „Przegrana...”. Oba z przyciskiem
  „Jeszcze raz” (W-17).
- Rekordy: najdłuższe combo i najszybsza wygrana runa, komunikat „Nowy rekord!” (W-40).

### 3.6 Uderz albo ryzykuj (W-85–W-87)

Zasady wdrożone w zadaniach 2.25–2.26; zmieniają punkty 4 i 5 z 3.3.

1. Gracz dotyka karty i tłumaczy pierwsze słowo.
2. Po trafieniu wybiera: **Uderz** (karta działa od razu) albo **Ryzykuj** (kolejne słowo,
   mocniejsza karta). Najwyżej 3 słowa na kartę.
3. Siła karty: x1, x2, x3 za 1, 2, 3 trafione słowa. Mnoży wszystkie efekty karty z premią sojuszu.
   Karta z obrażeniami dostaje do tego +1 za KRYTYK (szybka odpowiedź na słowo już poznane).
4. Pudło na pierwszym słowie: karta zablokowana i 1 punkt ciosu, jak dziś.
   Pudło przy ryzyku: 1 punkt ciosu, premia przepada, karta działa z siłą x1.
5. Po pudle gracz widzi i słyszy poprawną parę słów, a słowo wraca w następnej turze.
6. Seria trafień między kartami nie mnoży obrażeń. Liczy się tylko do rekordu.

Przykład: Troll ma 6 życia i zapowiada mocny cios za 3. Karta za 2 obrażenia pokona go tylko
przy trzech słowach. Gracz decyduje, czy woli ryzyko, czy Zasłonę.

Życie wrogów po zmianie: Śluz 1, Nietoperz 3, Pająk 4, Duch 5, Wilkołak 6, Troll 6.
Cel: ok. 20–28 słów na wygraną rundę (dziś 8–11). Liczby z symulacji: przy 90% trafień gracz
wygrywa ok. 95% rund, przy 80% ok. 60–70%, przy 70% ok. 20–30%. Do sprawdzenia w grze (W-18).

### 3.7 Arena: poziomy i różne rundy [plan] (W-88–W-89)

- 10 poziomów trudności. Rośnie życie wrogów (+20% na poziom) i siła ataków (+1 na
  poziomach 4, 7 i 10). Wygrana odblokowuje następny poziom.
- Rundy różnią się kolejnością wrogów, ich cechami (Twardy, Wściekły, Pancerny) i drużyną,
  którą gracz wybiera na start.
- Symulacja (600 rund na wariant), procent wygranych przy danej celności odpowiedzi:

| Poziom | 95% | 90% | 85% | 80% | Słów na rundę |
|---|---|---|---|---|---|
| 1 | 100 | 97 | 91 | 76 | ok. 20–25 |
| 4 | 100 | 91 | 70 | 37 | ok. 35–40 |
| 7 | 96 | 79 | 54 | 11 | ok. 45–50 |
| 10 | 87 | 65 | 36 | 4 | ok. 50–60 |

Kto zna wszystkie słowa i nie robi błędów, wygrywa prawie zawsze, bo trudność gry leży
w słowach. Dla takiego gracza potrzebne są trudniejsze zadania (W-23), nie więcej życia wrogów.

## 4. Słówka i trudność

- Dane: `src/data/words.json` (362 słówka, zgodne z [SLOWNICTWO.md](SLOWNICTWO.md)) i `sentences.json` (90 zdań z luką), rozdziały 0–8.
  Pole `thing: true` mają rzeczy i osoby, które pasują do this/that/these/those.
- Gracz wybiera rozdział na ekranie głównym; wszystkie są otwarte (W-116), a mini gry w nich otwierają lekcje (W-184). Arena i kopalnia
  biorą 3/4 słów z wybranego rozdziału i 1/4 z wcześniejszych (W-117). Rekord, przystanki i medal
  kopalni są osobne dla rozdziału, a ruda i warsztat wspólne (W-118). „Postępy” pokazują każdy
  rozdział osobno (W-119).
- **Gramatyka w mini grach.** Pytania biorą się z wybranego zestawu i wcześniejszych, a lekcje otwierają się tylko w Szkole (W-183).
  Gra pyta tylko o gramatykę, której lekcję gracz ukończył; gdy takich zdań brakuje, pyta o słowa (W-188):

  | Gra | Kiedy pojawia się gramatyka |
  |---|---|
  | Arena | nigdy, same słówka |
  | Kopalnia | poziomy 6–10: this/that/these/those (zestawy 3–8, tylko przy rzeczach i osobach); od poziomu 22 co drugi poziom zdanie z luką |
  | Kuźnia | zawsze: 5 zdań do ułożenia, a na koniec zdanie z luką, tylko z wybranego zestawu |
  | Przystań | w Głębinie całe zdania ze słuchu, a gdy brakuje zdań z ukończonych lekcji, słowa; na płyciźnie i w zatoce same słówka |
  | Bazar | bez osobnych pytań: gramatyka jest tylko w prośbach klientów (a/an, some/any, liczba mnoga) |

- Losowanie słowa ma wagi (W-20): ostatnio pomylone 6, nowe 4, w trakcie nauki 3,
  opanowane (3 dobre z rzędu) 1. Postęp zapisuje się między sesjami (W-21).
- **Dziś** karty pytają tylko w kierunku PL→EN.
  `questions.ts` umie też EN→PL i „uzupełnij zdanie”, ale walka ich nie używa (W-23).
- W okienku odpowiedzi są przyciski wymowy „Słuchaj” i „Słuchaj wolno” (W-24). Czytają
  angielskie słówko po brytyjsku (głos lokalny, więc działa offline; tempo 0,85 albo 0,5).
  Wyciszenie dźwięku wycisza też wymowę.

## 5. Wrogowie, głosy i efekty

- Po trafieniu wróg mówi losową kwestię w języku wybranym w ustawieniach (W-79):
  okrzyk z `cries` albo kwestię z `hitLines` (listy w językach `pl` i `en`, W-92).
  Przy angielskim tekście dymek pokazuje polskie tłumaczenie w nawiasie.
  Ta sama kwestia nie powtarza się dwa razy z rzędu (W-30).
- Gdy wróg w swojej turze odbierze bohaterowi serce, przechwala się: losowa z 8
  śmiesznych kwestii (`tauntLines`), nagranych tym samym głosem; bez powtórki
  dwa razy z rzędu. Gdy cały cios zatrzymała tarcza, wróg milczy (W-76).
- Przy pudle (zła odpowiedź przy zagrywaniu karty) najpierw okienko pokazuje i czyta
  poprawną parę słów (W-87), a potem wróg się przechwala: losowa kwestia z tych samych
  8 `tauntLines` i nagrań; także gdy punkt ciosu zabrała tylko tarcza. Głosy się nie
  nakładają. Gra nie czeka na koniec kwestii: gracz od razu może zagrać następną kartę,
  a nowa kwestia wroga ucina poprzednią. Ta sama kwestia nie pada dwa razy z rzędu,
  także na przełomie pudła i tury wroga (wspólna pamięć). Gdy pudło kończy walkę
  przegraną, zamiast przechwałki zostaje zwykły ekran końca. Po karcie zagranej z siłą
  x1 (pudło przy ryzyku) nie ma dodatkowego okrzyku wroga (W-77, W-85, W-87).
- Gdy po pudle zaraz zaczyna się tura wroga, wróg mówi tylko kwestię z pudła (do końca),
  a po swoim ataku już milczy. Jedna kwestia, bez ucinania (W-78).
- Nagrania MP3 są generowane **offline** skryptem `npm run voices` (Seed-TTS 3.0 przez
  OpenRouter) do `public/assets/voices/`. Gdy pliku brak, mówi syntezator przeglądarki.
  Klucz API nigdy nie trafia do kodu gry (W-72).
- Język wrogów wybiera się w `settings.ts`, osobno dla okrzyków (`enemyCryLang`) i dla
  kwestii (`enemyLineLang`): polski albo angielski, domyślnie oba polskie. Każdy tekst ma
  wersję PL i EN o tym samym numerze i z tymi samymi tagami emocji (mapy `cries`, `hitLines`,
  `tauntLines`); stare nagrania zostają pod dotychczasowymi nazwami, a manifest głosów mówi,
  który plik to który język. `npm run voices` dogrywa tylko brakujące wersje. Język zmienia
  się w okienku „Ustawienia” z ekranu głównego (W-79, W-80, W-92).
- Dymki z okrzykami są domyślnie wyłączone (`settings.ts`); włącza się je w okienku
  „Ustawienia” (W-31).
- Cztery śmieszne efekty trafienia: zgniecenie, gwiazdki, komiksowy napis („BUM!”), odlot (W-32).

## 6. Zapis

- `localStorage`, klucz `english-quest/save`, jeden obiekt `SaveData` z polem `version`
  (dziś 7): rekordy, postęp słówek, czy widziano wprowadzenie (W-199), podpowiedzi, samouczek kopalni i lekcję this / that, postęp kopalni
  z ulepszeniami warsztatu i dobre odpowiedzi w ostatnich dniach (W-42, W-110, W-111), a także kuźnia, osiągnięcia, przystań, bazar, monety, Szkoła i wielkie ryby (W-131, W-135, W-139, W-149, W-156, W-194).
- Dostęp tylko przez `src/systems/save.ts`. Zły lub stary zapis daje czysty zapis
  zamiast błędu. Migracja zamiast kasowania przy zmianie wersji (W-42).
- „Zacznij od nowa” w ustawieniach kasuje cały zapis postępu (po potwierdzeniu), ale nie
  ustawienia ani wybranego rozdziału (W-112).
- Ustawienia (język gry, dźwięk, dymki, język okrzyków i kwestii wrogów, język kart i nazw wrogów)
  osobno: klucz `english-quest/settings` z polem `version`, tylko przez `src/systems/settings.ts`,
  zmieniane w okienku „Ustawienia” z ekranu głównego. Zły zapis albo nieznana wartość
  daje wartości domyślne (dla tej pozycji) i nie wywala gry. Wyciszenie w walce i „Dźwięk”
  w okienku to jedno ustawienie (W-80).
- Licznik gry (W-192) osobno: klucz `english-quest/play-log`, tylko przez `src/systems/playLog.ts`. Zostaje na urządzeniu
  i po „Zacznij od nowa”; widać go w ustawieniach pod „Statystyki gry” (W-193).

## 7. Technika (skrót)

- Phaser 4 + TypeScript strict + Vite, PWA (offline, autoaktualizacja), GitHub Pages.
- Logika w `src/systems/` bez Phasera, testy Vitest w `tests/`.
- Dane gry w `src/data/*.json`, napisy interfejsu w `src/data/texts.json`.
- Szczegóły pracy agenta: [AGENTS.md](../AGENTS.md).

## 8. Mini gry [plan] (W-94–W-102)

### 8.1 Dlaczego mini gry

Cały materiał to ok. 350 słówek, ok. 50 wyrażeń i 22 tematy gramatyczne. Szacunek: ok. 24 godziny
grania, czyli 20 tygodni po 15 minut przez 5 dni w tygodniu. Żadna historia nie wystarczy na tyle
powtórek, więc powtarzają się krótkie gry (2–4 minuty), a historia tylko je łączy. Angielski jest
ruchem gracza, nie pytaniem, które przerywa zabawę.
Obliczenia i źródła: https://claude.ai/artifact/HUxPWsGJqWadtCju9ZC5qs

### 8.2 Kopalnia (W-94, W-95)

1. Gracz wybiera przystanek windy i zjeżdża. Widzi polskie słowo i skały z angielskimi.
2. Dobra skała daje rudę i prowadzi poziom niżej. Im głębiej, tym więcej rudy.
3. Zła skała to pęknięcie stropu. Po trzecim strop się wali i połowa rudy z wyprawy przepada.
4. Przy każdym słowie gracz może wrócić windą z całą rudą. Gra najpierw pyta, czy na pewno (W-187). To ta sama decyzja co „uderz albo ryzykuj”.

| Poziom | Co się zmienia |
|---|---|
| 1–5 | 3 skały, słowa z różnych tematów |
| 6–10 | słowo z this/that/these/those w zestawach 3–8; lekcja o nich jest tylko w Szkole (W-183) |
| 11–20 | 4 skały z jednego tematu, lampa gaśnie po 10 s |
| od 21 | na zmianę słowa i zdania z luką (20 s) |

Przy celności 70% gracz przechodzi średnio ok. 7 poziomów na wyprawę, przy 85% ok. 17, przy 95%
ponad 50 (wyliczenie, bez wpływu lampy). Progi medali (10, 20, 30) są do sprawdzenia w grze.

**Złota żyła (W-196):** co 5 poziomów po dobrej odpowiedzi gracz jednym dotknięciem zatrzymuje znacznik na pasku.
Im bliżej środka, tym szybciej odkopuje zgubę Czekusia. Pudło nic nie zabiera, a ruda ze złotej żyły jest zawsze ta sama.

**Zguby Czekusia (W-197):** w każdym zestawie leży 7 rzeczy związanych z jego słówkami. Pierwsze dwie wymagają tylko
młota, następne utrwalenia 15, 30, 45, 60 i 80% słówek zestawu, w dowolnej grze. Wielka ryba (W-194) bierze przy 70%, przed ostatnią zgubą.
Gdy zestaw jest pusty, gra mówi, w którym leży następna rzecz.

**Warsztat (W-111):** ruda kupuje na stałe lepszy kilof (więcej rudy), lampę (więcej czasu)
i podporę (więcej pęknięć). Lampa ma 5 poziomów (W-178), kilof 3, podpora 2. Ostatni poziom każdego ulepszenia wymaga też 10 opanowanych słówek.
Liczby kopalni po ulepszeniach liczy czysta funkcja `mineWithUpgrades` w `systems/workshop.ts`;
z niej korzystają wyprawa, podpowiedź „Następna skała”, licznik i rysy pęknięć, lampa i samouczek.

### 8.3 Stopnie słówka (W-96)

Nowe → poznane → utrwalone → opanowane. Awans wymaga dobrych odpowiedzi w różnych dniach, a ostatni
także w dwóch różnych grach, więc samo klikanie w kopalni nie wystarczy. Pomyłka cofa o jeden stopień.
Złoty medal wymaga i dobrej gry, i opanowanych słówek. Postęp widzi gracz na ekranie „Postępy”
(W-110) i w pasku krainy; osobnego ekranu dla rodzica nie ma.

### 8.4 Następne mini gry (po teście kopalni)

| Gra | Ćwiczy | Zarobek |
|---|---|---|
| Przystań (W-99) | rozumienie ze słuchu | ryby, monety, posiłki (8.7) |
| Bazar (W-100) | prośby, kolory, liczby i ceny | monety, stali klienci (8.8) |
| Kuźnia (W-101) | gramatyka, szyk zdania | karty do talii (8.5) |
| Szkoła (W-155) | zasady gramatyki | gwiazdki, bez rudy i monet (8.9) |
| Arena (obecna walka) | przypominanie słowa z pamięci | sceny historii, nowe krainy |

### 8.5 Kuźnia (W-101, W-123–W-134, W-160–W-162)

1. Gracz wybiera w albumie kartę do wykucia. Drużyna karty wyznacza, co się kuje: Kowale zdania,
   Strażnicy przeczenia, Kupcy pytania.
2. Układa 5 angielskich zdań, słowo po słowie. Każde dobre słowo to uderzenie młota w gorące żelazo.
3. Żelazo stygnie. Zdanie skończone wcześniej jest „na czas”. Pomyłka zabiera 20% ciepła.
4. Miech raz na kucie (po rozbudowie do 3 razy) rozgrzewa żelazo i czyta zdanie na głos.
5. Hartowanie: zdanie z luką. Gdy 3 z 6 są na czas, karta dostaje wyższą jakość, a ruda znika
   dopiero wtedy.

| Jakość | Ruda | Na czas z 6 | Czas zdania z 5 słów | Dodatkowo | Działanie karty |
|---|---|---|---|---|---|
| Brązowa | 20 | 3 | 23,5 s | | liczby z `deck.json` |
| Srebrna | 50 | 3 | 20 s | żużel, płytki bez wielkiej litery i kropki | +1 do głównej liczby |
| Złota | 120 | 3 | 16,5 s | jak srebrna | jeszcze +1 do premii sojuszu |

**Po co:** kopalnia uczy pojedynczych słów, kuźnia budowania zdań, a arena korzysta z obu. Ruda ma
stały cel, a wykute karty pomagają na wyższych poziomach areny (W-88).

Pełny album kosztuje ok. 2390 rudy, rozbudowa 1380 rudy.

**Na arenie** (W-160, W-161): jakość z albumu działa od razu, w talii startowej i w nagrodach. Trzy najlepsze
wykute karty spoza talii startowej same zastępują po jednym Uderzeniu. Symulacja obecnej areny (1000 rund na
wariant), procent wygranych:

| Celność | Bez kucia | 3 nowe brązowe karty | Wszystkie srebrne | Wszystkie złote |
|---|---|---|---|---|
| 90% | 98 | 99 | 99 | 99 |
| 80% | 79 | 90 | 93 | 94 |
| 70% | 41 | 63 | 72 | 72 |

### 8.6 Osiągnięcia (W-135–W-137)

Cel na kilka dni obok krótkich mini gier. Każde osiągnięcie zdobywa się raz i na zawsze, a ruda z nagrody
idzie do tej samej puli co ruda z kopalni. Razem jest do zdobycia 785 rudy. Kilka celów mierzy naukę,
a nie szczęście: opanowane słówka, cały zestaw i liczbę dni, które nie muszą być z rzędu.

| Grupa | Osiągnięcie | Warunek | Ruda |
|---|---|---|---|
| Arena | Zwycięzca | Pokonaj wszystkich wrogów na arenie. | 10 |
| Arena | Seria 5 | Traf 5 razy z rzędu na arenie. | 10 |
| Arena | Seria 15 | Traf 15 razy z rzędu na arenie. | 25 |
| Arena | Seria 30 | Traf 30 razy z rzędu na arenie. | 50 |
| Arena | Bez draśnięcia | Wygraj na arenie bez straty serca. | 50 |
| Arena | Kuta talia | Wygraj z 3 różnymi srebrnymi lub złotymi kartami w talii. | 50 |
| Kopalnia | Poziom 5 | Przejdź poziom 5 w kopalni. | 10 |
| Kopalnia | Poziom 10 | Przejdź poziom 10 w kopalni. | 25 |
| Kopalnia | Poziom 20 | Przejdź poziom 20 w kopalni. | 50 |
| Kopalnia | Poziom 30 | Przejdź poziom 30 w kopalni. | 50 |
| Kopalnia | Odkrywca | Przejdź poziom 5 w 3 zestawach słówek. | 25 |
| Kopalnia | Pełny warsztat | Kup wszystkie ulepszenia kopalni. | 50 |
| Kuźnia | Kowal | Wykuj swoją pierwszą kartę. | 10 |
| Kuźnia | Srebro | Wykuj srebrną kartę. | 25 |
| Kuźnia | Złoto | Wykuj złotą kartę. | 50 |
| Kuźnia | Gorąca robota | Zrób całe kucie bez ostygnięcia. | 25 |
| Kuźnia | Cały album | Wykuj każdą kartę z albumu. | 50 |
| Kuźnia | Złoty album | Wykuj wszystkie karty ze złota. | 50 |
| Nauka | Rozgrzewka | Poznaj 25 słówek. | 10 |
| Nauka | 10 słówek | Opanuj 10 słówek. | 10 |
| Nauka | 50 słówek | Opanuj 50 słówek. | 25 |
| Nauka | 150 słówek | Opanuj 150 słówek. | 50 |
| Nauka | Mistrz zestawu | Opanuj wszystkie słówka z jednego zestawu. | 50 |
| Nauka | 10 dni nauki | Traf coś w 10 różnych dniach. | 25 |

### 8.7 Przystań (W-99, W-138–W-144)

1. Gracz wybiera odległość rzutu i słucha. Słowa nie widać, więc musi je zrozumieć ze słuchu.
2. Zarzuca wędkę na rybę z dobrym znaczeniem. Pudło nic nie kosztuje poza rzutem, a słowo wraca po 2 rzutach.
3. Dobra odpowiedź zaczyna hol: rybę trzeba utrzymać w zielonym polu.
4. Po 4. rzucie przypływa list w butelce: 3 słowa do wskazania w usłyszanej kolejności (30 monet).
5. Ryby z kosza zamienia na monety albo na posiłek. Monety idą na szopę rybacką.

| Odległość | Co słychać | Wybór | Cena ryby |
|---|---|---|---|
| Płycizna | słowo | 3 polskie znaczenia | 4–12 monet |
| Zatoka | słowo | 4 podobnie brzmiące angielskie słowa | 9–22 monety |
| Głębina | całe zdanie (albo słowo, W-188) | 3 polskie zdania | 18–45 monet |

**Po co:** kopalnia, kuźnia i arena uczą głównie z tekstu, przystań ćwiczy samo słuchanie. Hol daje chwilę zabawy
po każdej dobrej odpowiedzi, a album, rekordowe okazy i pora dnia powód, żeby wrócić. Posiłki łączą
przystań z areną i kopalnią.

**Ryby:** 18 gatunków, po 6 na odległość. Niektóre pływają tylko rano albo wieczorem; ryba, której nie ma
jeszcze w albumie, trafia się 3 razy częściej. Na haczyku jest ta ryba,
której cień gracz wybrał (W-152). Wszystkie liczby są w `src/data/harbour.json`.
Ceny i trudność holu pochodzą z wyliczeń, do sprawdzenia w grze.

**Wielka ryba zestawu (W-194, W-195):** każdy zestaw kończy połów jednej śmiesznej ryby, np. węgorza w skarpetce.
Bierze, gdy gracz przerobi wszystkie lekcje zestawu i utrwali 70% jego słówek. Połów ma trzy części: słowo, słowo
i zdanie ze słuchu, po każdej hol. Potem Czekuś tańczy, żegna się, daje pocztówkę i zaprasza do następnego zestawu.
Ryby i próg są w `src/data/legends.json`.

### 8.8 Bazar (W-100, W-145–W-150, W-159)

1. Rano gracz czyta 3 karteczki („I can't open my door!”) i do każdej wybiera jedną rzecz z 10. Resztę straganu (do 6 towarów) dobiera gra (W-159).
2. Przychodzi 8 klientów. Każdy prosi po angielsku, a gracz podaje towar z lady.
3. Gdy towaru nie ma, trzeba powiedzieć „Sorry, I haven't.”. Klient nic nie kupi, ale da napiwek za uprzejmość.
4. Po zapłacie gracz wybiera: „Goodbye!” albo „Anything else?”, czyli podwójny napiwek albo żaden.
5. Dzień kończy podsumowanie: monety, seria bez pomyłki, gwiazdka, serca i prezenty klientów.

| Gwiazdki | Przykład prośby |
|---|---|
| 1 | „Hello! Can I have a bag, please?” |
| 2 | „Have you got a green umbrella?”, a obok leży niebieska |
| 3 | „Three purple T-shirts, please.” i pytanie „How much are they?” |
| 4 | „Can I have a red jacket and a purple hat, please?” |
| 5 | „What's the word? You can take photos with it. It's blue.” |

**Monety:** zapłata to 5 i po 1 za każdą gwiazdkę powyżej pierwszej, napiwek do 5 monet zależnie od cierpliwości, a szyld go podnosi.
Z symulacji: dzień daje ok. 72–108 monet przy 70–95% dobrych odpowiedzi, wszystkie ulepszenia kosztują 11–16 dni,
a komplet stałych klientów 16–43 dni. To wyliczenia, do sprawdzenia w grze.

**Po co:** jedyna gra z rozmową: prośby, kolory, liczby i grzeczne odpowiedzi. Stali klienci i prezenty na straganie
dają powód, żeby wrócić, a wymiana monet na rudę i sprzedaż ryb łączy bazar z innymi grami.

**Towary:** 54, każdy to słówko z `words.json`. Wszystkie liczby, towary i klienci są w `src/data/bazaar.json`.

### 8.9 Szkoła (W-155–W-157, W-202–W-205)

1. Gracz wybiera jeden z 16 tematów. Wszystkie są otwarte, a gra poleca ten, w którym ostatnio się mylił.
2. Ogląda 4–6 scenek z głosem: ruch pokazuje zasadę, a krótkie objaśnienie ją nazywa.
3. Rozwiązuje 5 zadań z luką. Zła odpowiedź daje podpowiedź i kolejną próbę, bez kary.
4. Gwiazdka jest tylko za wszystkie zadania bez pomyłki, druga za powtórkę bez pomyłki innego dnia (W-206).
   Lekcja z pomyłkami nie jest ukończona: nie daje gwiazdki, kartki, klucza ani zdań w grach. Można ją od razu powtórzyć.

**Po co:** pozostałe gry ćwiczą gramatykę, ale jej nie tłumaczą. Wszystkie 16 lekcji ma treść; lista jest w W-156.

Lekcje są kluczami do mini gier w swoim zestawie (W-184): pierwsza ukończona bez pomyłki otwiera kopalnię i przystań,
komplet kuźnię i bazar. Kuźnia w trzech pierwszych zestawach czeka też na lekcje, których używają jej zdania (W-188). Arena jest zawsze otwarta. Pierwsza gra po otwarciu daje podwójną nagrodę (W-185).

**Magiczne ziemniaki (W-202–W-205).** Każdą lekcję zaczyna inny ziemniak na swoim tle, np. kosmiczny, który zastanawia się,
czy w odległej galaktyce rosły ziemniaki. Jego żart używa zasady z lekcji. Lekcja bez pomyłki daje kartkę z nim i zdaniem
do zapamiętania, a powtórka bez pomyłki innego dnia zmienia ją w złotą. Za komplet jest tajna 17. kartka. Album jest w „Postępach”.
Czasem zagląda głodny Czekuś i pyta, czy to frytki.

**Po co:** śmiech na początku lekcji, powód, żeby odpowiadać uważnie, i cel na powtórki. Kartki nie dają rudy ani monet.

### 8.10 Czekuś (W-167–W-172, W-174–W-177, W-179–W-182)

Cierpliwy gość, który zawsze czeka na mapie, a czasem na widowni areny albo na pomoście przystani (średnio raz na 2 wejścia).
Dotknięty mówi jedno ze zdań dla tego miejsca, np. „I'm waiting.”, a raz dziennie daje 5 rudy.

W kopalni, kuźni, na bazarze i w Szkole czasem wychyla się z prawego górnego rogu i mówi coś śmiesznego,
np. „My fish has got my homework!”. Robi to tylko wtedy, gdy nic nie mierzy czasu.

Ma własny, nagrany głos, komiczny i nosowy. Mówi i ma dymek w jednym języku,
wybranym w ustawieniach („Kwestie postaci”).

Nowego gracza wita na mapie (W-199): jest głodny, przespał lekcje i prosi o pomoc. Pokazuje, że najpierw jest Szkoła,
potem klucz i gra, a na końcu prowadzi do pierwszej lekcji.

**Głodny Czekuś** (W-200, W-201) jest zawsze na mapie i prosi o jedzenie z jednej z gier. Gdy gra jest zamknięta, mówi,
jaka lekcja jest najpierw potrzebna. Każda udana gra go karmi:

| Gra | Jedzenie |
|---|---|
| Arena | popcorn |
| Szkoła | truskawka |
| Kuźnia | ciepły chleb |
| Bazar | ciasto |
| Kopalnia | grzyb |
| Przystań | ryba |

Brzuch ma 4 kęsy: spełniona prośba to 2, inne jedzenie 1. Najedzony daje 20 monet i śpi do jutra.

Do nagród liczy się jedno spotkanie dziennie w każdym miejscu:

| Spotkania | Czapka Czekusia | Nagroda |
|---|---|---|
| 3 | niebieska | 20 rudy |
| 7 | zielona | 60 monet |
| 12 | fioletowa | 50 rudy |
| 20 | złota korona | 100 rudy i 100 monet |

Po udanej grze, średnio co trzeciej, Czekuś tańczy przez 4 sekundy. Są trzy tańce, a dotknięcie kończy pokaz.

Czasem robi żart: w przystani wisi na haczyku zamiast ryby (ryba i tak zostaje w koszu), a na bazarze staje w kolejce
i na „Can I help you?” odpowiada, że tylko czeka. W kopalni bywa już w windzie i patrzy w sufit, a na mapie śpi na polu gry,
dopóki gracz go nie dotknie. W kuźni zamiast wykutej karty wychodzi na chwilę karta „Czekuś: atak 0, czekanie 99”.
Na arenie wróg czasem przed nim ucieka i to jedyny żart, który coś daje: wygraną bez walki. Pozostałe niczego nie zabierają ani nie dają.

W „Postępach” jest lista 77 zdobyczy: 4 czapki, 7 pamiątek (po jednej z każdego miejsca, w którym gracz go spotkał),
3 tańce i 63 zguby z kopalni (W-197). Zdobycze nie dają rudy ani monet; są do zbierania i do śmiechu.

**Po co:** mała niespodzianka i powód, żeby się rozglądać, a przy okazji krótkie zwroty, których inne gry nie ćwiczą.
