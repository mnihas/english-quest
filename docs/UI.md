# WordHill: interfejs (UI)

Jak wyglądają ekrany. Liczby odpowiadają kodowi (`src/systems/layout.ts`,
`src/ui/textStyles.ts`, `src/ui/factions.ts`). Gdy zmieniasz wygląd, zmień też ten plik.

Makieta ekranu walki (propozycja, nie wszystko jest wdrożone):
https://claude.ai/artifact/Ure4rnGu9GD8WXKnLL947c

## 1. Zasady ogólne

- Rozdzielczość logiczna **960×540**, tryb `Phaser.Scale.EXPAND`: wysokość zawsze 540,
  na szerszych ekranach rośnie szerokość. Elementy przy krawędziach przypinamy do lewej
  lub prawej krawędzi, środek liczymy od środka ekranu. Żadnych pozycji z
  `window.innerWidth/innerHeight` w scenach (W-50).
- Gra tylko w poziomie. Telefon w pionie: nakładka HTML „Obróć telefon poziomo” (`index.html`, `#rotate-overlay`).
- Tło gry `#14121f`. Pixel art bez wygładzania (`pixelArt: true`, `roundPixels: true`).
- Dotyk: przyciski min. 44×44, nic nie zależy od hover (W-56).
- Napisy po polsku, w `src/data/texts.json`. Angielski tylko w słowach i odpowiedziach.

## 2. Czcionki i kolory (W-52)

| Styl | Czcionka | Rozmiar | Użycie |
|---|---|---|---|
| title | Press Start 2P | tylko 16, 24, 32, 48… (wielokrotności 8) | tytuły, nazwy kart |
| body / small | VT323 | min. 20 px | cała reszta |

- Czcionki lokalnie w `public/fonts/` (OFL, wpis w `CREDITS.md`). Gra startuje dopiero po ich załadowaniu.
- Wszystkie style tylko w `src/ui/textStyles.ts`, bez stylów wpisanych w scenach.
- Rozdzielczość tekstu = `devicePixelRatio` × skala gry (`src/ui/textResolution.ts`).
- Kolory tekstu: tytuł `#ffd166`, zwykły `#e8e3ff`, wersja `#c9c1f0`, dobrze `#8ef0b0`,
  źle `#ffb3c0`, KRYTYK `#ffd166`. Żaden tekst ciemniejszy niż `#a59ad6` na tle gry.
- Frakcje: Kowale `#e4572e` (młotek), Kupcy `#f2c14e` (moneta), Strażnicy `#5aa9e6` (tarcza).

## 3. Ekran walki (960×540)

```
y 0–56     PASEK GÓRNY: [wyjdź] serca, tarcza, Seria: N   Do pokonania: N   [Talia] [dźwięk]
y 60–240   ARENA: bohater (lewo)   „Twoja tura…”   nazwa wroga
                                   ┌ STÓŁ ┐       pasek życia
                                   └──────┘       wróg (prawo)
y 260–530  [Do dobrania]       RĘKA: karty 170×250        [Odrzucone]
```

- **Pasek górny** (0–56, W-190): w lewym rogu wyjście, za nim serca, tarcza z liczbą, „Seria: N”; na środku
  „Do pokonania: N” (VT323 22 px, `#ffd166`), po pokonaniu wroga liczba miga (250 ms);
  po prawej „Talia” 84×48 i wyciszenie 48×48 (W-81, W-84). Przyciski omijają wycięcie telefonu.
  Wyjście z walki i koniec runy wracają na ekran wyboru (5.1).
- **Przycisk wyjścia** (W-84, W-190): strzałka w lewo 48×48 w lewym rogu, jak w innych mini grach. Aktywny tylko w turze gracza (także bez
  trwającej animacji dobierania); nieaktywny w okienku odpowiedzi, turze wroga, animacjach
  i na ekranie nagrody. Dotknięcie otwiera okienko jak w 3.2 (przyciemnione tło, panel z żółtą
  ramką): „Wyjść do ekranu głównego? Ta runa się skończy.” z przyciskami „Zostań” i „Wyjdź”
  (min. 200×72). „Zostań” albo dotknięcie poza okienkiem zamyka je bez zmian w grze. „Wyjdź”
  zatrzymuje dźwięki i głosy wroga i wraca na ekran główny (scena Menu).
- **Arena** (60–240): bohater i wróg 128×128 przy krawędziach. Nad wrogiem nazwa
  (wyżej) i pasek życia (niżej), blok szer. 200. Napis „Twoja tura: wybierz kartę do zagrania”
  nad stołem, nie na jego ramce.
- **Stół** na środku, szer. max 420, przerywana ramka (W-191, `src/systems/tableLayout.ts`). Pusty ma podpis
  „Zagrane w tej turze”; po pierwszej karcie podpis znika. Do 5 kart: karta 78×96 z obrazkiem i nazwą w najwyżej
  2 liniach, przy premii „Sojusz +1” w kolorze frakcji. Od 6 kart: węższa karta 60 px wysokości z samym obrazkiem.
  Nad kartą efekty jako ikona 14 px z liczbą (miecz, tarcza, karta, serce); gdy nie mieszczą się obok siebie,
  stoją w kilku wierszach. Na dole „Ta tura: obrażenia X, tarcza Y”.
- **Ręka** (260–530): karty 170×250 obok siebie, do 6 kart (przy większej liczbie się zwężają
  albo zachodzą). Wróg i bohater nie zachodzą na rękę.
- **Stosy** 90×126 w dolnych rogach: „Do dobrania” (lewy, 2–3 rewersy) i „Odrzucone”
  (prawy, przygaszona wierzchnia karta). Liczba kart w kółku, podpis pod stosem.
- **Przycisk „Koniec tury”** 120×56, napis 24 px, prawy dół, 16 px nad stosem odrzuconych; widoczny
  tylko w turze gracza (W-12).
- **Zapowiedź akcji wroga** na lewo od imienia wroga: ikona 26 px + liczba (VT323 20).
  Miecz żółty `#ffd166` (atak), czaszka czerwona `#ff6b6b` (mocny), tarcza błękitna `#aad4ff` (obrona) (W-14).
- **Tarcza wroga**: plakietka z liczbą przy wrogu, gdy wróg się broni.

### 3.1 Karta w ręce

Od góry: pasek w kolorze frakcji z nazwą karty (max 2 linie, bez linii z nazwą
frakcji) → duży obrazek (kafelek Kenney powiększony albo Phaser Graphics, pole `art`
w `deck.json`) → duże efekty (miecz z liczbą obrażeń, „+1 tarcza”, „+1 karta”, „+2 serca”)
→ ramka premii sojuszu zapisana wprost, np. „z Kowalem: +1 cios” (świeci i pulsuje,
gdy aktywna) → „dotknij, aby zagrać”. **Słowa do tłumaczenia nie ma na karcie.**
Karty stoją prosto (bez obrotu). Przytrzymanie karty pokazuje dymek z jednym zdaniem
wyjaśnienia (`card.hint.*` w `texts.json`). Zablokowana karta jest przygaszona.

### 3.2 Okienko odpowiedzi

Tło przyciemnione, okienko z nazwą karty, polskim słowem i 4 dużymi przyciskami
z odpowiedziami po angielsku. Między podpowiedzią a odpowiedziami dwa przyciski
wymowy (głośnik + napis, oba min. 44 px wysokości): „Słuchaj” (tempo normalne)
i „Słuchaj wolno” (W-24). Ukryte, gdy przeglądarka nie ma mowy.

#### 3.2.1 Uderz albo ryzykuj (W-85, W-87)

To samo okienko, bez zamykania między słowami. Pod nazwą karty trzy kropki: trafione słowa
zielone `#8ef0b0`, bieżące żółta `#ffd166`, reszta przygaszona.

Po trafionym 1. i 2. słowie w miejscu odpowiedzi są dwa duże przyciski obok siebie
(min. 200×72, odstęp min. 16):

- **Uderz** (lewy): pod napisem działanie teraz, np. „2 obrażenia”. Na karcie bez obrażeń „Zagraj”.
- **Ryzykuj** (prawy, żółta ramka): działanie po trafieniu, np. „4 obrażenia”, i mniejszym
  napisem „pudło: 1 punkt ciosu”.
- Gdy podany cios pokona wroga (z jego tarczą), pod liczbą jest „pokona wroga!”.

„Słuchaj” i „Słuchaj wolno” przy 2. i 3. słowie pokazują się dopiero po odpowiedzi.

Po pudle w miejscu odpowiedzi para „kurtka = jacket” (min. 32 px), bez przycisków, min. 2 s
(W-87); gra czyta angielskie słowo, potem odzywa się wróg. Na pasku górnym „Seria: N”
zamiast „COMBO xN”.

### 3.3 Inne ekrany walki

- **Talia** (przycisk): 3 listy (do dobrania, odrzucone, w ręce), miniatury z obrazkiem
  (84–120 px szerokości), takie same karty zgrupowane z licznikiem „Uderzenie x4”.
  Nazwa karty jest pod obrazkiem, czcionką VT323 (min. 20 px), w najwyżej 2 liniach
  i mieści się w szerokości swojej miniatury.
- **Nagroda**: „Wybierz jedną kartę do talii”, 3 duże karty jak w ręce. Pokonany wróg
  i jego pasek schowane. „Wygrana!” i podsumowanie: zadane obrażenia, najdłuższa seria.
- **Koniec runy**: „Wygrana!” albo „Przegrana...”, liczba dobrych odpowiedzi, „Nowy rekord!”, przyciski „Jeszcze raz” (ta sama gra) i „Wróć” (ekran wyboru).

### 3.4 Tło areny (W-114)

`src/ui/arenaBackdrop.ts`, rysunek z `src/data/arenaArt.json`. Jeden piksel rysunku to 3 piksele gry (`ART_SCALE`).

