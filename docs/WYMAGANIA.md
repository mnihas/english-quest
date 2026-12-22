# English Quest: wymagania

Każde wymaganie ma numer `W-xx`, status i kryteria akceptacji (jak sprawdzić, że działa).
Numerów nie zmieniamy i nie używamy ponownie; wymaganie wycofane dostaje status ❌.
Zadania w [ZADANIA.md](../ZADANIA.md) wskazują numery wymagań.

Statusy: ✅ działa · 🔲 do zrobienia · 🟡 działa częściowo · ❌ wycofane

Stan: 2026-12-21, kod po commicie `8f058a8`.

## Walka: podstawy

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-1 | Runa to kolejka wrogów z `enemies.json` w kolejności z pliku | ✅ | Po pokonaniu wroga wchodzi następny z listy; po ostatnim jest „Wygrana!”. |
| W-2 | Bohater ma 5 serc; 0 serc = przegrana | ✅ | Pasek serc pokazuje 5 na starcie; przy 0 pojawia się „Przegrana...”. |
| W-3 | Talia startowa 8 kart z `deck.json` (`startingDeck`) | ✅ | Okno „Talia” na starcie pokazuje 8 kart: Uderzenie x5, Podwójny atak, Zasłona, Miedziany grosz. |
| W-4 | Ręka: 3 karty na turę, najwyżej 6; każda kopia ma własne id (`cios#3`) | ✅ | Po dobraniu ponad 6 kart ręka ma 6. Dwie kopie tej samej karty zachowują się niezależnie. Test: `tests/deck-hand.test.ts`. |
| W-5 | Zagranie karty = dobra odpowiedź: dotknięcie karty otwiera okienko z polskim słowem i 4 odpowiedziami po angielsku | ✅ | Słowa nie widać na karcie, tylko w okienku. Dokładnie jedna odpowiedź jest poprawna. |
| W-6 | Pudło na 1. słowie karty: karta zostaje w ręce przygaszona i zablokowana do końca tury; seria = 0 | ✅ | Zablokowanej karty nie da się dotknąć do końca tury. Licznik serii znika. Kara za pudło: W-19. Pudło na 2. i 3. słowie (przy ryzyku) opisuje W-85. |
| W-7 | Efekty kart (obrażenia, serce, tarcza, dobierz) i premia sojuszu za drugą kartę tej samej frakcji w turze | ✅ | Druga karta Kowali w turze zadaje +1; napis „Sojusz! +1”. Serca nie przekraczają maksimum. Test: `tests/battle.test.ts`. |
| W-8 | Combo: seria dobrych odpowiedzi daje mnożnik x2, x3, x4 (maks.) | ❌ | Wycofane 2026-12-22, zastąpione przez W-85 (seria bez mnożnika, licznik „Seria: N” na pasku). |
| W-9 | KRYTYK: odpowiedź w 3 s = podwójne obrażenia; wolniejsza nie jest karana | ❌ | Wycofane 2026-12-22, zastąpione przez W-85: KRYTYK daje +1 obrażeń (po mnożniku) przy odpowiedzi w 3 s na już poznane słowo. |
| W-10 | Koniec tury: gdy nie ma kart do zagrania, stół i ręka idą na odrzucone; pusty stos do dobrania = tasowanie odrzuconych | ✅ | Widać animację na stos odrzuconych i napis „Tasowanie!”. Test: `tests/deck.test.ts`. |
| W-11 | Nagroda po walce: wybór 1 z 3 kart, wybrana na wierzch stosu do dobrania; podsumowanie walki | ✅ | Pokonany wróg znika, widać „Wygrana!”, zadane obrażenia i najdłuższa seria. Wybrana karta jest w następnej ręce. |
| W-17 | Koniec runy: ekran „Wygrana!” albo „Przegrana...” z przyciskiem „Jeszcze raz” | ✅ | „Jeszcze raz” zaczyna nową runę od pierwszego wroga i talii startowej. |

## Walka: tura wroga

