# WordHill: kwestie otwarte

Rzeczy zauważone przy pracy, o których Michał ma zdecydować: niejasności, ryzyka, dług techniczny,
rozjazdy kodu z `docs/`, pomysły na później. Hermes aktualizuje ten plik po wdrożeniu każdego wymagania (W-82).

Zasady:
- Nowa kwestia = nowy wiersz w „Do podjęcia” z kolejnym numerem `K-xx`. Numerów nie używamy ponownie.
- Kwestia to nie zadanie: Hermes ją opisuje i proponuje rozwiązanie, ale nie wdraża go bez decyzji Michała.
- Najpierw sprawdź, czy kwestia już tu jest; jeśli tak, uzupełnij istniejący wiersz.
- Po decyzji albo rozwiązaniu przenieś wiersz do „Zamknięte” z datą i wynikiem (np. „zadanie 2.24”,
  „nie robimy”). Decyzję zmieniającą zasady gry lub sposób pracy wpisz też do [DECYZJE.md](DECYZJE.md).
- Pisz prostym językiem po polsku. Bez kluczy, haseł i danych osobowych (repo jest publiczne).

## Do podjęcia

| Nr | Data | Przy czym | Kwestia i dlaczego ważna | Propozycja |
|---|---|---|---|---|
| K-5 | 2026-12-22 | W-85 | Nowe życie wrogów (1, 3, 4, 5, 6, 6; razem 25) i siła x1–x3 pochodzą z symulacji opisanej w GDD 3.6, a nie z gry z graczem. Runda może wyjść za łatwa albo za trudna. | Zagrać kilka rund i sprawdzić W-18; w razie potrzeby zmienić tylko liczby `hp` w `enemies.json`. |
| K-6 | 2026-12-22 | W-84 | Przycisk wyjścia z walki jest nieaktywny na ekranie nagrody po walce (i na ekranie końca runy go nie ma). Wymaganie mówi tylko o turze gracza, okienku odpowiedzi, turze wroga i animacjach. | Zdecydować, czy w nagrodzie dziecko też ma móc wyjść do ekranu startowego; jeśli tak, włączyć przycisk w trybie nagrody (`showReward`). |
| K-7 | 2026-12-23 | W-94, W-95 | Czas lampy, ilość rudy i progi medali w kopalni (10, 20, 30) są z wyliczenia, a nie z gry z graczem. Liczby są w `src/data/mine.json`. | Zagrać kilka wypraw i w razie potrzeby zmienić same liczby w tym pliku. |
| K-8 | 2026-12-23 | W-93 | Zmiana „Języka gry” nie zmienia języka kart, nazw wrogów ani ich okrzyków i kwestii — to osobne ustawienia (W-79, W-83), więc po przełączeniu na angielski interfejs jest angielski, a karty i wrogowie dalej po polsku. | Zdecydować, czy przy zmianie „Języka gry” te trzy ustawienia mają przełączać się razem z nim (z możliwością ręcznej zmiany), czy zostają osobne. |
| K-10 | 2026-12-23 | 2.37 (okno „Talia”) | Najmniejsza miniatura ma 84 px, bo najdłuższe słowo nazwy w `deck.json` ma 9 liter („Miedziany”); przy czcionce VT323 20 px to się mieści. Karta z dłuższym słowem wystawałaby poza miniaturę. Poza tym przy więcej niż 9 różnych kartach w jednej sekcji miniatury nie mieszczą się w kolumnie. | Przy dodawaniu kart pilnować długości nazw (test w `tests/cardLang.test.ts`); w razie potrzeby zwiększyć `ENTRY_MIN_WIDTH` w `deckOverlay.ts` albo zawijać długie słowa. |
| K-12 | 2026-12-23 | W-97 (ekran wyboru) | Pole „Arena” pokazuje najdłuższą serię odpowiedzi z zapisu (`records.longestCombo`), bo osobny rekord areny powstanie dopiero z poziomami W-88. | Zostawić do zadań 2.27–2.28; wtedy pokazać rekord poziomu areny zamiast serii. |
| K-13 | 2026-12-23 | W-94 (czytanie w kopalni) | Kopalnia czyta słowa, wyrażenia i zdania głosem przeglądarki (Web Speech API), tak jak walka czyta słówka — bez własnych nagrań MP3. Na iPhonie głos i jego dostępność zależą od systemu, więc czytanie może być cichsze lub go nie być. | Zdecydować, czy nagrać słówka i zdania lektorem tak jak kwestie wrogów (W-30); dziś gra działa awaryjnie na głosie przeglądarki. |
| K-15 | 2026-12-23 | W-106 (samouczek kopalni) | Przykład na stronie 1 samouczka („skarpetki”/„socks”) jest wpisany na stałe w rysunek i nie zmienia się z językiem gry. Komora wagonika jest już od zadania 2.41 (W-108) brana przez `gameData.ts` (`roomTexture`), a nie bezpośrednio z `mineRooms.json`. | Zostawić przykład jako obrazek albo losować parę z `words.json`. |
| K-16 | 2026-12-23 | W-110 (układ Postępów na iPhonie) | Przy 960 px logicznej szerokości marginesy bezpieczeństwa zwężają panel słówek do 4 kolumn po ok. 113 px, a wtedy 29 kafelków nie mieści się na wysokość. `statsLayout` dokłada wtedy kolumny (kafelki są węższe niż 106 px), żeby wszystko zmieściło się bez przewijania. Na typowym iPhonie (1168 px) jest 6 kolumn po 108 px i 5 rzędów. | Zostawić to zachowanie jako awaryjne; zdecydować, czy na wąskim panelu wolisz węższe kafelki (jak dziś), czy np. mniejszą czcionkę słówek. |
| K-17 | 2026-12-23 | W-111 (karta lampy w warsztacie) | Karta lampy pokazuje tylko czas na słowo (10, 12, 14, 16, 18, 20 s). Ulepszenie daje też +4 s na zdanie z luką za każdy poziom (20, 24, 28, 32, 36, 40 s), ale dziecko nie widzi tej wartości na karcie. | Zdecydować, czy dopisać drugą wartość (albo opis „słowo / zdanie”), czy zostawić sam czas słowa jak w tabeli UI.md 5.5. |
| K-18 | 2026-12-23 | W-108 (komory kopalni na wąskim ekranie) | Przy 960 px logicznej szerokości i marginesach iPhone'a prawa komora (228 px) nie mieści się w wolnym miejscu po prawej stronie windy (ok. 150–200 px), więc wchodzi pod przycisk windy i pod prawą skałę; na 1168 i 1280 px obie komory mieszczą się obok windy. | Sprawdzić w grze na iPhonie w poziomie; jeśli prawa komora za bardzo znika, można na wąskich ekranach rysować ją w mniejszej skali (np. 2) albo przesuwać windy. |
| K-19 | 2026-12-23 | W-113 (drzewa na mapie) | Jedno drzewo `smallGold` z `worldTrees.json` (x 272, y 52) stoi prawą krawędzią na zboczu góry (punkt stopy x 284, y 52 leży na pomalowanej górze), choć wymaganie mówi „poza górą”. Pozycji nie zmieniałem, bo zadanie 2.46 zabraniało zmieniać układ. | Zostać przy obecnym układzie, jeśli drzewo na tle szczytu wygląda dobrze, albo przesunąć ten jeden wpis o kilka pikseli w lewo w `worldTrees.json`. |
| K-20 | 2026-12-24 | W-117 (słówka) | Przy doborze słówek rozdziałów 0–2 i 4–8 korzystano z zewnętrznej listy, więc przed szerszym udostępnieniem gry trzeba go przejrzeć (W-75). Od W-121 gra i `SLOWNICTWO.md` mają te same słówka (np. „sweater” zamiast „jumper”). | Przejrzeć i ułożyć dobór słówek po swojemu, według tematów poziomu A1; poprawić `words.json`. |
| K-21 | 2026-12-24 | W-146–W-148 (bazar) | Cierpliwość 25 s, napiwki, ceny rozbudowy i 6 wizyt na stałego klienta są z symulacji, a nie z gry z graczem. Liczby są w `src/data/bazaar.json`. | Zagrać kilka dni i w razie potrzeby zmienić same liczby w tym pliku. |
| K-22 | 2026-12-25 | W-167, W-168 (Czekuś) | 5 rudy dziennie i progi nagród (3, 7, 12, 20 spotkań) są z wyliczenia, a nie z gry z graczem. Częstość pojawiania się jest już potwierdzona (2026-12-26). | Sprawdzić w grze; zmienić same liczby w `src/data/visitor.json`. |
| K-25 | 2026-12-26 | W-178 (lampa 4 i 5) | Ceny 1500 i 3000 rudy są z wyliczenia, a nie z gry z graczem: ze złotym kilofem wyprawa z poziomu 1 do 20 daje ok. 620 rudy. | Sprawdzić w grze; zmienić `workshop.lamp.prices` w `src/data/mine.json`. |
| K-26 | 2026-12-26 | W-179, W-180 (winda i drzemka) | Częstość (co czwarty zjazd, co piąte wejście na mapę) jest z wyliczenia, a nie z gry z graczem. | Sprawdzić w grze; zmienić `jokeOneIn` w `src/data/visitor.json`. |
| K-27 | 2026-12-26 | W-181, W-182 (ucieczka wroga i karta) | Częstość (co dziesiąty wróg, co szóste udane kucie) jest z wyliczenia, a nie z gry z graczem. Ucieczka zabiera też jedną walkę, czyli kilka słówek. | Sprawdzić w grze; zmienić `jokeOneIn` w `src/data/visitor.json`. |
| K-28 | 2026-12-26 | W-184 (klucze) | Gracz może omijać nowe lekcje, zostając w otwartym już zestawie. Nie wiadomo też, czy zamknięte gry nie zniechęcają, zwłaszcza odkąd klucz wymaga lekcji bez pomyłki (W-206). | Sprawdzić w grze; zmienić `lock` w `src/data/games.json`. |
| K-29 | 2026-12-27 | W-71, W-192 | `AGENTS.md` (zasada 9) mówi dalej „żadnej analityki”, a W-71 pozwala już liczyć na urządzeniu. Hermes może uznać licznik za błąd. Tego pliku nie zmieniamy bez zgody Michała. | Dopisać w zasadzie 9: „poza licznikiem na urządzeniu (W-192)”. |
| K-30 | 2026-12-27 | W-194, W-195 (wielka ryba) | Próg 70% słówek i trudność trzech holi są z oceny, a nie z gry z graczem. Pożegnanie czyta głos przeglądarki, nie nagranie Czekusia. | Sprawdzić w grze; zmienić `wordsPercent` i `parts` w `src/data/legends.json`. Nagranie zrobić po zgodzie na koszt. |
| K-31 | 2026-12-28 | W-196, W-197 (uderzenie w złotą żyłę, zguby) | Szybkość znacznika, szerokość pól, 2 kwadraciki na zgubę i progi słówek są z oceny, a nie z gry z graczem. | Sprawdzić w grze; zmienić `strike` w `src/data/mine.json` i `wordsPercent` w `src/data/finds.json`. |
| K-34 | 2026-12-28 | W-202, W-203 (ziemniaki) | Częstość rozmowy z Czekusiem (co czwarta lekcja) jest z oceny, a nie z gry z graczem. Najbliżej znanych postaci są „Ziemniaki w goglach”, „Łapacz” i „Zielony Siłacz”. | Sprawdzić w grze; zmienić `jokeOneIn` w `potatoes.json`. Przed szerszą publikacją obejrzeć te trzy jeszcze raz. |
| K-33 | 2026-12-28 | W-200, W-201 (prośby i karmienie) | 4 kęsy, 2 za prośbę i 20 monet są z oceny, a nie z gry z graczem. Prośby są tylko napisane, bez nagrania. | Sprawdzić w grze; zmienić liczby w `meals.json`. Nagrać 12 próśb po zgodzie Michała. |