- **Obraz:** `rows` to segment o szerokości `width`; lewy brzeg środkowego segmentu wypada w `floor(szerokość / 2) − width / 2` (w dużych pikselach), dalej powtarza się w obie strony. Poniżej ostatniego wiersza powtarzają się wiersze od `repeatFromRow` (ciemna podłoga pod kartami, na iPadzie aż do dołu ekranu).
- **Widownia:** wpis `crowd` = `[x w segmencie, y, numer koszuli z shirts, numer z looks]`, `looks` = `[skóra, włosy]`. Przy `top = y − 6` każda osoba to prostokąty (x, y, szerokość, wysokość):

  | Część | Prostokąty |
  |---|---|
  | obrys (`outline`) | (x−4, top−1, 8, 8), (x−5, top+6, 10, 6) |
  | twarz | (x−3, top, 6, 6) |
  | włosy | (x−3, top, 6, 2), (x−3, top+2, 1, 2), (x+2, top+2, 1, 2) |
  | oczy (`outline`) | (x−2, top+3, 1, 1), (x+1, top+3, 1, 1) |
  | koszula | (x−4, top+7, 8, 4) |

  Trzy grupy na przemian podskakują o 1 duży piksel (230 ms w górę i z powrotem, co 700 ms, przesunięte o 240 ms).
- **Tabliczki** (`#14121f`): pasek górny na całą szerokość 0.9 i pod nim linia 3 px `#3f2631`; blok wroga 0.86 od zapowiedzi akcji do końca paska życia (46 px w lewo od nazwy, 6 px w prawo i w dół, róg 8).
- **Tablica na środku** `#1b1730` 0.9, róg 10: od 1 px nad napisem „Twoja tura…” do 4 px pod stołem, po 8 px szersza z obu stron stołu. Przerywana ramka stołu bez zmian.
- **Cienie** pod bohaterem i wrogiem: elipsa 112×16, `#3f2631` 0.35, środek 5 px nad dołem postaci.
- **Nagroda i koniec runy:** cała arena pod warstwą `#14121f` 0.78, bez tabliczek i cieni.
- **Wylatujące napisy** (`floatingText.ts`): obrys `#14121f` 6 px, margines 4.
- Głębokość poniżej wszystkich obiektów sceny (od −10 do −7).

## 4. Animacje (200–300 ms)

- Dobranie: karta leci ze stosu do ręki. Zagranie: z ręki na stół.
- Koniec tury: stół i reszta ręki lecą na odrzucone. Tasowanie: odrzucone wracają na stos z napisem „Tasowanie!”.
- Efekty jako wylatujące napisy przy celu: „−2” nad wrogiem, „+1 tarcza” i „+2 serca”
  przy bohaterze, „+1 karta” przy ręce.
- Trafienie wroga: jeden z 4 efektów (zgniecenie, gwiazdki, komiks „BUM!”, odlot).
- Tura wroga: wróg doskakuje do bohatera, bohater miga, przy sercach „−N” albo przy
  tarczy „zablokowane!”; przy obronie „Wróg się broni!” i „+N tarcza wroga”.
- Obrażenia bohatera (pudło, cios wroga): napis zaczyna powiększony (skala 1.3) i maleje do 1.

## 5. Ekran główny (W-109)

Po wczytaniu od razu widać mapę wyspy (`MenuScene`). Położenie w 960×540 bez marginesów:

| Element | x, y, szerokość × wysokość | Wygląd |
|---|---|---|
| Pasek górny | 12, 8, 544×72; na szerszym ekranie rośnie do przycisku rozdziału | tło `#14121f` 0.88, róg 10 |
| Tytuł „WordHill” | w pasku, 14 od lewej, 10 od góry | Press Start 2P 24 px, `#ffd166` |
| „Opanowane 9 z 39” | w pasku, 14 od prawej, w linii tytułu | VT323 24 px |
| Pasek krainy | w pasku, 14 od boków, 10 od dołu, wysokość 18 | jak dotąd (`RealmBar`) |
| Przycisk rozdziału | 568, 12, 150×56 | nazwa zestawu, np. „Jedzenie” (dłuższa w 2 liniach), ramka 3 px `#ffd166`, otwiera okienko wyboru (5.6) |
| Przycisk „Postępy” | 730, 12, 150×56 | `PixelButton`, 3 słupki 8 px szerokie i 12, 20, 28 px wysokie (`#8b7fd0`, `#5aa9e6`, `#8ef0b0`), napis VT323 26 px |
| Zębatka | 892, 12, 56×56 | bez zmian |
| Wersja i build | na środku, 4 px nad dolnym marginesem, wysokość 26 | VT323 20 px, `#c9c1f0`, tło `#14121f` 0.88 |

Tytuł ma 24 px, bo czcionka Press Start 2P występuje tylko w wielokrotnościach 8 px (rozdział 2).
Pasek górny, przycisk rozdziału, „Postępy” i zębatka stoją co 12 px.
Pola gier kończą się co najmniej 4 px nad wersją: `layoutMenu` rezerwuje na nią miejsce na dole
i pola mogą się przesunąć o kilka pikseli do góry (mapa przesuwa się razem z nimi).
Podczas wczytywania: samo tło w kolorze morza `#2f6f9f` (`SEA_COLOR`), bez napisów.

Prawy górny róg: przycisk z zębatką 56×56 (min. 44×44 pt), otwiera okienko
„Ustawienia” (W-80). Okienko jak okienko odpowiedzi (3.2): przyciemnione tło,
panel z żółtą ramką, tytuł „Ustawienia”, 7 wierszy (nazwa po lewej, duży
przełącznik po prawej): Język gry (przełącznik po kolei przez wszystkie języki
z `SUPPORTED_LANGS`, W-92, W-93), Dźwięk wł./wył. (zielony, gdy włączony),
Głośność muzyki („-”, liczba 0–10, „+”; W-154), Dymki wrogów wł./wył., Okrzyki wrogów polski/angielski, Kwestie postaci polski/angielski (wrogowie i Czekuś, W-170),
Karty i wrogowie polski/angielski (język nazw i opisów kart oraz nazw wrogów, W-83).
Napisy okienka zmieniają się od razu po zmianie języka gry. Wiersze mają 44 px
i odstęp 4 px, żeby 7 wierszy zmieściło się w 540 px także z bezpiecznym obszarem u dołu;
na dole trzy równe przyciski: czerwony „Zacznij od nowa” z okienkiem potwierdzenia
„Anuluj” / „Usuń postęp” (W-112), „Statystyki gry” i „Gotowe”. „Statystyki gry” (W-193, `playStatsLayout.ts`) to okienko do 900×476:
tabela 6 miejsc i 7 liczb (wiersze 36 px, zera przygaszone), pod nią zdanie, że liczby zostają na urządzeniu, i przyciski „Pokaż 30 dni”, „Kopiuj”, „Zamknij”. Okienko nie nachodzi na wersję na dole ekranu. Dotknięcie
poza okienkiem nie zamyka go i nie działa na przyciski pod spodem.

### 5.1 Kopalnia i ekran wyboru (W-94–W-97)

Wzór: ekran „2. Kopalnia” w https://claude.ai/artifact/9rN37wR4W41Eosh17cHPYY (kafelki Kenney, które są już w repo).

- **Ekran wyboru** (`MenuScene`, `src/systems/menuLayout.ts`): to jest ekran główny (5). Pasek krainy (4 odcienie: nowe, poznane, utrwalone, opanowane) z napisem „Opanowane X z Y” stoi na górnym pasku razem z tytułem; niżej dwa pola min. 280×200 „Arena” (najdłuższa seria) i „Kopalnia” (rekord głębokości i medal): góra pola to miejsce na mapie wyspy, dół to tabliczka 168 px z ikoną, napisami i przyciskiem „Graj” (W-104, `src/systems/worldMapArt.ts`, `src/ui/worldMap.ts`); zębatka ustawień w prawym górnym rogu. Lista gier jest w `src/data/games.json` — następna mini gra to wpis w danych. Ekran otwiera się od razu po wczytaniu gry.
- **Drzewa na mapie** (W-113): z `src/data/worldTrees.json`, rysowane od najmniejszego y stopy. Każde drzewo to 2 kawałki kafelków Tiny Town (kafelek, wiersze od–do włącznie, przesunięcie y względem stopy):

  | Rodzaj | Korona | Dół z pniem |
  |---|---|---|
  | `tallGreen` | 4, wiersze 0–15, y −31 | 16, wiersze 0–14, y −15 |
  | `tallGold` | 3, wiersze 0–15, y −31 | 15, wiersze 0–14, y −15 |
  | `smallGreen` | 28, wiersze 0–15, y −19 | 16, wiersze 12–14, y −3 |
  | `smallGold` | 27, wiersze 0–15, y −19 | 16, wiersze 12–14, y −3 |
  | `round` | 5, wiersze 0–15, y −19 | 16, wiersze 11–14, y −4 |