Dodane 2026-12-21 (commity `d2da1bf`, `8f058a8`). Zasady w [GDD.md](GDD.md#34-tura-wroga-w-13w-15).

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-12 | Przycisk „Koniec tury” (prawy dół, nad stosem odrzuconych); tura kończy się też sama, gdy nie ma kart do zagrania | 🟡 | Działa. Brakuje: pozycja przycisku liczona w scenie, a nie w `layout.ts`, więc test układu nie sprawdza, czy nie nachodzi na karty. |
| W-13 | Tura wroga: atak zdejmuje najpierw tarczę gracza, nadmiar odbiera serca; po turze wroga tarcza gracza = 0; obrona daje wrogowi tarczę na następną turę gracza | ✅ | Tarcza 2, atak 3 → tarcza 0, serca −1. Test: `tests/combat.test.ts`. |
| W-14 | Zapowiedź akcji wroga przez całą turę gracza (miecz/czaszka/tarcza + liczba, na lewo od imienia wroga) | ✅ | Przed końcem tury widać, za ile wróg uderzy. |
| W-15 | Lista akcji wroga `actions` w `enemies.json`, wykonywana po kolei w pętli; nowy wróg zaczyna od pierwszej | ✅ | Nowy wróg z akcjami = tylko wpis w JSON. Testy: `tests/combat.test.ts`, `tests/enemies.test.ts`. |
| W-16 | Pudło nie zabiera serca, tylko blokuje kartę | ❌ | Wycofane 2026-12-21, zastąpione przez W-19 (patrz DECYZJE.md). |
| W-18 | Balans: zwykły atak 1–2, mocny 3–4; przegrana dopiero po kilku słabych turach | 🟡 | Liczby wpisane w `enemies.json`; życie wrogów po W-85 to 1, 3, 4, 5, 6, 6 (razem 25). Michał sprawdza w grze, że pierwszą runę da się wygrać przy kilku pomyłkach. |
| W-19 | Pudło od razu zabiera 1 punkt ciosu: najpierw tarcza gracza, potem serce | ✅ | Tarcza 0, pudło → serca −1; tarcza 1, pudło → tarcza 0, serca bez zmian. Test: `tests/battle.test.ts`. |

## Słówka i nauka

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-20 | Losowanie słów z wagami: pomylone 6, nowe 4, w nauce 3, opanowane (3 dobre z rzędu) 1 | ✅ | Test: `tests/difficulty.test.ts`. |
| W-21 | Postęp słówek zapisany i zachowany po zamknięciu gry | ✅ | Po odświeżeniu strony opanowane słowa wypadają rzadziej. |
| W-22 | Bieżący rozdział (3) częściej, plus powtórka rozdziałów 0–2 | 🟡 | Dziś karty losują tylko rozdział 3. Docelowo ok. 3:1 na korzyść bieżącego rozdziału. |
| W-23 | W walce oprócz PL→EN także EN→PL i „uzupełnij zdanie” (`sentences.json`) | 🟡 | `questions.ts` to umie, ale karty dostają tylko PL→EN. |
| W-24 | Wymowa słowa po angielsku w okienku odpowiedzi (przycisk głośnika, normalnie i wolno) | ✅ | W okienku odpowiedzi są przyciski „Słuchaj” i „Słuchaj wolno”; oba czytają angielskie słówko (`question.en`). Głos lokalny ma pierwszeństwo (offline). Test: `tests/speech.test.ts`. Od W-85 przy słowie 2. i 3. przyciski wymowy pokazują się dopiero po odpowiedzi. |
| W-25 | Na ekranach nie ma słów „pytanie”, „błąd”, „wynik” | ✅ | Przegląd `src/data/texts.json`. |

## Wrogowie, głosy, efekty

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-30 | Po trafieniu wróg mówi nagraną kwestię w języku wybranym w ustawieniach (W-79; domyślnie PL: okrzyk z `criesPl` albo kwestia z `hitLinesPl`), bez powtórki dwa razy z rzędu; gdy pliku brak, syntezator przeglądarki | ✅ | Wyciszenie wycisza też głosy. Nagrania z `npm run voices`, manifest `public/assets/voices/voices.json`. |
| W-31 | Dymki z okrzykami domyślnie wyłączone, z ustawieniem do włączenia | ✅ | Ustawienie „Dymki wrogów” w okienku „Ustawienia” (W-80). |
| W-32 | Śmieszne efekty trafienia (4 rodzaje), mocniejsze przy KRYTYKU i sile x3 | ✅ | |
| W-33 | Losowe przebrania wrogów ze słówek (zadanie 1.7) | 🔲 | To samo ziarno = te same przebrania; test. |
| W-34 | Złoty wróg: ok. 10% szans, więcej życia, dodatkowe serce po wygranej (zadanie 1.8) | 🔲 | Szansa w `enemies.json`. |
| W-76 | Gdy wróg w swojej turze trafi bohatera (bohater traci co najmniej 1 serce), wróg mówi nagraną śmieszną przechwałkę wylosowaną z 8 gotowych kwestii tego wroga (`tauntLinesPl` w `enemies.json`) | ✅ | Każdy wróg ma dokładnie 8 polskich kwestii z tagiem emocji na początku (np. `[smug]`), każda najwyżej ok. 60 znaków; `parseEnemies` zgłasza błąd, gdy jest ich inna liczba. Kwestia pada po animacji utraty serca, tym samym głosem co reszta kwestii wroga; ta sama nie pada dwa razy z rzędu (test w `tests/`). Nie pada, gdy tarcza pochłonęła cały cios. Przy pudle wróg mówi według W-77. `npm run voices` nagrywa je jako `<wróg>/taunt-1.mp3`…`taunt-8.mp3` i dopisuje do manifestu; gdy pliku brak, mówi syntezator przeglądarki; wyciszenie wycisza też je. Tura gracza zaczyna się dopiero po końcu kwestii (najwyżej ok. 3 s). Ton: wróg chwali się albo wygłupia, nigdy nie wyśmiewa wiedzy ani wyglądu gracza. |
| W-77 | Przy pudle (zła odpowiedź przy zagrywaniu karty) wróg też się przechwala: losowa kwestia z tych samych 8 `tauntLinesPl` co w W-76 | ✅ | Każde pudło, także gdy punkt ciosu zabrała tylko tarcza, kończy się kwestią wroga po efekcie utraty tarczy lub serca. Bez nowych nagrań: te same pliki `taunt-*.mp3`; gdy pliku brak, syntezator przeglądarki; wyciszenie wycisza też je. Ta sama kwestia nie pada dwa razy z rzędu, także na przełomie pudła i tury wroga (wspólna pamięć ostatniej kwestii, test w `tests/`). Gra nie czeka na koniec kwestii: gracz od razu może zagrać następną kartę, a nowa kwestia wroga ucina poprzednią, żeby głosy się nie nakładały (wyjątek: przejście do tury wroga, W-78). Gdy pudło kończy walkę przegraną, zamiast przechwałki zostaje zwykły ekran końca. W-87: najpierw poprawna para słów (min. 2 s i mowa), potem jedna kwestia wroga. |
| W-78 | Po pudle wróg mówi tylko jedną kwestię: gdy po pudle tura kończy się sama (brak kart do zagrania) albo gracz od razu dotknie „Koniec tury”, kwestia z pudła (W-77) leci do końca, a w tej turze wroga wróg już się nie przechwala (W-76 pomijane) | ✅ | Błąd zgłoszony przez Michała 2026-12-22: pudło na ostatniej karcie → dwie kwestie, pierwsza ucięta; Michał: „za dużo gadania, tylko jedna kwestia”. Po poprawce słychać jedną kwestię, w całości. Tura wroga zaczyna się po końcu kwestii z pudła, najwyżej po ok. 3 s (także gdy nagranie się nie wczyta); przy wyciszeniu od razu. Atak wroga, efekt i utrata serca działają normalnie, tylko bez drugiej kwestii. Gdy przy pudle przegrana, nie ma tury wroga. Test w `tests/`: pudło na ostatniej karcie, potem trafienie wroga → dokładnie jedna kwestia. |
| W-79 | Język wrogów ustawiany w jednym miejscu: `enemyCryLang` (okrzyki `cry`) i `enemyLineLang` (kwestie: po trafieniu wroga, przechwałki W-76/W-77), każde `'pl'` albo `'en'`, w `GameSettings` w `src/systems/settings.ts`; domyślnie oba `'pl'` | ✅ | Michał 2026-12-22: dziś wróg raz mówi po polsku, raz po angielsku. Po zmianie żaden wróg nie mówi okrzyku ani kwestii w innym języku niż ustawiony (test w `tests/` dla wszystkich 4 kombinacji). Zmiana wartości domyślnej w `DEFAULT_SETTINGS` to jedyne, co trzeba zrobić, żeby zmienić język; funkcje do czytania i zmiany (jak `setEnemyBubblesEnabled`) gotowe pod przyszły ekran ustawień (W-67). Dane w `enemies.json`: do istniejących `cries` (EN) i `criesPl` dochodzą `hitLinesEn` i `tauntLinesEn` (8 prostych angielskich kwestii na poziomie A1, tłumaczenia polskich o tym samym numerze, z tymi samymi tagami emocji); `parseEnemies` pilnuje, żeby listy PL i EN miały tę samą długość. `npm run voices` nagrywa brakujące wersje (polskie okrzyki i angielskie kwestie), a istniejące pliki zostają pod starymi nazwami, żeby nie płacić drugi raz. Dymek (gdy włączony, W-31) przy angielskim tekście pokazuje polskie tłumaczenie w nawiasie. Losowanie okrzyk/kwestia i zakaz powtórki bez zmian (W-30). |
| W-80 | Okienko „Ustawienia” otwierane z ekranu głównego (ikona zębatki), ustawienia zapisane w `localStorage` i pamiętane po odświeżeniu gry | ✅ | Na ekranie głównym w prawym górnym rogu jest przycisk z zębatką (min. 44×44 pt); jego dotknięcie otwiera okienko i **nie** startuje gry (reszta ekranu dalej działa jak „Dotknij, aby zacząć”). Okienko na przyciemnionym tle, wygląd jak okienko odpowiedzi (UI.md 3.2), po polsku, 4 pozycje z dużymi przełącznikami: „Dźwięk” (wł./wył., to samo co przycisk wyciszenia w walce), „Dymki wrogów” (wł./wył., W-31), „Okrzyki wrogów” (polski/angielski, `enemyCryLang`), „Kwestie wrogów” (polski/angielski, `enemyLineLang`, W-79; piąta pozycja „Karty i wrogowie” z W-83), na dole „Gotowe”. Zmiana działa od razu i od razu się zapisuje. Zapis przez `src/systems/settings.ts` pod osobnym kluczem `english-quest/settings` (obiekt z polem `version`), nie w `SaveData`: zmiana wersji zapisu postępu nie kasuje ustawień i odwrotnie. Brak `localStorage`, zły JSON albo nieznana wartość → wartości domyślne dla tej pozycji, gra się nie wywala. Wyciszenie zmienione w walce też się zapisuje. Testy w `tests/`: zapis i odczyt, uszkodzony zapis, brak magazynu. Układ działa w 960×540 i nie nachodzi na wersję na dole. |
| W-81 | Licznik wrogów do pokonania w walce: na pasku górnym napis „Do pokonania: N”, gdzie N to liczba wrogów, których trzeba jeszcze pokonać w tej runie, łącznie z obecnym | ✅ | Na starcie runy z 6 wrogami widać „Do pokonania: 6”. Po pokonaniu wroga liczba spada o 1 z krótkim mignięciem (200–300 ms, UI.md 4), zanim wejdzie następny wróg; po ostatnim jest 0 i „Wygrana!”. „Jeszcze raz” zaczyna znów od pełnej liczby. Liczba wyliczana w `src/systems/` z kolejki wrogów runy (test w `tests/`), napis w `texts.json`. Miejsce: środek paska górnego, między „COMBO” a „Talia”, VT323, nie nachodzi na inne elementy w 960×540 (test układu). Gdy powstanie mapa (W-60), liczy wrogów pozostałych na torze runy. |
| W-83 | Teksty kart i nazwy wrogów po angielsku do wyboru: nowe ustawienie `cardLang` (`'pl'`/`'en'`, domyślnie `'pl'`) w `settings.ts` i piąty wiersz „Karty i wrogowie: polski/angielski” w okienku „Ustawienia” (W-80) | ✅ | Michał 2026-12-22. Przy `'en'` po angielsku są: nazwy kart, frakcje, podpowiedzi kart (`card.hint.*`), opisy efektów na kartach, w okienku „Talia”, na stole i w nagrodzie po walce (`effect.*`, „Sojusz!”), oraz nazwy wrogów nad paskiem życia i w podsumowaniach. Bez zmian zostają: pytanie w okienku odpowiedzi (polskie słowo i 4 angielskie odpowiedzi), wymowa słówek, menu i reszta napisów gry (po polsku). Tłumaczenia proste (poziom A1–A2, dla 10-latka): `nameEn` w `deck.json` i `enemies.json`, angielskie wersje kluczy kart, frakcji i efektów w `texts.json` (bez polskich form przypadków, np. `faction.*.inst`). Test w `tests/`: każda karta, wróg i klucz z tej grupy ma wersję EN; brak tłumaczenia → tekst polski zamiast błędu. Zmiana zapisuje się jak inne ustawienia i działa od następnej walki (albo od razu, jeśli to proste). Teksty EN mieszczą się na karcie 170×250 i w okienkach w 960×540 (sprawdzenie najdłuższych). |
| W-84 | Wyjście z walki do ekranu głównego po potwierdzeniu | ✅ | Michał 2026-12-22. Na pasku górnym walki, obok „Talia” i wyciszenia, przycisk wyjścia (ikona drzwi, min. 44×44 pt). Dotknięcie otwiera okienko (jak okienko odpowiedzi, UI.md 3.2): „Wyjść do ekranu głównego? Ta runa się skończy.” z przyciskami „Zostań” i „Wyjdź”. „Zostań” albo dotknięcie poza okienkiem zamyka je i gra toczy się dalej bez zmian. „Wyjdź” zatrzymuje dźwięki i głosy wroga i przechodzi do ekranu startowego (scena Boot, z zębatką ustawień, W-80); następne dotknięcie zaczyna nową runę od pierwszego wroga. Postęp słówek i rekordy zapisane do tej pory zostają; przerwana runa nie liczy się jako wygrana ani przegrana i nie bije rekordu. Przycisk działa w turze gracza i w okienku odpowiedzi nie jest dostępny (najpierw odpowiedź); w turze wroga i w czasie animacji nieaktywny. Napisy w `texts.json`. Przycisk nie nachodzi na inne elementy paska w 960×540 (test układu). |

## Walka: uderz albo ryzykuj

Decyzja Michała 2026-12-22 ([DECYZJE.md](DECYZJE.md)). Zasady w [GDD.md](GDD.md#36-uderz-albo-ryzykuj-plan-w-85w-87), wygląd w [UI.md](UI.md#321-uderz-albo-ryzykuj-plan-w-85).

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-85 | Uderz albo ryzykuj: na jednej karcie gracz bierze od 1 do 3 słów; po każdym trafionym decyduje, czy zagrać kartę, czy wziąć kolejne słowo za mocniejsze działanie | ✅ | **Wybór:** po trafieniu 1. i 2. słowa w okienku są dwa przyciski: „Uderz” (na karcie bez obrażeń „Zagraj”) i „Ryzykuj”, oba z podglądem działania. Po trafieniu 3. słowa karta gra się sama. **Siła:** x1, x2, x3 za 1, 2, 3 trafione słowa; mnoży obrażenia, tarczę, serca i dobieranie razem z premią sojuszu (limity bez zmian: ręka 6, serca 5). Przykład: karta 2 obrażenia, 3 słowa → 6. **Pudło na 1. słowie:** jak dziś (W-6, W-19). **Pudło na 2. albo 3. słowie:** 1 punkt ciosu (W-19), potem karta gra się z siłą x1; gdy ten punkt zabrał ostatnie serce, przegrana i karta nie działa. **Combo:** seria trafień między kartami nie mnoży już obrażeń; zostaje jako licznik „Seria: N” na pasku i do rekordu (W-40), pudło ją zeruje. **KRYTYK:** odpowiedź w 3 s na słowo, którego ostatnia odpowiedź była dobra, daje karcie z obrażeniami +1 (po mnożniku, raz na kartę, nie przy pudle). **Słowa:** 2. i 3. słowo losuje `pickWord`, bez słów z ręki i bez słów już użytych na tej karcie. „Słuchaj” przy 2. i 3. słowie dopiero po odpowiedzi. Między słowami nie ma animacji ciosu ani głosu wroga; są raz, po zagraniu karty. Każda odpowiedź zapisuje postęp słowa. **Życie wrogów** w `enemies.json`: 1, 3, 4, 5, 6, 6 (razem 25). Logika w `src/systems/` bez Phasera, testy: siła x1–x3 dla każdego efektu, pudło na 1., 2. i 3. słowie, przegrana przy ostatnim sercu, KRYTYK, tarcza wroga, brak powtórek słów. |
| W-86 | Pomylone słowo wraca na pewno w następnej turze | ✅ | Słowo z pudła trafia na jedną z kart dobranych na początku następnej tury gracza, także gdy wszedł nowy wróg. Kilka pomylonych: po jednym na kartę, reszta czeka na kolejną turę. Kolejka jest częścią stanu runy i znika z jej końcem. Słowo znika z kolejki dopiero po odpowiedzi; gdy gracz nie zagrał tej karty, wraca w kolejnej turze. Losowanie pozostałych słów bez zmian (W-20). Test: pudło → słowo jest w następnej ręce. |
| W-87 | Po pudle widać i słychać poprawną parę słów, dopiero potem odzywa się wróg | ✅ | Po złej odpowiedzi okienko pokazuje „kurtka = jacket” przez min. 2 s, a gra czyta angielskie słowo (tempo normalne, W-24). Potem jedna kwestia wroga (W-77), bez nakładania głosów i bez dodatkowego okrzyku po karcie zagranej z siłą x1. Przy wyciszeniu sam napis. Zasada jednej kwestii przed turą wroga (W-78) zostaje. |

## Sprawy: poziomy, różne rundy, historia

Uwagi Michała po zagraniu 2026-12-22: wrogowie za łatwi, brak historii, każda gra taka sama.
Zasady w [GDD.md](GDD.md#37-sprawy-poziomy-i-różne-rundy-plan-w-88w-91), fabuła w [HISTORIA.md](HISTORIA.md).

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-88 | 10 poziomów trudności („spraw”); wygrana odblokowuje następny | 🔲 | Życie wroga na poziomie P = `round(hp × (1 + 0,2 × (P − 1)))`; każdy atak i mocny atak +1 od poziomu 4, +2 od 7, +3 od 10; obrona bez zmian. Poziom 1 = liczby z `enemies.json` jak dziś. `MAX_ENEMY_HP` dotyczy tylko danych w pliku. Odblokowany poziom zapisany w `SaveData` (wersja 3): zapis z wersji 1 i 2 wczytuje się bez utraty rekordów i postępu słówek, zaczyna od poziomu 1 (część W-42). Przegrana niczego nie cofa. Wybrać można każdy odblokowany poziom. Logika w `src/systems/run.ts`, testy: liczby dla poziomów 1, 4, 7, 10; odblokowanie; migracja zapisu 1 i 2. |
| W-89 | Każda runda jest inna: losowa kolejność, cechy wrogów i wybór drużyny | 🔲 | **Kolejność:** w parach Śluz/Nietoperz, Pająk/Duch, Wilkołak/Troll losowo, który jest pierwszy. **Cechy** (od poziomu 2): 2 losowi wrogowie, od poziomu 5 trzej, mają po jednej: Twardy (+2 życia), Wściekły (+1 do ataków), Pancerny (zaczyna walkę z tarczą 2). Cecha dolicza się po przeliczeniu poziomu; widać ją przy imieniu, np. „Wściekły Troll”, z ikoną; po angielsku Tough / Angry / Armoured (W-83). **Drużyna:** przed rundą wybór 1 z 3; dwie karty Uderzenie zamieniają się na: Kowale: Kowadło i Iskry; Kupcy: Sakiewka i Targ; Strażnicy: Włócznia i Zioła. Talia dalej ma 8 kart. Losowanie przez `rng.ts`; to samo ziarno i te same wybory = ta sama runda. Testy w `tests/`. |
| W-90 | Historia „Kto okradł Targ?”: tablica spraw, krótkie sceny przed rundą i po wygranej | 🔲 | Ekran startowy → **tablica spraw** (10 spraw z tytułem, stan: rozwiązana / otwarta / zamknięta na kłódkę) → wybór drużyny (W-89) → scena „Start” → walka. Po wygranej scena „Finał”, po przegranej jedno zdanie i „Jeszcze raz” (ta sama sprawa, nowe losowanie). Teksty z `src/data/story.json`, przepisane bez zmian z HISTORIA.md. Scena to najwyżej 3 dymki, dotknięcie = następny, przycisk „Pomiń” zawsze widoczny; powtarzana sprawa pomija „Start”. Angielskie zdania mają głośnik (W-24) i po dotknięciu polskie tłumaczenie. Pierwsza sprawa tłumaczy w jednym dymku kłódki z hasłem. Test: komplet 10 spraw i brak pustych tekstów. |
| W-91 | Akta: zebrane dowody, odzyskane rzeczy i wskazanie szefa | 🔲 | Przycisk „Akta” na tablicy spraw: czterej podejrzani z opisem (HISTORIA.md, punkt 2), dowody zdobyte w sprawach 3, 5 i 7, lista odzyskanych rzeczy z angielską nazwą. Przed sprawą 10 gracz wskazuje podejrzanego. Zła odpowiedź niczego nie zabiera: gra pokazuje dowód, który nie pasuje, i pozwala wybrać znów. Rozwiązanie nie pojawia się wcześniej w żadnym ekranie. Stan w `SaveData` (W-88). Test: tylko Mr Green pasuje do trzech dowodów. |

## Postęp, rekordy, zapis

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-40 | Rekordy: najdłuższe combo i najszybsza wygrana runa, napis „Nowy rekord!” | ✅ | Test: `tests/save.test.ts`. |
| W-41 | Podpowiedzi w pierwszej walce pierwszej runy (3 dymki), potem już nie | ✅ | Po pokonaniu pierwszego wroga podpowiedzi nie wracają. |
| W-42 | Cały stan w jednym `SaveData` z polem `version`, tylko przez `save.ts`; zły zapis nie wywala gry | 🟡 | Dziś zmiana wersji kasuje zapis. Docelowo (przed 2.9) migracja starego zapisu z testem. |

## Ekran i urządzenia

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-50 | Stała rozdzielczość logiczna 960×540 (`Scale.EXPAND`), gra tylko w poziomie; telefon w pionie pokazuje „Obróć telefon poziomo” | ✅ | |
| W-51 | Żadne elementy ekranu walki nie nachodzą na siebie | 🟡 | Test `tests/layout.test.ts` dla szerokości 960, 1168, 1280 przechodzi. Michał potwierdza na iPhonie w poziomie i na iPadzie. |
| W-52 | Ostre, czytelne napisy: czcionki Press Start 2P i VT323, minimalne rozmiary i kontrast z [UI.md](UI.md) | ✅ | |
| W-53 | PWA: działa offline, sama się aktualizuje, numer wersji na ekranie startowym | ✅ | |
| W-54 | Dźwięk dopiero po pierwszym dotknięciu (iOS); przycisk wyciszenia | ✅ | |
| W-55 | Bezpieczny obszar ekranu iPhone'a (notch) | ✅ | Test: `tests/safeArea.test.ts`. |
| W-56 | Przyciski min. 44×44, nic nie wymaga hover ani klawiatury | ✅ | |

## Etap 2: runda (plan)

Szczegóły w [GDD.md](GDD.md#2-pętla-gry) i przewodniku Etapu 2.

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-60 | Mapa z kart: 8–10 kart w 2 ścieżkach, schodzą się przed bossem; wybór ścieżki; stan w `SaveData` | 🔲 | Min. 1 skrzynia i 1 ognisko na ścieżce. To samo ziarno = ta sama mapa (test). |
| W-61 | Skrzynie i przedmioty z `items.json` (Miecz, Eliksir, Lupa, Tarcza) | 🔲 | Losowanie przez `rng.ts`, logika z testami. |
| W-62 | Ognisko (odpoczynek albo przedmiot) i wydarzenia z `events.json` (wybór z 2) | 🔲 | Teksty po polsku, krótkie. |
| W-63 | Boss Targu: 3 fazy, własne kwestie, ekran zwycięstwa z łupem | 🔲 | Wpis w `enemies.json` z `boss: true`. |
| W-64 | Surowce (drewno, żelazo, kryształ) za walki; zostają po przegranej | 🔲 | Zapis w `SaveData` z migracją (W-42). |
| W-65 | Warsztat: crafting kart, skórek i drugiego bohatera z `recipes.json` | 🔲 | |
| W-66 | Stragan na Targu: 4 poziomy rozbudowy za surowce | 🔲 | |
| W-67 | Ekran startowy: bohater, imię, „Wyrusz!”, „Warsztat”, „Stragan”, ustawienia (okienko z W-80, później głośność i reset z potwierdzeniem), wersja | 🔲 | Dziś jest tylko „Dotknij, aby zacząć” i tymczasowa scena Menu. |

## Wymagania stałe (dla każdej zmiany)

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-70 | Tylko zasoby CC0 lub z licencją na publikację, każdy plik w `CREDITS.md` | ✅ | |
| W-71 | Zero danych osobowych dziecka, żadnej analityki ani zewnętrznych skryptów | ✅ | |
| W-72 | Klucze API nigdy w kodzie gry ani w repo (`.env.local` w `.gitignore`) | ✅ | |
| W-73 | Logika w `src/systems/` bez Phasera, z testami Vitest; dane w `src/data/*.json`; napisy w `texts.json` | ✅ | |
| W-74 | `npm run build` i `npm test` przechodzą po każdej zmianie | ✅ | |
| W-75 | Z podręcznika Stay Brainy 4 tylko tematy i słówka | ✅ | |
| W-82 | Po wdrożeniu każdego wymagania Hermes aktualizuje [KWESTIE_OTWARTE.md](KWESTIE_OTWARTE.md): dopisuje zauważone kwestie do podjęcia i zamyka rozwiązane | ✅ | Aktualizacja jest w tym samym commicie co wdrożenie. Każda nowa kwestia ma numer `K-xx`, datę, wymaganie, przy którym ją zauważono, opis i propozycję; bez powtórzeń. Gdy nic nowego nie zauważono, plik zostaje bez zmian, a Hermes pisze w podsumowaniu „Brak nowych kwestii”. W podsumowaniu wymienia numery kwestii dodanych i zamkniętych. Sam ich nie wdraża bez decyzji Michała. |