## Zamknięte

| Nr | Data zamknięcia | Kwestia | Wynik |
|---|---|---|---|
| K-3 | 2026-12-22 | `PLAN-tura-wroga.md` w głównym folderze opisuje zmianę już wdrożoną. | Usunięty z repo (zostaje w historii gita), a `PLAN*` dopisane do `.gitignore`: decyzja Michała. |
| K-2 | 2026-12-23 | `AGENTS.md` wymieniał sceny Map, Result, Camp, których nie ma. | Mapa i baza wycofane; lista scen w `AGENTS.md` poprawiona. |
| K-9 | 2026-12-23 | Napis wylatujący po zagraniu karty miał zawsze liczbę pojedynczą i szedł za językiem interfejsu. | Poprawione w zadaniu 2.34: `showCardPopups` używa `popupLabel`, test w `tests/effectLabels.test.ts`. |
| K-11 | 2026-12-23 | Walka w `BattleScene.ts` wołała stare `recordAnswer` bez daty i gry — słowa w arenie nie zmieniały stopni. | Podpięte w 2.32 (W-96): walka woła `recordWordAnswer` z grą `'arena'` i `localDateKey(new Date())`; wagi losowania i KRYTYK bez zmian, test w `tests/battleSceneWiring.test.ts`. |
| K-4 | 2026-12-23 | `MenuScene` była w kodzie, ale żadna scena jej nie uruchamiała. | Zamknięte w zadaniu 2.33 (W-97): `MenuScene` jest ekranem wyboru Arena/Kopalnia z paskiem krainy i zębatką ustawień. |
| K-1 | 2026-12-23 | `BattleScene.ts` miała ponad 2800 linii. | Zamknięte w zadaniu 2.36 (W-103): walka podzielona w 2.34–2.36 na mniejsze pliki (`battleAnimations`, `battleTutorial`, `enemyVoicePlayer`, `questionModal`, `exitConfirm` i wspólne klocki). |
| K-14 | 2026-12-23 | Resztki w `BattleScene.ts` po wydzieleniu głosu i okienek (2.35). | Zamknięte w zadaniu 2.36: usunięte pola `layoutGap` i `cryMaxWidth` oraz metody `sayEnemyTaunt`, `sayEnemyCry` i `hideQuestionModal`. |
| K-23 | 2026-12-26 | Częstość i długość tańca Czekusia (W-175) były z wyliczenia. | Michał sprawdził w grze: nie pojawia się za często, liczby zostają. |
| K-24 | 2026-12-26 | Częstość żartów na haczyku i w kolejce (W-176, W-177) była z wyliczenia. | Jak K-23: liczby zostają. |
| K-32 | 2026-12-28 | Czekuś we wprowadzeniu (W-199) nie miał głosu. | Michał zgodził się na nagranie, 12 zdań jest w grze. |