- **Kopalnia** (`MineScene`, `src/systems/mineLayout.ts`): pasek górny 0–44: nazwa krainy podziemi (przed wyprawą „KOPALNIA”), rekord, „?” (samouczek, W-106), wyciszenie. Tło, skały i kilof: W-105, `src/systems/mineArt.ts`, `src/ui/mineBackdrop.ts`; jeden piksel grafiki to 3 piksele gry. Komora po obu stronach przycisku windy (prawa odbita w poziomie, za skałami i napisami) zależy od ostatniej cyfry poziomu (`src/data/mineRooms.json`, barwy z krainy, a kryształy i brama z następnej; w Skarbcu z tej samej); na poziomach 5, 10, 15… w ścianie jest trzy razy więcej złotego kruszcu (W-108). Po lewej poziom, ruda, pęknięcia (0–3) i bohater 112×112 z kilofem; na górze środka drewniana tablica ze słowem po polsku (VT323 min. 34 px), na poziomach 6–10 pod nim podpowiedź „tu, blisko” albo „tam, daleko”; pod spodem 3 albo 4 skały (min. 150×110, odstęp min. 16) jako bryły z kruszcem, z angielskim napisem na ciemnej tabliczce (VT323 min. 26 px); na dole „Następna skała: +N” i duży przycisk „Winda: wracam z rudą” (min. 320×64). Ściana, kruszec w niej i kształt skał zależą od numeru poziomu; ten sam poziom wygląda zawsze tak samo, a skały nadal nie podpowiadają odpowiedzi. Po dobrej skale obraz i komory przesuwają się w górę przez 300 ms (w blokadzie 350 ms), skały z napisami zostają, tekstury poprzedniego poziomu są zwalniane. Po złej skale albo na koniec lampy gra pokazuje i czyta dobrą parę (słowo, całe wyrażenie typu „these jeans” albo całe zdanie z wstawioną odpowiedzią) przez min. 2 s. Przy każdej wybranej skale bohater robi zamach kilofa (przy złej bez odłamków), stuk młota gra od razu, a `correct`/`wrong` 120 ms później; po dobrej skale słowo czyta się 200 ms po dotknięciu (W-107). Do końca wymowy bryła znika, słowo stoi w ramce `#8ef0b0`, pozostałe skały mają przezroczystość 0.4 (W-120). Pod bohaterem, 32 px niżej, kupione ulepszenia: do 3 pól 48×60, rysunek z warsztatu 32×32 i zysk VT323 20 px (W-120).
- **Lampa** (od poziomu 11): pasek, który się skraca (10 s na słowo, 20 s na zdanie); ostatnie 3 s migają. Stoi, gdy widać parę słów po pomyłce albo gra jest w tle. Koniec czasu = zła skała.
- **Pęknięcie:** ekran krótko drży, na stropie zostaje rysa 40×28; rysy stoją jedna obok drugiej co 6 px po lewej od lampy (W-120), a gdy brakuje miejsca, lampa odsuwa się w prawo; po trzecim przez ok. 1 s spadają kamienie i pokazuje się podsumowanie (bez krwi i straszenia).
- **Uderzenie w złotą żyłę** (W-196, `ui/mineStrikePanel.ts`): okienko 620×350 na środku, tytuł „Czekuś coś tu zgubił!”; w rzędzie 2 kwadraciki 18 px (wypełniane od dołu na złoto; bez nich, gdy nowej zguby nie da się teraz odkopać), złota skała 168×114 i Czekuś w swojej czapce ×3. Niżej pasek wysokości 40 z polem zielonym `#2f8f57` (40% szerokości) i złotym `#ffd166` (14%), biały znacznik i podpowiedź 30 px. Po uderzeniu wynik przez 1 s.
- **Odkopana zguba** (W-198, `ui/mineFindView.ts`): pasek, skała i kwadraciki znikają, a okienko zajmuje zguba ×10 na obracających się złotych promieniach, konfetti po bokach i Czekuś ×4, który macha łapkami. Tytuł 24 px, „Skarpetka = Sock” 44 px (dłuższe mniejszą czcionką w jednej linii). Trwa 3 s i do końca wymowy. Linia 26 px na dole mówi, ile słówek utrwalić albo gdzie szukać dalej (W-197), i dodaje 1,5 s. Rzecz znaleziona drugi raz jest bez promieni i konfetti, a Czekuś stoi.
- **Wybór startu windy:** okienko przed wyprawą z przyciskami przystanków (1 oraz odblokowane 5, 10, 15…), „Anuluj” wraca na ekran wyboru.
- **Pytanie przed windą** (W-187): to samo okienko co wyjście z gry (`exitConfirm.ts`): „Wracasz na górę?”, ruda z wyprawy, „Kop dalej” po lewej, „Wracam z rudą” po prawej. Lampa stoi.
- **Podsumowanie wyprawy:** poziom, ruda, „Nowy rekord!”, medal (albo ile opanowanych słówek brakuje do złota), pasek krainy, słówka które awansowały i słówka do powtórki (długie listy przycięte do miejsca z „+N”), przyciski „Jeszcze raz” (ta sama gra od tego samego przystanku) i „Wróć”.

### 5.2 Wybór poziomu i drużyny na arenie [plan, W-88, W-89]

- **Poziom:** 10 pól w 2 rzędach po 5 (min. 120×100), zamknięte z kłódką.
- **Drużyna:** 3 duże karty w kolorach frakcji, na każdej dwie karty, które dostanie gracz.
- **Cecha wroga:** ikona 26 px przy imieniu i słowo przed imieniem, np. „Wściekły Troll”.

### 5.3 Samouczek kopalni (W-106)

- **Okienko:** `ModalPanel`, najwyżej 720×444 na środku, tytuł „Jak grać?” (Press Start 2P 24 px), obrazek 680×170 na całą szerokość środka okienka, zdanie VT323 30 px (najwyżej 2 linie), kropki stron, na dole przyciski 180×64: po lewej „Zamknij”, po prawej „Dalej” (na ostatniej stronie „Gram!”), a między nimi od strony 2 „Wstecz”.
- **Przycisk „?”:** 44×44, po lewej od wyciszenia, odstęp 8 px. W okienku przystanków „Jak grać?” stoi w jednym rzędzie z „Anuluj”, więc okienko nie rośnie (musi się zmieścić z 9 przystankami).
- **Obrazki** z rzeczy, które gracz zobaczy w grze (tekstury skał, bohater, kilof, wagonik z `mineRooms.json`), bez nowych plików.

| Strona | Obrazek | Po polsku | Po angielsku |
|---|---|---|---|
| 1 | tablica „skarpetki”, skała „socks”, kilof | Przeczytaj polskie słowo i rozbij skałę z jego angielską nazwą. | Read the Polish word and smash the rock with its English name. |
| 2 | rozbita skała, strzałka w dół, ruda | Dobra skała daje rudę i prowadzi głębiej. Im głębiej, tym więcej rudy! | The right rock gives you ore and takes you deeper. Deeper means more ore! |
| 3 | rysy na stropie (3, z podporą 4 albo 5) | Zła skała to pęknięcie. Po {cracks} pęknięciach strop się wali i tracisz połowę rudy. | A wrong rock makes a crack. After {cracks} cracks the roof falls and you lose half your ore. |
| 4 | winda i wagonik z rudą | Windą wracasz, kiedy chcesz, z całą rudą. Wracasz czy ryzykujesz? | Take the lift back any time and keep all your ore. Go back or risk it? |
| 5 | złota skała i lampa | Co {gold} poziomów jest złota żyła i nowy przystanek. Od poziomu {lamp} pilnuj lampy, bo gaśnie! | Every {gold} levels there is gold and a new stop. From level {lamp} watch the lamp, it goes out! |

`{cracks}` = `cracksToCollapse`, `{gold}` = `goldEvery`, `{lamp}` = `lampFrom` z `mine.json`. „połowa” odpowiada `collapseDivisor` 2.

### 5.3.1 Lekcja gramatyki (W-122, W-156)

- **Okienko:** ten sam rozmiar co samouczek kopalni, układ `layoutLesson`, rysuje `src/ui/grammarLesson.ts`, treść w `src/data/lessons.json`. Tylko w Szkole (W-183).
- **Góra:** zdanie po angielsku VT323 40 px (słowo z lekcji żółte), pod nim objaśnienie 26 px; po prawej „Pomiń” 110×48.
- **Scenka:** 680×248, niebo, trawa, dwa drzewa, na nich postacie i przedmioty z Kenney oraz towary narysowane dla bazaru (książka, parasol, pies…). Miejsca w `lessons.json` liczone od lewego dolnego rogu. Przejście trwa 0,8 s, postać może skakać, latać, biegać, tańczyć albo spać na boku. Nad głową może mieć biały dymek z krótkim słowem („Hi!”, „Zzz”), VT323 26 px.
- **Dół:** w scenkach „Dalej”, w zadaniach 2–4 odpowiedzi (dobra zielona, zła czerwona i wyłączona), 0,9 s po dobrej w ich miejscu „Dalej”; na końcu dwie gwiazdki, „Jeszcze raz” i „Gotowe”.

### 5.4 Ekran „Postępy” (W-110)

Nowa scena `Stats` (`StatsScene.ts`), układ w `src/systems/statsLayout.ts`.
Tło `#14121f`. Trzy panele: `#1b1730`, ramka 3 px `#ffd166`, róg 10. Położenie w 960×540 bez marginesów:

| Element | x, y, szerokość × wysokość | Zawartość |
|---|---|---|
| „Wstecz” | 12, 12, 120×52 | `PixelButton`, VT323 26 px |
| Tytuł „Postępy” | środek ekranu, środek w y = 38 | Press Start 2P 24 px, `#ffd166` |
| „Ziemniaki” | 630, 9, 152×58 | przycisk z ziemniakiem i liczbą kartek w 2 liniach, 23 px (5.12.2) |
| „Osiągnięcia” | 788, 9, 160×58 | przycisk z monetą i liczbą zdobytych w 2 liniach, 23 px (5.9) |
| Panel słówek | 12, 76, 614×452; na szerszym ekranie rośnie | wiersz z nazwą zestawu między strzałkami i „Opanowane 9 z 39” (26 px), legenda (21 px) z liczbą przy każdym stopniu, kafelki, na dole 2 linie podpowiedzi (23 px) |
| Rekordy | 638, 76, 310×206 | 7 wierszy: nazwa po lewej `#c9c1f0`, wartość po prawej `#f2eeff`, 22 px |
| Ten tydzień | 638, 294, 310×234 | suma i 7 słupków szerokości 32; najwyższy dzień ma 84 px, reszta w proporcji, pusty dzień 3 px `#4a4270`; liczba nad słupkiem, skrót dnia pod nim (21 px) |

- **Kafelki:** odstęp 5 px, róg 6, VT323 25 px. Kolumn tyle, ile się zmieści przy szerokości
  kafelka co najmniej 106 px, więc 5 w 960 px. Słówka, które się nie mieszczą, są na kolejnych
  stronach. Wysokość 44–72 px, zależnie
  od miejsca (na iPadzie kafelki rosną, żeby wykorzystać miejsce pod słówkami). Najdłuższe
  słowa („headphones”, „skateboard”) mieszczą się w jednej linii.
- **Kolory** jak w pasku krainy (`STAGE_COLORS`): napis `#14121f` na opanowanych, utrwalonych
  i poznanych, `#f2eeff` na nowych. Dotknięty kafelek ma ramkę 3 px `#ffd166`.
- **Podpowiedź:** linia 1 „umbrella = parasol” (angielskie słowo `#ffd166`), linia 2 zdanie
  z tabeli. Zanim gracz czegoś dotknie: „Dotknij słowa, żeby je usłyszeć.” / „Tap a word to hear it.”
- **Legenda:** opanowane, utrwalone, poznane, nowe / mastered, strong, known, new.

Zdanie w linii 2 (pierwszy pasujący wiersz; „dziś” = data lokalna, a data zmiany stopnia
z przyszłości liczy się jak dzisiejsza):

| Stan słowa | Po polsku | Po angielsku |
|---|---|---|
| opanowane | Opanowane! | Mastered! |
| pomyłka dzisiaj | Dziś była pomyłka. Traf to słowo jutro. | You missed it today. Get it right tomorrow. |
| nowe | Traf to słowo raz w dowolnej grze. | Get this word right once in any game. |
| utrwalone, trafione tylko w jednej grze, stopień zmieniony dzisiaj | Do opanowania: traf to słowo jutro w innej grze. | To master it, get it right tomorrow in another game. |
| utrwalone, trafione tylko w jednej grze | Do opanowania: traf to słowo w innej grze. | To master it, get it right in another game. |
| poznane albo utrwalone, stopień zmieniony dzisiaj | Dziś już awansowało. Traf je jutro. | It moved up today. Get it right tomorrow. |
| pozostałe | Traf to słowo jeszcze raz. | Get this word right once more. |

Pozostałe napisy: Postępy / Progress, Wstecz / Back, Rekordy / Records,
Arena: seria / Arena: streak, Kopalnia: poziom / Mine: level, Medal kopalni / Mine medal
(brak, brązowy, srebrny, złoty / none, bronze, silver, gold), Ruda / Ore,
Ten tydzień / This week, Dobre odpowiedzi: {n} / Right answers: {n},
Pn Wt Śr Cz Pt So Nd / Mo Tu We Th Fr Sa Su.

**Rozdziały i strony (W-119):** w wierszu nagłówka panelu słówek nazwa zestawu (26 px, dłuższa w 2 liniach po 20 px) stoi między
strzałkami w lewo i w prawo (44×44, trójkąt rysowany w kodzie), a „Opanowane 9 z 39” po prawej.
Najwyżej 30 kafelków na stronie w 960 px (5 kolumn × 6 rzędów, wysokość min. 44); na szerszym
ekranie więcej kolumn. Gdy stron jest kilka, w prawym dolnym rogu panelu, w miejscu podpowiedzi,
stoi przycisk „1/2” (72×44), który pokazuje następną stronę, a po ostatniej pierwszą. Podpowiedź
zwęża się o ten przycisk. Napis, który nie mieści się w linii, dzieli się na spacji albo po łączniku na 2 linie po 20 px
(„great-” / „grandmother”).
Zmiana rozdziału wraca na stronę 1 i czyści podpowiedź.

### 5.5 Warsztat (W-111)

Okienko `src/ui/mineWorkshop.ts` nad kopalnią, układ w `mineLayout.ts` (`layoutMineWorkshop`).
Panel 880×444 na środku bezpiecznego obszaru, jak inne okienka (`ModalPanel`). Położenie od lewego górnego rogu panelu:

| Element | x, y, szerokość × wysokość | Wygląd |
|---|---|---|
| Tytuł „Warsztat” | 20, 24 | Press Start 2P 24 px, `#ffd166` |
| „Ruda: 240” | do prawej, 20 od brzegu, 22 | VT323 30 px, liczba `#ffd166` |
| 3 karty: kilof, lampa, podpora | 20, 308 i 596; 64; 264×290 | tło `#241f3d`, ramka 2 px `#4a4270`, róg 10 |
| „Zamknij” | środek, 366, 200×64 | `PixelButton` |

Gdy marginesy iPhone'a zwężają panel poniżej 880, karty i odstępy zmniejszają się równo (karta min. 240).

Karta od góry (y w karcie): rysunek 96×96 w kolorze kupionego poziomu (10), nazwa 30 px (114),
kwadraciki 16×16 z ramką `#ffd166`, pełne za kupione poziomy (148), opis 22 px `#c9c1f0` (174),
wartość teraz, mały trójkąt w prawo i wartość po zakupie 26 px (198), przycisk 240×50 (230).
Trójkąt rysuj w kodzie, bo VT323 nie ma strzałki. Na najwyższym poziomie widać tylko obecną wartość.

| Przycisk | Kiedy | Po polsku | Po angielsku |
|---|---|---|---|
| `#ffd166`, napis `#241a2c` 28 px | można kupić | Kup: {cost} | Buy: {cost} |
| `#2a2545`, ramka `#4a4270`, napis `#c9c1f0` 22 px | brakuje słówek (sprawdzane najpierw) | Opanuj {need} słówek (masz {n}) | Master {need} words (have {n}) |
| jak wyżej | brakuje rudy | Kosztuje {cost}, brakuje {n} | Costs {cost}, need {n} more |
| jak wyżej | najwyższy poziom | Najwyższy poziom! | Top level! |

| Ulepszenie | Nazwa | Opis | Wartości |
|---|---|---|---|
| kilof | Kilof / Pickaxe | Więcej rudy z każdej skały: / More ore from each rock: | +0%, +25%, +50%, +100% |
| lampa | Lampa / Lamp | Czas na wybór skały: / Time to pick a rock: | 10 s, 12 s, 14 s, 16 s, 18 s, 20 s |
| podpora | Podpora / Support | Pęknięcia do zawalenia: / Cracks before collapse: | 3, 4, 5 |

- **Rysunki** (`src/data/workshopArt.json`, 16×16, znak = kolor): `1` i `2` to metal, kolory z `materials`
  według kupionego poziomu (0 żelazo, 1 brąz, 2 srebro, 3 złoto, 4 diament, 5 rubin), reszta z `palette`, `.` = przezroczysty.
  Lampa na poziomie 4 i 5 ma osobne rysunki w `levelArt` (W-178): kryształ i słońce z promieniami.
  Nie zmieniaj rysunków. Kilof bohatera używa tego samego rysunku w miejscu kafelka 115, z tą samą
  skalą, obrotem i punktem obrotu; na poziomie 0 wygląda jak dotąd.
- **Okienko przystanków:** w dolnym rzędzie trzy przyciski 216×64 z odstępem 16: „Anuluj”, „Jak grać?”, „Warsztat”.
- **Podsumowanie:** trzy przyciski w rzędzie: „Jeszcze raz”, „Warsztat”, „Wróć”. „Zamknij” wraca do okienka, z którego gracz przyszedł.
- **Po zakupie:** nowy kolor rysunku, kwadracik się wypełnia, rysunek na chwilę rośnie (skala 1.15, 200 ms) i gra dźwięk `stars`.
- **Ekran „Postępy”:** wiersz „Zebrana ruda” zmienia się na „Ruda” / „Ore”, bo liczba może teraz maleć.

### 5.6 Wybór rozdziału (W-116)

Gracz widzi nazwy zestawów, nigdy numery rozdziałów.

**Przycisk** 150×56 między górnym paskiem a „Postępy”, odstępy 12 px: w 960×540 pasek ma x 12
i szerokość 544, przycisk x 568. Tło `#2a2545`, ramka 3 px `#ffd166`, nazwa zestawu
VT323 26 px, a gdy się nie mieści, w 2 liniach po 20 px. Gdy przy marginesach iPhone'a tytuł i „Opanowane X z Y”
nie mieszczą się obok siebie, tytuł ma 16 px.

**Okienko** (`ModalPanel`) 880×496 na środku bezpiecznego obszaru; położenie od rogu panelu:

| Element | x, y, szerokość × wysokość | Wygląd |
|---|---|---|
| Tytuł „Wybierz zestaw” / „Choose a word set” | 20, 22 | Press Start 2P 24 px, `#ffd166` |
| „Ten, który masz teraz w szkole” / „The one you have at school now” | do prawej, 20 od brzegu, 24 | VT323 24 px, `#c9c1f0` |
| 9 kafli, 3×3 | 20 + 284 × kolumna, 64 + 116 × rząd, 272×106 | tło `#241f3d`, ramka 2 px `#4a4270`, róg 10; wybrany: tło `#3a3163`, ramka 4 px `#ffd166` |
| „Zamknij” / „Close” | środek, 420, 200×60 | `PixelButton` |

Kafel: nazwa VT323 25 px w y 6, pasek krainy bez
napisu 14 px w y 37, „Opanowane X z Y” 22 px w y 54, żółte „Zguby 2/7” 22 px w y 78 (W-197), medal kopalni (koło 22 px) w prawym dolnym rogu,
gdy jest zdobyty. Węższy panel: kafle i odstępy zmniejszają się równo (kafel min. 232).

| Rozdział (w danych) | Po polsku | Po angielsku |
|---|---|---|
| 0 | Kolory i zwierzęta | Colours and animals |
| 1 | Liczby i szkoła | Numbers and school |
| 2 | Ludzie i kraje | People and countries |
| 3 | Rzeczy i ubrania | Things and clothes |
| 4 | Rodzina i zamek | Family and a castle |
| 5 | Co umiem robić | What I can do |
| 6 | Jedzenie | Food |
| 7 | Mój dzień | My day |
| 8 | Miasto i przygody | Town and adventures |

### 5.7 Kuźnia (W-101)

Współrzędne w 960×540. Na szerszym ekranie środek (x = 480) jest na środku ekranu, a elementy opisane
jako „lewy” i „prawy brzeg” trzymają się marginesów iPhone'a. Napisy VT323, tytuły Press Start 2P 24 px.

**Rysunki** (`public/assets/forge/`, skala 3, bez wygładzania):

| Plik | Rozmiar | Jak użyć |
|---|---|---|
| `forge-backdrop.png` | 428×240 | tło, środek x = 214 pliku na środku ekranu, góra na 0; poza nim kolor `#1a1220` |
| `forge-fire.png` | 3 klatki 46×34 | ogień w palenisku: lewy górny róg 66, 192; klatka co 140 ms |
| `forge-upgrades.png` | 3×4 pola 24×24 | kolumny: miech, palenisko, stojak (nieużywany od W-160); wiersze: poziom 0–3 |
| `forge-house.png` | 68×80 | budynek na mapie (5.8) |

**Kucie:**

| Element | x, y, szerokość × wysokość | Wygląd |
|---|---|---|
| Wyjście | lewy brzeg + 12, 10, 56×56 | `PixelButton`, strzałka w lewo rysowana w kodzie |
| Karta i jakość | lewy brzeg + 80, 10, 300×56 | tło `#14121f` 0.85, „Kuję: Iskry” w kolorze drużyny, pod spodem „na brąz” |
| Postęp | prawy brzeg − 312, 10, 300×56 | 5 kwadratów 26×28 i koło (hartowanie) co 34 px: gorące `#ff9a3d`, wystygłe `#6b7a94`, bieżące `#ffd166` z białą ramką, reszta `#3a3358`; po prawej „na czas 2 z 3” (licznik staje na potrzebnej liczbie) |
| „?” i głośnik | prawy brzeg − 368 i − 424, 14, 48×48 | samouczek i wyciszenie |
| Tablica | 265, 80, 430×96 | drewno `#7d492e`/`#c98450`, środek `#2b2338`, zdanie 32 px (dłuższe niż 32 znaki w 2 liniach 26 px) |
| Forma | 370, 72, 220×28 | tło w kolorze drużyny, napis `#14121f` |
| Pasek ciepła | 310, 188, 340×24 | od `#7a2226` przez `#c0412c`, `#ff8a3d` i `#ffd166` do `#fff3c4`, skraca się od prawej |
| Napis pod paskiem | 310, 216, 340×24 | 22 px, `#ffd9a8` |
| Żelazo | 210, 266, 540×54 | słowa 32 px od lewej, wolne miejsca to kreski 52×5; żużlu nie liczymy do miejsc |
| Bohater | 296, 350, 64×64 | kafelek dungeon 85, młot (117) po prawej ręce, zamach 200 ms jak kilof |
| Miech | lewy brzeg + 12, 330, 150×84 | rysunek 60×60, „Miech”, „1 z 2”; pod ramką „rozgrzej i posłuchaj” |
| Płytki | środek, y 452 (jeden rząd) albo 426 i 480 (dwa), wysokość 50 | szerokość = napis + 36, min. 76, odstęp 12; drugi rząd, gdy razem ponad 720; pod nimi tło `#14121f` 0.8, 740 szerokości |

Kolory płytki: góra `#c6cede`, środek `#a4aec4`, dół `#5e667c`, ramka `#1a1220`, napis `#1a1220` 32 px.
Użyta ma przezroczystość 0.18, podpowiadana ramkę 4 px `#ffd166` z poświatą, żużel `#d46a7c`.

| Ciepło | Żelazo (góra, środek) | Napis pod paskiem (PL / EN) |
|---|---|---|
| od 75% | `#fff6cf`, `#ffe27a` | Kuj, póki gorące! / Strike while it's hot! |
| od 50% | `#ffd98a`, `#ffab3d` | Kuj, póki gorące! / Strike while it's hot! |
| od 25% | `#ff9a4a`, `#e8602a` | Stygnie! Kuj dalej. / Cooling down! Keep going. |
| powyżej 0 | `#c0412c`, `#8a2a26` | Stygnie! Kuj dalej. / Cooling down! Keep going. |
| 0 | `#6b687c`, `#4c5368` | Żelazo wystygło. Dokończ na spokojnie. / The iron is cold. Take your time. |

Napis na żelazie: `#3a1a08`, a poniżej 25% `#ffe3d0`. Iskry: 9 kwadratów `#ffd166` i `#fff6cf` nad żelazem, 250 ms.

**Hartowanie:** ta sama tablica z napisem „Hartowanie” i zdaniem z luką; bez paska ciepła, żelaza, miecha
i płytek. Karta 92×112 nad beczką (719, 92), po dobrej odpowiedzi zjeżdża 60 px do wody i leci para
(kwadraty 12–20 px, `#e8f4ff`). Bohater 640, 310. Cztery odpowiedzi 308×54: x 164 i 488, y 412 i 474.

**Wynik:** przyciemnione tło 0.6, panel 150, 46, 660×448. Po lewej karta 164×226 (218, 134), po prawej wiersze
26 px: zdania na czas, zmiana działania karty („2”, trójkąt, „3”), zapłacona ruda, ile zostało, do 2 zdań do powtórki.
Przyciski 270×68 na y 444: „Kuj dalej” (żółty) i „Album”. Po nieudanym kuciu zamiast karty wystygłe żelazo, „Ruda zostaje”
i przycisk „Jeszcze raz”.

**Album** (tło przyciemnione 0.72): wyjście jak w kuciu, tytuł „Kuźnia” 84 od lewego brzegu, „Ruda: 240” 30 px, „?” i przycisk
„Rozbudowa” 170×56 przy prawym brzegu. Wiersze drużyn na y 80, 222, 364: po lewej (x 20, szer. 112) nazwa drużyny i forma,
karty 102×132 od x 136 co 110. Karta: pasek drużyny 26 px (nazwa 20 px; w 2 liniach 38 px), rysunek 48×48, na dole
trzy kwadraciki 18×14 jakości. Ramka 4 px: brąz `#c97b3f`, srebro `#c6d2e6`, złoto `#ffc53d`, niewykuta `#4a4270` z szarym
rysunkiem; „?” ma przezroczystość 0.75. Wybrana ma dodatkową ramkę `#ffd166`. Po prawej panel karty 696, 80, 244×416:
karta, następna jakość (y + 154), napis o arenie (y + 216), ile na czas (y + 308) i przycisk „Kuj” (y + 346).
Karta z talii na arenie ma nad kwadracikami żółty napis „w talii” 66×18 (W-161).

**Rozbudowa:** okienko jak warsztat (5.5), tytuł „Rozbudowa kuźni”, dwie karty na środku, rysunki 96×96 z `forge-upgrades.png`.

| Ulepszenie | Nazwa | Opis | Wartości |
|---|---|---|---|
| hearth | Palenisko / Hearth | Żelazo stygnie wolniej: / Iron cools slower: | +0%, +20%, +40%, +60% |
| bellows | Miech / Bellows | Rozgrzania w jednym kuciu: / Reheats per forging: | 1, 2, 3 |

**Teksty:**

| Po polsku | Po angielsku |
|---|---|
| Kuźnia | Forge |
| Album: {n} z {all} | Album: {n} of {all} |
| Kuję: {card} / na brąz, na srebro, na złoto | Forging: {card} / bronze, silver, gold |
| na czas {n} z {need} | on time {n} of {need} |
| Ułóż na czas: {n} z {all} | On time: {n} of {all} |
| w talii / wejdzie do talii | in deck / joins your deck |
| Zdanie / Przeczenie / Pytanie | Sentence / Negative / Question |
| Zdania / Przeczenia / Pytania (album) | Sentences / Negatives / Questions |
| rozgrzej i posłuchaj | heat up and listen |
| Żużel: to słowo nie pasuje | Slag: this word doesn't fit |
| Hartowanie / Dobra odpowiedź hartuje kartę | Quenching / The right answer hardens the card |
| Brązowa karta! / Srebrna karta! / Złota karta! | Bronze card! / Silver card! / Gold card! |
| Prawie! Ruda zostaje. | Almost! You keep your ore. |
| Do powtórki wróci: | Coming back to practise: |
| Kuj dalej / Jeszcze raz / Album | Keep forging / Try again / Album |
| Kuj: {cost} | Forge: {cost} |
| krok do srebra (przy brązie) | a step to silver |
| W talii na arenie. Srebro i złoto od razu ją wzmacniają. | In your arena deck. Silver and gold make it stronger right away. |
| Poza talią: masz 3 lepsze. Ulepsz ją, żeby weszła. | Not in the deck: 3 cards are better. Upgrade it to get in. |
| 3 najlepsze wykute karty zastępują Uderzenia na arenie. | Your 3 best forged cards replace Strikes in the arena. |
| Przerwać kucie? Ruda zostaje. / Kuj dalej / Wyjdź | Stop forging? You keep your ore. / Keep forging / Leave |

„Pytanie” jest tu nazwą formy gramatycznej, więc W-25 tego nie zabrania.

**Samouczek** (układ jak 5.3): każda strona ma obrazek z tych samych rysunków i jedno zdanie.

| Strona | Po polsku | Po angielsku |
|---|---|---|
| 1 | Przeczytaj polskie zdanie i dotykaj angielskich słów po kolei. | Read the Polish sentence and tap the English words in order. |
| 2 | Ułóż zdanie na czas, zanim żelazo wystygnie! | Finish the sentence on time, before the iron gets cold! |
| 3 | Miech rozgrzewa żelazo i czyta całe zdanie. | The bellows heat the iron and read the sentence aloud. |
| 4 | Zrób na czas {need} z {all} zdań, a karta będzie lepsza. | Finish {need} of {all} sentences on time to make the card better. |
| 5 | Trzy najlepsze wykute karty same wchodzą do talii na arenie. | Your three best forged cards join your arena deck by themselves. |

### 5.8 Mapa z trzema grami (W-133)

Mapa ma dziś cztery gry i się przesuwa: zmiany w stosunku do tego opisu są w 5.10.

Liczby sprawdzone w próbnej wersji: wszystkie testy mapy przechodzą. Pliki `worldMapArt.ts` i `worldMap.ts`:

- `WORLD_DOORS`: arena x 109, forge x 214, mine x 437 (przed W-150: 331); `ARENA_X` 61.
- `PEAKS`: `[296, 58, 30]`, `[370, 54, 26]`, `[334, 94, 46]`; każdy punkt `ORE_SPOTS` 48 w prawo.
- `shore`: szerokość wyspy 200 zamiast 184; droga `onPath` od x 40 do 396.
- Usuń oba domy (`houseTiles`) i ich dym. `forge-house.png` w 180, 65; dym w 233, 64.
- `DETAILS`: town 83 w 266, 124; town 57 w 38, 134; town 29 w 160, 104; town 106 w 384, 134; dungeon 82 w 252, 130; bez town 104.
- `HERO_HOME`: x 169, y `WORLD_GROUND_Y` − 2.
- `menuLayout.ts`: do 3 pól w jednym rzędzie, przy trzech polach szerokość najwyżej 320.
- `games.json`: kuźnia między areną i kopalnią, ikona `kenney-tiny-dungeon/Tiles/tile_0117.png`.
- Nowa lista `trees` w `worldTrees.json`:

```json
    ["tallGreen", 46, 70], ["smallGold", 80, 58], ["round", 92, 56], ["tallGreen", 104, 56],
    ["smallGreen", 118, 56], ["tallGold", 138, 54], ["round", 152, 60], ["tallGreen", 168, 56],
    ["smallGreen", 186, 58], ["round", 250, 56], ["smallGold", 268, 58], ["smallGreen", 286, 60],
    ["tallGreen", 264, 88], ["round", 250, 92], ["tallGreen", 166, 92], ["smallGold", 254, 112],
    ["smallGreen", 34, 86], ["tallGreen", 46, 112], ["round", 32, 108], ["round", 390, 84],
    ["smallGreen", 394, 102], ["smallGold", 82, 172], ["tallGreen", 44, 184], ["round", 60, 190],
    ["smallGreen", 32, 170], ["tallGreen", 368, 186], ["round", 128, 214],
    ["smallGold", 146, 216], ["smallGold", 378, 78]
```

### 5.9 Osiągnięcia (W-135–W-137)

Scena `Achievements`, układ w `src/systems/achievementsLayout.ts`, tło `#14121f`. Wymiary dla 960×540:

- **Wejście:** w „Postępach” przycisk 248×58 w prawym górnym rogu: moneta (miasteczko 93, ×3) i „Osiągnięcia 7/24”.
- **Góra:** „Wstecz” 120×54 (wraca do „Postępów”), tytuł 24 px na środku, „Zdobyte: 7 z 24” po prawej (26 px).
- **Kafelki:** 4 wiersze po 6, od y = 74, najmniej 120×86; nazwa grupy po lewej 28 px (arena `#ff7a55`,
  kopalnia `#8ef0b0`, kuźnia `#ffd166`, nauka `#5aa9e6`). Obrazek 16×16 ×3, nazwa 20 px, pasek postępu 9 px.
  Zdobyty: tło `#241f3d`, ramka `#ffd166`, pasek `#8ef0b0`. Niezdobyty: tło `#1b1730`, ramka `#4a4270`,
  szary obrazek, pasek `#8b7fd0`. Wybrany ma białą obwódkę.
- **Opis na dole:** pasek 60 px: obrazek, nazwa i warunek, po prawej postęp i nagroda. Zanim gracz coś
  wybierze: podpowiedź albo suma zaległych nagród.
- **Komunikat po grze:** `src/ui/achievementBanner.ts`, 420×84, ramka 4 px `#ffd166`, obrazek ×4, dźwięk `stars`,
  znika po 6 s. Arena: pod przyciskami. Kopalnia: nad przyciskami. Kuźnia: obok karty.

### 5.10 Przystań (W-99, W-138–W-144)

Scena `Harbour`, układ w `src/systems/harbourLayout.ts`, widoki w `src/ui/harbour*.ts`. Wszystko rysuje kod gry.

- **Tło:** niebo w kolorze pory dnia (rano, dzień, wieczór), fale od y = 196, pomost z bohaterem po lewej.
  Szersze niż 960 px okno pokazuje więcej morza.
- **Pomost** (pierwszy ekran): „Wypłyń!”, kosz z liczbą ryb i ich wartością, „Sprzedaj”, „Zupa”, „Kanapka”,
  „Album ryb”, „Szopa rybacka”, monety. Pod „?” samouczek.
- **Wyprawa:** góra 62 px: wyjście, numer rzutu, kosz. Najpierw wybór odległości, potem „Słuchaj” i „Wolno”
  i ryby ze znaczeniami na tabliczkach. Ryby kołyszą się o 34 px i nigdy na siebie nie nachodzą.
  Każda ma cień innego gatunku; wybrany cień to ta sama ryba, którą potem widać w holu i na wyniku (W-152).
- **Hol:** pionowy tor z zielonym polem i rybą, obok pasek postępu. Działa dotknięcie w dowolnym miejscu ekranu.
- **Wynik rzutu:** ryba, długość w cm, „Nowy gatunek!” albo „nowy rekord!”, para słów PL i EN.
- **Album:** 18 pól, po 6 na odległość; niezłowione jako ciemny kształt.
- **Pas wielkiej ryby** (W-194): na pomoście nad koszem, 760×54, cień pływa w miejscu; po prawej złoty „Wielki połów!”
  albo „Pocztówka” (214×46). Kosz ma pod nim 142 px wysokości, do 8 gatunków z nazwami.
- **Wielki połów** (W-195): ekrany zwykłej wyprawy wieczorem, ryba w holu w skali 7, Czekuś z podbierakiem przy szopie.
  Pożegnanie: dymek EN i PL na górze, tańczący Czekuś po lewej, ryba po prawej. Pocztówka 620×400, pod nią
  „Na pomost” i „Dalej: …”.
- **Mapa główna:** wyspa ma od W-150 686 px szerokości (środek x = 273), przystań na wschodnim brzegu: drzwi x = 542,
  pomost 510, 139, 86×12, rybak z wędką. Pola gier w jednym rzędzie co `cardStep`, 3 widoczne, gdy każde ma
  co najmniej 280 px. Strzałki 48×64 po bokach pokazują się tylko wtedy, gdy jest dokąd przesunąć.
  Ruch ponad 14 px to przesuwanie, a nie dotknięcie pola.

### 5.11 Bazar (W-100, W-145–W-150)

Scena `Bazaar`, miejsca przycisków w `src/systems/bazaarLayout.ts`, widoki w `src/ui/bazaar*.ts`. Pole 960×540 stoi na
środku, szersze okno pokazuje więcej placu. Wszystko poza kafelkami Kenney rysuje kod gry.

- **Tło:** plac z domami i straganami, u góry pasiasty daszek, na dole lada (y od 339). Prezenty: lampiony i proporczyki
  pod daszkiem po lewej, kwiaty na blacie.
- **Poranek (W-159):** po lewej tablica z 3 karteczkami, każda z okienkiem 68×68 na wybrany towar („?”, gdy puste), bieżąca
  w złotej ramce. Po prawej „Wybierz towar dla: Lily”, licznik „1 z 3” i 10 towarów 102×138 z kwadracikiem wyboru, niżej
  „Otwórz stragan”. Na pasku: gwiazdki, monety, „Stali klienci”, „Rozbudowa”, „?”.
- **Klient:** postać 128 px z imieniem, za nią kolejka; dymek 556×100 z głośnikiem 56×56, pod nim pasek cierpliwości
  z podpisem (zielony, żółty poniżej połowy, czerwony poniżej 20%).
- **Lada:** do 8 towarów 92×122 z ceną, obok „Sorry, I haven't.” i herbata. Podany towar leży na blacie, dotknięcie
  go cofa. „Here you are.” od 3 gwiazdek.
- **Cena:** metka z kwotą i 3 odpowiedzi 296×80.
- **Zapłata:** „Anything else?” i „Goodbye!” z krótkim opisem, co się stanie.
- **Koniec dnia:** panel 840×498; klienci dnia z sercami, nowi stali klienci w złotej ramce.
- **Stali klienci:** 12 pól 100×210, po prawej szczegóły; nieznany klient to ciemny kształt.
- **Rozbudowa:** wspólne okienko ulepszeń z dodatkowym przyciskiem wymiany obok „Zamknij”.
- **Mapa główna:** drzwi bazaru x = 320, stragany w `BAZAAR_STALLS`.

### 5.12 Szkoła (W-155–W-157)

Scena `School`, miejsca w `src/systems/schoolLayout.ts`.

- **Pasek:** „Wstecz” po lewej, tytuł na środku, „Gwiazdki: 5 z 32” po prawej.
- **Siatka:** 4×4 kafelki na całą szerokość bez marginesów telefonu. Kafelek: nazwa tematu 26 px, przykład po angielsku 21 px, na dole 2 gwiazdki albo „Wkrótce”; ukończona z pomyłkami przed W-206 ma napis „Ukończona” `#c9c1f0` (W-206).
- **Stany:** gotowa lekcja ma ramkę `PixelButton`, polecana złotą ramkę i napis „Polecana”, lekcja bez treści jest przygaszona i nie reaguje.
- **Mapa główna:** Szkoła stoi między areną i kuźnią (`schoolTiles` w `worldMapArt.ts`), tablica ABC i dwoje uczniów w `worldMap.ts`. Wszystko od kuźni w prawo przesunięte o 106.

### 5.12.1 Kłódki i premia (W-184, W-185)

- **Kłódka** 64×84 px na budynku, 60 px nad tabliczką (`src/ui/padlock.ts`). Po lekcji mapa przesuwa się do otwartej gry, kłódka drży, kabłąk odskakuje i całość znika (razem ok. 2 s).
- **Tabliczka zamkniętej gry:** „Lekcja: …”, „Lekcje do klucza: 0 z 2”, przycisk „Ucz się”.
- **Dopisek o nowych zdaniach** (W-189): nad tabliczką otwartej kopalni i przystani, dwa wiersze złotym 22 px na ciemnym tle, 8 px odstępu (`src/ui/gameCard.ts`).
- **Koniec lekcji:** „Masz klucz! Kopalnia, Przystań” zamiast objaśnienia gwiazdek. Z pomyłkami: „Almost!”, „Klucz i gwiazdka są za lekcję bez pomyłki.” i „Jeszcze raz” (W-206).
- **Pasek premii** (`src/ui/keyBonusToast.ts`): u góry, 48 px, znika po 4,5 s; po tańcu Czekusia, na bazarze 95 px w prawo od środka. W kopalni premia stoi w wierszu rudy w podsumowaniu.

### 5.12.2 Magiczne ziemniaki (W-202–W-204)

- **Rysunki:** `public/assets/potatoes/`, skrypt `tools/make-potatoes.py`. Ziemniak 44×44, tło 170×62, oba ×4, więc tło wypełnia scenkę 680×248. W lekcji rysuje je `ui/potatoStage.ts`.
- **Powitanie:** ziemniak wskakuje z góry i się kołysze, po prawej dymek z ogonkiem. U góry nazwa lekcji, pod nią imię ziemniaka.
- **Czekuś:** ×5, wjeżdża z prawej; najpierw jego dymek, potem odpowiedź ziemniaka.
- **Koniec lekcji:** tło ziemniaka, dymek z pochwałą i gwiazdki po prawej. Gdy jest nowa kartka, na dole tylko „Dalej”, a po niej „Gotowe”.
- **Kartka:** 236×236, obrazek i imię, ramka 4 px `#8b7fd0`, złota 6 px `#ffd166`. Obok zdanie po angielsku 34 px `#ffd166` i tłumaczenie 25 px na przyciemnionym tle.
- **Album:** scena `Potatoes`, miejsca w `systems/potatoesLayout.ts`. Siatka 6×3: 17 kartek (obrazek ×2) i pole „Złote 3/17”, na dole okienko ze zdaniem. Gdy pełna nazwa nie mieści się w polu, jest krótsza (`short` w `potatoes.json`).

### 5.13 Czekuś (W-167–W-170)

- **Rysunek:** 26×26 pikseli w skali 3 (78 px), oddycha i mruga co ok. 3 s.
- **Mapa:** x = 274 między Szkołą i kuźnią, nad polami gier. **Arena:** między bohaterem a stołem, dół za murem (y = 131); na nagrodzie i końcu runy go nie ma. **Przystań:** x = 40 przy szopie, w albumie ryb go nie ma.
- **Minigry:** `ui/visitorPeek.ts`; wjeżdża z prawej w 350 ms, 6 px od krawędzi, góra na y = 74, dymek pod nim, żeby nie zasłaniał pytania.
- **Dymek:** kremowy z obrysem, zdanie 26 px w języku z ustawienia „Kwestie postaci”, zawijane do 280 px, nagrody 22 px („Nowa czapka!”, „+25 rudy”), licznik „Spotkania do nagrody: 2” 20 px; znika po 4,5 s, ale nie wcześniej niż skończy się nagranie. Na mapie nad głową, na arenie i w przystani po prawej, żeby nie zasłaniał serc ani powrotu.

- **Wprowadzenie** (W-199, `systems/intro.ts`, `ui/introTour.ts`): mapa przyciemniona `#0a0913` 78%, pokazywane miejsce jasne w pulsującej złotej ramce 5 px. Czekuś 38×30 w skali 5 z łapką w stronę tego miejsca, dymek 370×156 (30 px) z 6 kropkami kroków, pod nim „Pomiń” 130×56 i „Dalej” 224×56. Szkoła i przystań są przesuwane do brzegu ekranu, a Czekuś stoi obok. „Jak grać?” 150×44 w prawym górnym rogu „Ustawień”.

- **Prośba na mapie** (W-200, `ui/visitorRequest.ts`): Czekuś siedzi w przerwie za środkowym z widocznych pól. Dymek jak zwykle, pod zdaniem czerwone 22 px „Najpierw lekcja: …”, na dole „Brzuch:” 22 px i pasek 100×14 (zielony = najedzony), a przy lewym górnym rogu jedzenie 16×16 ×2,5 w złotym kole 52 px. Najedzony ma zamknięte oczy i „Zzz... Najadłem się. Dzięki!”.
- **Pasek posiłku** (W-201, `ui/visitorMeal.ts`): u góry, 72 px, Czekuś ×2, „Czekuś zjadł rybę.”, brzuch i jedzenie ×3, które leci do pyszczka; 4,5 s. Paski u góry pokazują się po kolei (`ui/topToast.ts`).

### 5.14 Zdobycze i taniec Czekusia (W-174, W-175)

- **Wejście:** w „Postępach” obok „Wstecz” przycisk 168×58: Czekuś w swojej czapce ×2 i „Czekuś 3/77” w dwóch liniach. Tytuł ma przez to 200 px zamiast 300.
- **Ekran:** układ osiągnięć (5.9, `layoutAchievements`) z 4 wierszami po 7 pól: czapki `#ff7a55`, pamiątki `#8ef0b0`, tańce `#ff9ec4`, a czwarty to jedno szerokie pole „Zguby z kopalni” `#ffd166` z 7 rzeczami. Obrazki: czapka 26×26 do ×3, pamiątka 16×16 do ×4, taniec 38×30 do ×2; skala maleje do całej liczby, która mieści się nad nazwą. Zdobyte ze złotą ramką, niezdobyte jako kształt `#453d6b`, wybrane z białą ramką.
- **Zguby zestawu** (W-197): po dotknięciu czwartego rzędu, ten sam układ z 2 wierszami po 4 pola: 7 zgub 16×16 do ×5 i przycisk „Następny zestaw”; nazwa zestawu po lewej, „Zdobyte: 4 z 7” u góry. Rysunki w `systems/findArt.ts`, a rzeczy znane z bazaru mają rysunek towaru.

  | Zestaw | Zguby w kolejności odkopywania |
  |---|---|
  | Kolory i zwierzęta | pudełko (box), myszka (mouse), czasopismo (magazine), żaba (frog), domek (house), wąż (snake), dinozaur (dinosaur) |
  | Liczby i szkoła | ołówek (pencil), gumka (rubber), linijka (ruler), książka (book), tornister (schoolbag), tablica (board), krzesło (chair) |
  | Ludzie i kraje | kredka (crayon), temperówka (sharpener), klej (glue stick), taśma klejąca (sticky tape), flet (recorder), pudełko na lunch (lunch box), tablica ogłoszeń (noticeboard) |
  | Rzeczy i ubrania | skarpetka (sock), parasol (umbrella), grzebień (comb), klucz (key), aparat (camera), słuchawki (headphones), pilot (remote) |
  | Rodzina i zamek | korona (crown), król (king), zdjęcie rodziny (family photo), rude włosy (red hair), strach na wróble (scarecrow), zamek (castle), mózg (brain) |
  | Co umiem robić | kij (stick), farba (paint), narty (skis), łyżwy (ice skates), samochód (car), deska surfingowa (surfboard), pianino (piano) |
  | Jedzenie | marchewka (carrot), cytryna (lemon), ser (cheese), grzyb (mushroom), truskawka (strawberry), ananas (pineapple), ciasto (cake) |
  | Mój dzień | szczoteczka (toothbrush), komórka (mobile), piłka (volleyball), telewizor (TV), namiot (tent), kombinezon kosmiczny (space suit), rakieta (rocket) |
  | Miasto i przygody | bilet (ticket), różdżka (magic wand), znak stop (stop sign), nagroda (prize), przystanek (bus stop), pociąg (train), skarb (treasure) |

- **Taniec:** `ui/visitorDance.ts`, nad podsumowaniem i komunikatem o osiągnięciu, tło `#0d0b16` 94%. Czekuś ×7 stoi na 72% wysokości, podłoga 8×2 pola 64×26, nutki po bokach. Najpierw 0,7 s na fanfarę wygranej, potem 16 kroków po 250 ms. Dotknięcie działa po 350 ms.

### 5.15 Żarty Czekusia (W-176, W-177, W-179–W-182)

- **Haczyk:** ekran `hooked` w `HarbourScene`, widok `drawHooked`: Czekuś ×6 na żyłce w (470, 300), kołysze się o 8 px i 6°, dymek 330×92 po prawej, tabliczka „To nie jest ryba!” 500×90 u góry, „Dalej” 220×60 działa po 700 ms.
- **Kolejka:** ekran `guest` w `BazaarScene`, widok `drawGuest`: Czekuś ×5 w miejscu klienta, jeden żółty przycisk 390×84: „Can I help you?”, a po odpowiedzi „Goodbye!”.
- **Winda:** `ui/visitorLift.ts`, cały ekran `#0d0b16`. Drewniana kabina 380×320 pośrodku, belki szybu uciekają w górę, bohater ×6 po lewej, Czekuś ×6 ze wzrokiem w górę po prawej, dymek nad nim po 0,9 s. Dotknięcie działa po 400 ms.
- **Drzemka:** `ui/visitorNap.ts`, Czekuś ×4 na boku, z zamkniętymi oczami, na przycisku „Graj”, obok gasnące „Chrr...”. Dotknąć można całego pola. Obudzony stoi nad tabliczką z dymkiem, potem odsuwa się w lewo i znika.
- **Ucieczka wroga:** `ui/visitorScare.ts`, tryb `scare` w `BattleScene`. Bez tablicy na środku i bez kart; Czekuś ×4 podskakując idzie z lewej na środek (1,3 s), po 0,6 s wróg drży i ucieka w prawo, potem dymek. Dotknięcie działa po 400 ms.
- **Karta w kuźni:** ekran `joke` w `ForgeScene`, widok `ui/forgeJokeView.ts`: panel jak przy wyniku kucia, karta 220×290 z Czekusiem ×6, dymek po prawej, żółty przycisk 340×68 „Oddaj moją kartę!”.

## 6. Dziennik drobnych zmian UI

Drobne poprawki wyglądu zgłoszone bezpośrednio agentowi dopisuj tutaj (data, co, dlaczego).
Jeśli zmiana dotyczy opisu wyżej, popraw też odpowiedni punkt.

| Data | Zmiana | Powód |
|---|---|---|
| 2026-12-21 | Karty w ręce bez obrotu, większe czcionki | rozmyte napisy na kartach |
| 2026-12-21 | Czcionki Press Start 2P i VT323, minimalne rozmiary i kontrast | cienka czcionka gubiła kreski liter |
| 2026-12-21 | Wiersz na efekt nad miniaturą na stole, nazwa miniatury zawijana do 2 linii | „+2 tarcze” nachodziło na podpis |
| 2026-12-21 | Rozdzielczość 960×540, tylko poziomo, nowy układ stref | napisy nachodziły na siebie na iPhonie w poziomie |
| 2026-12-21 | Przycisk „Koniec tury”, ikona zapowiedzi akcji wroga, plakietka tarczy wroga | tura wroga (W-12, W-14) |
| 2026-12-21 | Mocniejszy napis obrażeń bohatera (start w skali 1.3) | strata serca była mało widoczna |
| 2026-12-21 | Przyciski „Słuchaj” i „Słuchaj wolno” w okienku odpowiedzi (z ikoną głośnika) | wymowa słówka w walce (W-24) |
| 2026-12-22 | Licznik „Do pokonania: N” na środku paska górnego, mignięcie po pokonaniu wroga | licznik wrogów w runie (W-81) |
| 2026-12-22 | Zębatka w prawym górnym rogu ekranu startowego, okienko „Ustawienia” z 4 przełącznikami | ustawienia dźwięku i języka wrogów (W-80) |
| 2026-12-22 | Przycisk wyjścia (drzwi 44×44) za wyciszeniem w pasku górnym walki i okienko „Zostań” / „Wyjdź” | wyjście z walki do ekranu startowego (W-84) |
| 2026-12-22 | Piąty wiersz „Karty i wrogowie” (polski/angielski) w okienku „Ustawienia” | wybór angielskich tekstów kart i nazw wrogów (W-83) |
| 2026-12-23 | Pierwszy wiersz „Język gry” w okienku „Ustawienia”, 6 wierszy (odstęp 6 px), napisy ekranu startowego i okienka zmieniają się od razu | cała gra po polsku albo angielsku (W-92, W-93) |
| 2026-12-23 | W oknie „Talia” nazwy kart pod obrazkiem czcionką VT323 (min. 20 px, najwyżej 2 linie) i większe miniatury (84–120 px zamiast 78 px) | nazwy „Podwójny atak”, „Uderzenie” i „Zasłona” nachodziły na sąsiednie miniatury (W-51) |
| 2026-12-23 | Karty na ekranie wyboru z obrazkami z Kenney i poprawnym układem rekordu/medalu; skały w kopalni na kamiennych kafelkach; większe rysy poza lampą; listy podsumowania min. 5 wierszy; blokada dotknięć 350/400 ms | poprawki po zadaniu 2.33 (W-94–W-97) |
| 2026-12-23 | Mapa wyspy na ekranie wyboru, przycisk „Graj”, nowa grafika kopalni; pole dotyku skał i pól gier poprawione (było przesunięte w lewo i do góry) | ekran ma zachęcać do grania (W-104, W-105); dotknięcie prawego brzegu skały wybierało sąsiednią |
| 2026-12-23 | Samouczek kopalni „Jak grać?” (5 stron), przycisk „?” na pasku górnym i „Jak grać?” obok „Anuluj” w okienku przystanków | dziecko ma wiedzieć, o co chodzi w kopalni, i móc wrócić do zasad w każdej chwili (W-106) |
| 2026-12-23 | Samouczek kopalni: „Wstecz” liczy się od nowa po zmianie strony, obrazki 680×170 na całą szerokość okienka, teksty EN bez złamania w środku zdania | „Wstecz” lądowało w lewym górnym rogu, obrazki na siebie nachodziły, a strona 3 EN miała 3 linie i zakrywała kropki (W-106) |
| 2026-12-23 | Dźwięk młota przy każdej wybranej skale (własne `hit` i `hitDull`), zamach kilofa także przy złej skale, czytanie słowa po dobrej skale 200 ms po dotknięciu | uderzenia w kopalni nie było słychać (W-107) |
| 2026-12-23 | Jeden ekran główny zamiast ekranu startowego i wyboru: tytuł, „Opanowane” i pasek krainy na górnym pasku mapy, wersja i build na dole; tytuł 24 px zamiast planowanych 22 px | mapa od razu po wczytaniu (W-109); Press Start 2P tylko w wielokrotnościach 8 px |
| 2026-12-23 | Inny wygląd każdego poziomu kopalni: komora po obu stronach windy według ostatniej cyfry poziomu (barwy krainy i następnej), ściana i skały zależne od numeru poziomu, na złotej żyle 3× więcej złota w ścianie, zjazd obrazu w górę w 300 ms | poziomy wyglądały tak samo (W-108) |
| 2026-12-24 | Bez ekranu z tytułem przy uruchamianiu; do pojawienia się mapy widać tylko kolor morza | ciemny ekran z tytułem mignął na chwilę i nic nie wnosił, tytuł jest na mapie (W-109) |
| 2026-12-24 | Przycisk „Rozdział 3” i okienko „Wybierz rozdział” na ekranie głównym; w „Postępach” strzałki rozdziałów, strony kafelków i napisy w 2 liniach | gracz ćwiczy temat, który ma teraz w szkole (W-116, W-119) |
| 2026-12-24 | Nazwy zestawów („Jedzenie”) zamiast „Rozdział 6” na mapie, w okienku wyboru i w „Postępach”; w kopalni rysy obok siebie, kupione ulepszenia pod bohaterem, dobra odpowiedź w zielonej ramce do końca wymowy | numer nic nie mówi graczowi, rysy były rozrzucone po belce, następne słowo zagłuszało wymowę (W-116, W-120) |
| 2026-12-24 | Animowana lekcja this / that / these / those przed pierwszym takim pytaniem w kopalni i pod przyciskiem w „Jak grać?” | ruch pokazuje różnicę blisko i daleko, jeden i kilka, lepiej niż opis (W-122) |
| 2026-12-24 | Kuźnia na mapie między areną i kopalnią, bez dwóch domów; w „Postępach” 6 rekordów (album i medal kuźni), wiersze po 25 px | nowa mini gra (W-101, W-133) |
| 2026-12-24 | Ekran „Osiągnięcia” z przyciskiem w „Postępach”, komunikat na podsumowaniu trzech gier | cele na dłużej niż jedna gra (W-135–W-137) |
| 2026-12-24 | Przystań na mapie, pola gier w jednym rzędzie przesuwanym palcem albo strzałkami; w „Postępach” 7. rekord „Album ryb”, wiersze 22 px | nowa mini gra, a cztery pola nie mieszczą się obok siebie na telefonie (W-99, W-144) |
| 2026-12-24 | Bazar na mapie między kuźnią i kopalnią, szersza wyspa; w „Postępach” 8. rekord „Stali klienci”, wiersze 20 px | nowa mini gra (W-100, W-150) |
| 2026-12-25 | Szkoła na mapie i ekran 16 lekcji; z „Jak grać?” znika przycisk „this / that” | lekcji pod „Jak grać?” nie dało się znaleźć (W-155) |
| 2026-12-25 | W lekcjach dymki „Hi!”, „Yes!”, „Zzz” oraz bieg, taniec i sen postaci | widać, kto mówi i co się dzieje w scence (W-156) |
| 2026-12-25 | Wiersz „Muzyka” w „Ustawieniach”, wiersze 44 px zamiast 48 px | muzyka na ekranie głównym ma osobny wyłącznik (W-153) |
| 2026-12-25 | Wiersz „Głośność muzyki” z „-”, poziomem i „+” zamiast „Muzyka” wł./wył. | gracz sam dobiera głośność (W-154) |
| 2026-12-25 | Poranek bazaru: okienko na towar na każdej karteczce, licznik „z 3” zamiast „z 6” | nie było wiadomo, co zaznaczyć (W-159) |
| 2026-12-25 | Napis „Dotknij, aby zacząć” (ramka 620×96) na przyciemnionej mapie po uruchomieniu gry | bez pierwszego dotknięcia iPhone nie gra muzyki (W-158) |
| 2026-12-25 | Luka w zdaniu: jedno podkreślenie na każdy znak wyrazu, z odstępami | widać, jak długiego wyrazu brakuje (W-163) |
| 2026-12-25 | Obrazek grzyba w lekcjach ma jednego grzyba zamiast dużego i małego | dwa grzyby na obrazku myliły przy liczeniu (W-165) |
| 2026-12-25 | Tytuł „Wordholm” na pasku górnym i nowa ikona gry | nowa nazwa gry (W-166) |
| 2026-12-25 | Tytuł „WordHill” zamiast „Wordholm”, ikona bez zmian | lepiej brzmi (W-166) |
| 2026-12-25 | Lekcje gramatyki czekają na „Dalej” w każdej scence i po dobrej odpowiedzi | samoczynna zmiana ekranów była za szybka (W-156) |
| 2026-12-26 | Dopisek „Nowe zdania po lekcji: …” nad kopalnią i przystanią | gracz widzi, po co robić kolejne lekcje (W-189) |
| 2026-12-26 | Głębina ma podpis „zdania i słowa”; „Daje klucz” także przy lekcjach z innych zestawów | gra pyta tylko o gramatykę z ukończonych lekcji (W-188) |
| 2026-12-26 | Okienko „Potrzebny klucz” przed lekcją z mapy; po zdobyciu klucza samo „Gotowe” na środku | lekcja nie zaczyna się bez zapowiedzi (W-186) |
| 2026-12-26 | Kłódki na zamkniętych grach, które pękają po lekcji; w Szkole „Daje klucz”; pasek „Pierwsza gra z kluczem” | lekcje otwierają mini gry (W-184, W-185) |
| 2026-12-26 | Lekcja this / that nie otwiera się już w kopalni | niespodziewanie przerywała wyprawę (W-183) |
| 2026-12-26 | Przycisk „Czekuś 3/14” w „Postępach” i ekran zdobyczy, taniec na podsumowaniu gry | lista rzeczy do zebrania i niespodzianka po udanej grze (W-174, W-175) |
| 2026-12-26 | Czekuś w windzie kopalni i śpiący na polu gry | dwa kolejne żarty (W-179, W-180) |
| 2026-12-26 | Wróg ucieka przed Czekusiem na arenie, karta z Czekusiem w kuźni | ostatnie dwa żarty z listy (W-181, W-182) |
| 2026-12-26 | Lampa kryształowa i słoneczna, pięć kwadracików na karcie lampy | dwa nowe poziomy lampy (W-178) |
| 2026-12-26 | „Zacznij od nowa” (czerwony) obok „Gotowe” na dole okienka „Ustawienia”, okienko potwierdzenia „Anuluj” / „Usuń postęp” | reset postępu (W-112) |
| 2026-12-26 | Okienko „Wracasz na górę?” po dotknięciu windy w kopalni | można zrezygnować z powrotu (W-187) |
| 2026-12-26 | Arena: strzałka wyjścia w lewym rogu zamiast drzwi, przyciski 48 px, szersza „Talia”, większy napis „Koniec tury”; ikona głośnika na środku przycisku we wszystkich grach | przyciski jak w pozostałych mini grach (W-190) |
| 2026-12-26 | Zagrane karty na stole: obrazek, nazwa i efekty jako ikony z liczbą; nazwa karty w ręce stoi na środku paska | napisy nachodziły na siebie, a obrazków nie było widać (W-191) |
| 2026-12-27 | Przycisk „Statystyki gry” na dole „Ustawień” i okienko z tabelą; trzy przyciski na dole zamiast dwóch | widać, w co gracz gra najchętniej (W-193) |
| 2026-12-27 | Pas wielkiej ryby na pomoście i niższy kosz; „Wielka ryba bierze!” nad przystanią na mapie | widać, ile brakuje do końca zestawu (W-194) |
| 2026-12-28 | Okienko uderzenia na złotej żyle w kopalni, „Zguby 2/7” na kaflach w „Wybierz zestaw”, rząd i strony zgub w zdobyczach Czekusia, mniejsze obrazki w polach | chwila zręczności z nagrodą od Czekusia i powód, żeby zajrzeć do każdego zestawu (W-196, W-197) |
| 2026-12-28 | Odkopana zguba Czekusia na całe okienko: większa, z promieniami, konfetti i cieszącym się Czekusiem | znalezienie było za mało widoczne (W-198) |
| 2026-12-28 | Brzuch Czekusia w dymku i na pasku posiłku: napis „Brzuch:” i jeden pasek zamiast 4 kwadracików | puste kwadraciki wyglądały jak brakujące znaki (W-200) |
| 2026-12-28 | Ziemniak na własnym tle na początku i na końcu lekcji, ekran nowej kartki, album w „Postępach”; „Osiągnięcia” w 2 liniach | każda lekcja zaczyna się inaczej, a kartki są osobno w statystykach (W-202–W-204) |
