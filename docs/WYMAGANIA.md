# English Quest: wymagania

Każde wymaganie ma numer `W-xx`, status i kryteria akceptacji (jak sprawdzić, że działa).
Numerów nie zmieniamy i nie używamy ponownie; wymaganie wycofane dostaje status ❌.
Zadania w [ZADANIA.md](../ZADANIA.md) wskazują numery wymagań.

Statusy: ✅ działa · 🔲 do zrobienia · 🟡 działa częściowo · ❌ wycofane

Stan: 2026-12-22, kod po commicie `a8734f4`.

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
| W-30 | Po trafieniu wróg mówi nagraną kwestię w języku wybranym w ustawieniach (W-79; domyślnie PL: okrzyk z `cries.pl` albo kwestia z `hitLines.pl`), bez powtórki dwa razy z rzędu; gdy pliku brak, syntezator przeglądarki | ✅ | Wyciszenie wycisza też głosy. Nagrania z `npm run voices`, manifest `public/assets/voices/voices.json`. |
| W-31 | Dymki z okrzykami domyślnie wyłączone, z ustawieniem do włączenia | ✅ | Ustawienie „Dymki wrogów” w okienku „Ustawienia” (W-80). |
| W-32 | Śmieszne efekty trafienia (4 rodzaje), mocniejsze przy KRYTYKU i sile x3 | ✅ | |
| W-76 | Gdy wróg w swojej turze trafi bohatera (bohater traci co najmniej 1 serce), wróg mówi nagraną śmieszną przechwałkę wylosowaną z 8 gotowych kwestii tego wroga (`tauntLines` w `enemies.json`) | ✅ | Każdy wróg ma dokładnie 8 polskich kwestii z tagiem emocji na początku (np. `[smug]`), każda najwyżej ok. 60 znaków; `parseEnemies` zgłasza błąd, gdy jest ich inna liczba. Kwestia pada po animacji utraty serca, tym samym głosem co reszta kwestii wroga; ta sama nie pada dwa razy z rzędu (test w `tests/`). Nie pada, gdy tarcza pochłonęła cały cios. Przy pudle wróg mówi według W-77. `npm run voices` nagrywa je jako `<wróg>/taunt-1.mp3`…`taunt-8.mp3` i dopisuje do manifestu; gdy pliku brak, mówi syntezator przeglądarki; wyciszenie wycisza też je. Tura gracza zaczyna się dopiero po końcu kwestii (najwyżej ok. 3 s). Ton: wróg chwali się albo wygłupia, nigdy nie wyśmiewa wiedzy ani wyglądu gracza. |
| W-77 | Przy pudle (zła odpowiedź przy zagrywaniu karty) wróg też się przechwala: losowa kwestia z tych samych 8 `tauntLines` co w W-76 | ✅ | Każde pudło, także gdy punkt ciosu zabrała tylko tarcza, kończy się kwestią wroga po efekcie utraty tarczy lub serca. Bez nowych nagrań: te same pliki `taunt-*.mp3`; gdy pliku brak, syntezator przeglądarki; wyciszenie wycisza też je. Ta sama kwestia nie pada dwa razy z rzędu, także na przełomie pudła i tury wroga (wspólna pamięć ostatniej kwestii, test w `tests/`). Gra nie czeka na koniec kwestii: gracz od razu może zagrać następną kartę, a nowa kwestia wroga ucina poprzednią, żeby głosy się nie nakładały (wyjątek: przejście do tury wroga, W-78). Gdy pudło kończy walkę przegraną, zamiast przechwałki zostaje zwykły ekran końca. W-87: najpierw poprawna para słów (min. 2 s i mowa), potem jedna kwestia wroga. |
| W-78 | Po pudle wróg mówi tylko jedną kwestię: gdy po pudle tura kończy się sama (brak kart do zagrania) albo gracz od razu dotknie „Koniec tury”, kwestia z pudła (W-77) leci do końca, a w tej turze wroga wróg już się nie przechwala (W-76 pomijane) | ✅ | Błąd zgłoszony przez Michała 2026-12-22: pudło na ostatniej karcie → dwie kwestie, pierwsza ucięta; Michał: „za dużo gadania, tylko jedna kwestia”. Po poprawce słychać jedną kwestię, w całości. Tura wroga zaczyna się po końcu kwestii z pudła, najwyżej po ok. 3 s (także gdy nagranie się nie wczyta); przy wyciszeniu od razu. Atak wroga, efekt i utrata serca działają normalnie, tylko bez drugiej kwestii. Gdy przy pudle przegrana, nie ma tury wroga. Test w `tests/`: pudło na ostatniej karcie, potem trafienie wroga → dokładnie jedna kwestia. |
| W-79 | Język wrogów ustawiany w jednym miejscu: `enemyCryLang` (okrzyki `cry`) i `enemyLineLang` (kwestie: po trafieniu wroga, przechwałki W-76/W-77), każde `'pl'` albo `'en'`, w `GameSettings` w `src/systems/settings.ts`; domyślnie oba `'pl'` | ✅ | Michał 2026-12-22: dziś wróg raz mówi po polsku, raz po angielsku. Po zmianie żaden wróg nie mówi okrzyku ani kwestii w innym języku niż ustawiony (test w `tests/` dla wszystkich 4 kombinacji). Zmiana wartości domyślnej w `DEFAULT_SETTINGS` to jedyne, co trzeba zrobić, żeby zmienić język; funkcje do czytania i zmiany (jak `setEnemyBubblesEnabled`) używane w okienku ustawień (W-80). Dane w `enemies.json`: listy `cries`, `hitLines` i `tauntLines` to mapy po kodzie języka (`pl`/`en`), z 8 prostymi angielskimi kwestiami na poziomie A1 i polskimi o tym samym numerze i z tymi samymi tagami emocji; `parseEnemies` pilnuje, żeby listy PL i EN miały tę samą długość. `npm run voices` nagrywa brakujące wersje (polskie okrzyki i angielskie kwestie), a istniejące pliki zostają pod starymi nazwami, żeby nie płacić drugi raz. Dymek (gdy włączony, W-31) przy angielskim tekście pokazuje polskie tłumaczenie w nawiasie. Losowanie okrzyk/kwestia i zakaz powtórki bez zmian (W-30). |
| W-80 | Okienko „Ustawienia” otwierane z ekranu głównego (ikona zębatki), ustawienia zapisane w `localStorage` i pamiętane po odświeżeniu gry | ✅ | Na ekranie głównym w prawym górnym rogu jest przycisk z zębatką (min. 44×44 pt); jego dotknięcie otwiera okienko i **nie** startuje gry (reszta ekranu dalej działa jak „Dotknij, aby zacząć”). Okienko na przyciemnionym tle, wygląd jak okienko odpowiedzi (UI.md 3.2), po polsku, 4 pozycje z dużymi przełącznikami: „Dźwięk” (wł./wył., to samo co przycisk wyciszenia w walce), „Dymki wrogów” (wł./wył., W-31), „Okrzyki wrogów” (polski/angielski, `enemyCryLang`), „Kwestie wrogów” (polski/angielski, `enemyLineLang`, W-79; piąta pozycja „Karty i wrogowie” z W-83), na dole „Gotowe”. Zmiana działa od razu i od razu się zapisuje. Zapis przez `src/systems/settings.ts` pod osobnym kluczem `english-quest/settings` (obiekt z polem `version`), nie w `SaveData`: zmiana wersji zapisu postępu nie kasuje ustawień i odwrotnie. Brak `localStorage`, zły JSON albo nieznana wartość → wartości domyślne dla tej pozycji, gra się nie wywala. Wyciszenie zmienione w walce też się zapisuje. Testy w `tests/`: zapis i odczyt, uszkodzony zapis, brak magazynu. Układ działa w 960×540 i nie nachodzi na wersję na dole. |
| W-81 | Licznik wrogów do pokonania w walce: na pasku górnym napis „Do pokonania: N”, gdzie N to liczba wrogów, których trzeba jeszcze pokonać w tej runie, łącznie z obecnym | ✅ | Na starcie runy z 6 wrogami widać „Do pokonania: 6”. Po pokonaniu wroga liczba spada o 1 z krótkim mignięciem (200–300 ms, UI.md 4), zanim wejdzie następny wróg; po ostatnim jest 0 i „Wygrana!”. „Jeszcze raz” zaczyna znów od pełnej liczby. Liczba wyliczana w `src/systems/` z kolejki wrogów runy (test w `tests/`), napis w `texts.json`. Miejsce: środek paska górnego, między „COMBO” a „Talia”, VT323, nie nachodzi na inne elementy w 960×540 (test układu). |
| W-83 | Teksty kart i nazwy wrogów po angielsku do wyboru: nowe ustawienie `cardLang` (`'pl'`/`'en'`, domyślnie `'pl'`) w `settings.ts` i piąty wiersz „Karty i wrogowie: polski/angielski” w okienku „Ustawienia” (W-80) | ✅ | Michał 2026-12-22. Przy `'en'` po angielsku są: nazwy kart, frakcje, podpowiedzi kart (`card.hint.*`), opisy efektów na kartach, w okienku „Talia”, na stole i w nagrodzie po walce (`effect.*`, „Sojusz!”), oraz nazwy wrogów nad paskiem życia i w podsumowaniach. Bez zmian zostają: pytanie w okienku odpowiedzi (polskie słowo i 4 angielskie odpowiedzi), wymowa słówek, menu i reszta napisów gry (po polsku). Tłumaczenia proste (poziom A1–A2, dla 10-latka): `name` jako mapa `pl`/`en` w `deck.json` i `enemies.json`, angielskie wersje kluczy kart, frakcji i efektów w `texts.json` (bez polskich form przypadków, np. `faction.*.inst`). Test w `tests/`: każda karta, wróg i klucz z tej grupy ma wersję EN; brak tłumaczenia → tekst polski zamiast błędu. Zmiana zapisuje się jak inne ustawienia i działa od następnej walki (albo od razu, jeśli to proste). Teksty EN mieszczą się na karcie 170×250 i w okienkach w 960×540 (sprawdzenie najdłuższych). |
| W-84 | Wyjście z walki do ekranu głównego po potwierdzeniu | ✅ | Michał 2026-12-22. Na pasku górnym walki, obok „Talia” i wyciszenia, przycisk wyjścia (ikona drzwi, min. 44×44 pt). Dotknięcie otwiera okienko (jak okienko odpowiedzi, UI.md 3.2): „Wyjść do ekranu głównego? Ta runa się skończy.” z przyciskami „Zostań” i „Wyjdź”. „Zostań” albo dotknięcie poza okienkiem zamyka je i gra toczy się dalej bez zmian. „Wyjdź” zatrzymuje dźwięki i głosy wroga i przechodzi do ekranu startowego (scena Boot, z zębatką ustawień, W-80); następne dotknięcie zaczyna nową runę od pierwszego wroga. Postęp słówek i rekordy zapisane do tej pory zostają; przerwana runa nie liczy się jako wygrana ani przegrana i nie bije rekordu. Przycisk działa w turze gracza i w okienku odpowiedzi nie jest dostępny (najpierw odpowiedź); w turze wroga i w czasie animacji nieaktywny. Napisy w `texts.json`. Przycisk nie nachodzi na inne elementy paska w 960×540 (test układu). |
| W-93 | Cała gra po angielsku albo po polsku: ustawienie „Język gry” (`uiLang`, `'pl'`/`'en'`, domyślnie `'pl'`) i przejście danych na mapy językowe według W-92 | ✅ | Michał 2026-12-22. W okienku „Ustawienia” nowy pierwszy wiersz „Język gry” (przełącznik przez wszystkie języki z `SUPPORTED_LANGS`); przy `'en'` po angielsku jest cały interfejs: ekran startowy, ustawienia (także nazwy wierszy), pasek walki, przyciski, podpowiedzi, okienka, „Wygrana!”, podsumowania, napisy efektów. Wszystkie klucze `texts.json` dostają wersję EN, prostą (A1–A2). Ustawienia `cardLang` (W-83), `enemyCryLang` i `enemyLineLang` (W-79) zostają osobno i używają tych samych kodów języków. Dane przechodzą na mapy językowe (W-92): `nameEn`, `criesPl`, `hitLinesPl`/`hitLinesEn`, `tauntLinesPl`/`tauntLinesEn` i klucze `*.en` w `texts.json` zamieniają się na mapy; istniejące nagrania MP3 zostają pod obecnymi nazwami (nie płacimy drugi raz), manifest głosów mówi, który plik to który język. Zapisane ustawienia z poprzedniej wersji zostają (bez kasowania). Test kompletności z W-92 przechodzi dla `pl` i `en`. Napisy EN mieszczą się w 960×540 (sprawdzenie najdłuższych). |

## Walka: uderz albo ryzykuj

Decyzja Michała 2026-12-22 ([DECYZJE.md](DECYZJE.md)). Zasady w [GDD.md](GDD.md#36-uderz-albo-ryzykuj-plan-w-85w-87), wygląd w [UI.md](UI.md#321-uderz-albo-ryzykuj-plan-w-85).

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-85 | Uderz albo ryzykuj: na jednej karcie gracz bierze od 1 do 3 słów; po każdym trafionym decyduje, czy zagrać kartę, czy wziąć kolejne słowo za mocniejsze działanie | ✅ | **Wybór:** po trafieniu 1. i 2. słowa w okienku są dwa przyciski: „Uderz” (na karcie bez obrażeń „Zagraj”) i „Ryzykuj”, oba z podglądem działania. Po trafieniu 3. słowa karta gra się sama. **Siła:** x1, x2, x3 za 1, 2, 3 trafione słowa; mnoży obrażenia, tarczę, serca i dobieranie razem z premią sojuszu (limity bez zmian: ręka 6, serca 5). Przykład: karta 2 obrażenia, 3 słowa → 6. **Pudło na 1. słowie:** jak dziś (W-6, W-19). **Pudło na 2. albo 3. słowie:** 1 punkt ciosu (W-19), potem karta gra się z siłą x1; gdy ten punkt zabrał ostatnie serce, przegrana i karta nie działa. **Combo:** seria trafień między kartami nie mnoży już obrażeń; zostaje jako licznik „Seria: N” na pasku i do rekordu (W-40), pudło ją zeruje. **KRYTYK:** odpowiedź w 3 s na słowo, którego ostatnia odpowiedź była dobra, daje karcie z obrażeniami +1 (po mnożniku, raz na kartę, nie przy pudle). **Słowa:** 2. i 3. słowo losuje `pickWord`, bez słów z ręki i bez słów już użytych na tej karcie. „Słuchaj” przy 2. i 3. słowie dopiero po odpowiedzi. Między słowami nie ma animacji ciosu ani głosu wroga; są raz, po zagraniu karty. Każda odpowiedź zapisuje postęp słowa. **Życie wrogów** w `enemies.json`: 1, 3, 4, 5, 6, 6 (razem 25). Logika w `src/systems/` bez Phasera, testy: siła x1–x3 dla każdego efektu, pudło na 1., 2. i 3. słowie, przegrana przy ostatnim sercu, KRYTYK, tarcza wroga, brak powtórek słów. |
| W-86 | Pomylone słowo wraca na pewno w następnej turze | ✅ | Słowo z pudła trafia na jedną z kart dobranych na początku następnej tury gracza, także gdy wszedł nowy wróg. Kilka pomylonych: po jednym na kartę, reszta czeka na kolejną turę. Kolejka jest częścią stanu runy i znika z jej końcem. Słowo znika z kolejki dopiero po odpowiedzi; gdy gracz nie zagrał tej karty, wraca w kolejnej turze. Losowanie pozostałych słów bez zmian (W-20). Test: pudło → słowo jest w następnej ręce. |
| W-87 | Po pudle widać i słychać poprawną parę słów, dopiero potem odzywa się wróg | ✅ | Po złej odpowiedzi okienko pokazuje „kurtka = jacket” przez min. 2 s, a gra czyta angielskie słowo (tempo normalne, W-24). Potem jedna kwestia wroga (W-77), bez nakładania głosów i bez dodatkowego okrzyku po karcie zagranej z siłą x1. Przy wyciszeniu sam napis. Zasada jednej kwestii przed turą wroga (W-78) zostaje. |

## Arena: poziomy i różne rundy

Arena to obecna walka na karty. Uwagi Michała po zagraniu 2026-12-22: wrogowie za łatwi, każda gra
taka sama. Zasady w [GDD.md](GDD.md#37-arena-poziomy-i-różne-rundy-plan-w-88w-89). Wdrażać po kopalni (W-94–W-97).

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-88 | 10 poziomów trudności areny; wygrana odblokowuje następny | 🔲 | Życie wroga na poziomie P = `round(hp × (1 + 0,2 × (P − 1)))`; każdy atak i mocny atak +1 od poziomu 4, +2 od 7, +3 od 10; obrona bez zmian. Poziom 1 = liczby z `enemies.json` jak dziś. `MAX_ENEMY_HP` dotyczy tylko danych w pliku. Odblokowany poziom w `SaveData`; stary zapis wczytuje się bez utraty postępu (W-42) i zaczyna od poziomu 1. Przegrana niczego nie cofa. Przed walką gracz wybiera dowolny odblokowany poziom. Logika w `src/systems/run.ts`, testy: liczby dla poziomów 1, 4, 7, 10; odblokowanie; wczytanie starego zapisu. |
| W-89 | Każda runda areny jest inna: losowa kolejność, cechy wrogów i wybór drużyny | 🔲 | **Kolejność:** w parach Śluz/Nietoperz, Pająk/Duch, Wilkołak/Troll losowo, który jest pierwszy. **Cechy** (od poziomu 2): 2 losowi wrogowie, od poziomu 5 trzej, mają po jednej: Twardy (+2 życia), Wściekły (+1 do ataków), Pancerny (zaczyna walkę z tarczą 2). Cecha dolicza się po przeliczeniu poziomu; widać ją przy imieniu, np. „Wściekły Troll”, z ikoną; po angielsku Tough / Angry / Armoured (W-83). **Drużyna:** przed rundą wybór 1 z 3; dwie karty Uderzenie zamieniają się na: Kowale: Kowadło i Iskry; Kupcy: Sakiewka i Targ; Strażnicy: Włócznia i Zioła. Talia dalej ma 8 kart. Losowanie przez `rng.ts`; to samo ziarno i te same wybory = ta sama runda. Testy w `tests/`. |

## Mini gry: kopalnia i postępy (pierwsza wersja)

Decyzja Michała 2026-12-22 ([DECYZJE.md](DECYZJE.md)): zamiast jednej długiej historii i mapy powtarzalne
mini gry. Zasady w [GDD.md](GDD.md#8-mini-gry-plan-w-94w-102), wygląd w [UI.md](UI.md#51-kopalnia-i-ekran-wyboru-plan-w-94w-97).
Działająca próba kopalni: https://claude.ai/artifact/9rN37wR4W41Eosh17cHPYY

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-94 | Mini gra Kopalnia: gracz rozbija skałę z dobrym angielskim słowem, schodzi coraz głębiej i sam decyduje, kiedy wrócić windą z rudą | ✅ | **Ruch:** na górze polskie słowo, niżej 3 skały (od poziomu 11 cztery) z angielskimi; dokładnie jedna jest dobra. **Dobra skała:** ruda + numer poziomu (na poziomach 5, 10, 15… razy 3, „Złota żyła!”), gracz schodzi o poziom niżej; gra czyta słowo, nie zatrzymując zabawy. **Zła skała:** strop pęka (+1 pęknięcie), poziom się nie zmienia, przez min. 2 s widać i słychać dobrą parę słów (jak W-87), potem nowe słowo. **3 pęknięcia:** strop się wali, gracz traci połowę rudy z tej wyprawy (zaokrąglenie na jego korzyść). **Winda:** przycisk „Winda: wracam z rudą” dostępny przy każdym słowie; cała ruda zostaje. Przed wyborem widać, ile rudy da następna skała. **Trudność:** poziomy 1–5: słowa z różnych tematów; 6–10: słowo z this/that/these/those (w podpowiedzi „tu, blisko” albo „tam, daleko”); 11–20: 4 skały ze słowami z tego samego tematu i gasnąca lampa, 10 s na wybór; od 21: na zmianę słowa i zdania z luką z `sentences.json`, na zdanie 20 s. Zgaśnięcie lampy = zła skała. **Słowa:** bieżący rozdział (3), `pickWord` z wagami (W-20); pomylone słowo wraca w tej samej wyprawie po 2–4 poziomach; to samo słowo nie pada dwa razy z rzędu. Słowa w liczbie mnogiej mają w `words.json` pole `plural: true` (headphones, jeans, trousers, shoes, trainers, socks, shorts, gloves). Liczby (ruda, czasy, progi) w jednym pliku danych. Logika w `src/systems/mine.ts` bez Phasera, losowanie przez `rng.ts`, testy: ruda i mnożnik, 3 pęknięcia, winda, progi trudności, zawsze jedna dobra skała i brak powtórzonych napisów, zgodność this/these z liczbą, powrót pomylonego słowa. |
| W-95 | Postęp w kopalni: rekord głębokości, przystanki windy, medal, suma rudy | ✅ | **Rekord:** najgłębszy przebyty poziom; pobity pokazuje „Nowy rekord!”. **Przystanki:** przejście poziomu 5, 10, 15… odblokowuje na stałe start od tego poziomu; przed wyprawą gracz wybiera start. **Medal:** brązowy za przejście poziomu 10, srebrny za 20, złoty za 30 i co najmniej 20 opanowanych słówek krainy (W-96); gdy brakuje tylko słówek, gra pisze, ile jeszcze. **Ruda** sumuje się w zapisie i czeka na kuźnię (W-101). Rekordu, medalu, przystanków i rudy nie da się stracić; nie ma kar za dni bez grania. Przerwana wyprawa (zamknięcie gry) przepada, ale postęp słówek zostaje. Po wyprawie podsumowanie: poziom, ruda, rekord, słówka do powtórki, „Jeszcze raz”. Stan w `SaveData` (W-42). Testy: progi medali, przystanki, zapis i odczyt. |
| W-96 | Cztery stopnie znajomości słówka: nowe, poznane, utrwalone, opanowane; wspólne dla wszystkich mini gier i areny | ✅ | **Awans:** nowe → poznane po pierwszej dobrej odpowiedzi; poznane → utrwalone po dobrej odpowiedzi w innym, późniejszym dniu; utrwalone → opanowane po dobrej odpowiedzi w kolejnym innym dniu, jeśli słowo było trafione w co najmniej 2 różnych grach (dziś: arena i kopalnia). **Pomyłka** cofa o jeden stopień, nie niżej niż „poznane” i najwyżej raz dziennie dla słowa; tego dnia słowo już nie awansuje. Dzień = data lokalna urządzenia. **Pasek krainy:** „Opanowane 12 z 29” z czterema odcieniami, na ekranie wyboru (W-97) i po wyprawie, razem z listą słówek, które awansowały. Bez osobnego ekranu dla rodzica. Wagi losowania zostają z W-20 (tam „opanowane” znaczy tylko serię 3 trafień i służy wyłącznie losowaniu). Zapis: do wpisu słowa dochodzi stopień, data ostatniej zmiany stopnia i lista gier. Stary zapis (W-42): słowo z serią co najmniej 1 zaczyna jako poznane, reszta jako nowe. Data podawana do funkcji z zewnątrz, testy: awans tego samego dnia niemożliwy, warunek dwóch gier, cofnięcie, stary zapis. |
| W-97 | Ekran wyboru po dotknięciu ekranu startowego: Arena albo Kopalnia | ✅ | Dwa duże pola (min. 280×200): „Arena” i „Kopalnia” z rekordem i medalem. Nad nimi pasek krainy (W-96), w prawym górnym rogu zębatka ustawień (W-80). Powstaje z nieużywanej `MenuScene` (zamyka K-4). Wyjście z walki (W-84), koniec areny i koniec wyprawy wracają tutaj, a „Jeszcze raz” od razu zaczyna tę samą grę. Dodanie następnej mini gry = wpis w danych, bez przebudowy ekranu. Test układu w 960×540. |
| W-104 | Mapa wyspy w tle ekranu wyboru, która zachęca do grania | ✅ | Na mapie stoją arena z zawodnikami i publicznością oraz góra z wejściem do kopalni; pod każdym miejscem tabliczka z tytułem, rekordem, medalem i przyciskiem „Graj”. Dotknąć można całego pola. Mapa się rusza (fale, chmury, dym, wagonik, błyski rudy), a po wyborze bohater podbiega do wejścia i gra się zaczyna (ok. 0,5 s). Poza wyspą jest morze, więc obraz pasuje do każdej szerokości. Nowa gra w `games.json` potrzebuje wejścia w `WORLD_DOORS` (pilnuje test). Tylko kafelki Kenney (CC0) i własny rysunek w kodzie. Testy: `tests/artwork.test.ts`, `tests/menuLayout.test.ts`. |
| W-105 | Grafika kopalni: skały z kruszcem i krainy podziemi | ✅ | Ściana z belkami, lampami, torami i kryształami. Kraina zmienia się co 10 poziomów: Stary szyb (1), Lodowa grota (11), Lawowy tunel (21), Skarbiec (31); nazwa w pasku górnym po polsku i angielsku (W-92). Na złotej żyle skały mają więcej złota. Wszystkie skały na poziomie wyglądają równie cennie, więc obrazek nie podpowiada odpowiedzi. Dobra odpowiedź: zamach kilofa i odłamki. Ozdoby nie używają ziarna gry. Zasady, punkty i czasy bez zmian. Testy: `tests/artwork.test.ts`. |

## Mini gry: następne kroki

**Nie wdrażać przed testem kopalni z synem Michała.** Zasady są kierunkiem; szczegóły dopisujemy po teście.

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-98 | Wioska: ekran główny zamiast W-97; budynki mini gier, które rosną, z medalem na każdym | 🔲 | Zarobek z jednych gier przydaje się w innych: ruda → karty w kuźni, ryby i towary → monety na straganie, monety → lepszy kilof, wędka i budynki. Zapis w `SaveData`. Do ustalenia: liczba wypraw na dzień. |
| W-99 | Mini gra Przystań: gracz słyszy słowo, zarzuca wędkę na dobrą rybę i utrzymuje ją w zielonym polu | 🔲 | Dobre słowo daje większe zielone pole. Postęp: album ryb i największy okaz. Przy wyciszeniu słowo jest napisane. |
| W-100 | Mini gra Stragan: klient prosi po angielsku („Have you got a blue hat?”), gracz podaje towar, zanim kolejka się zniecierpliwi | 🔲 | Ćwiczy wyrażenia i pytania. Postęp: najdłuższa seria bez pomyłki. |
| W-101 | Mini gra Kuźnia: gracz układa angielskie zdanie, zanim żelazo ostygnie, i wykuwa kartę do talii | 🔲 | Zużywa rudę z kopalni (W-95). Postęp: kolekcja kart brązowych, srebrnych i złotych. |
| W-102 | Krainy z mini historią: 9 krain (rozdziały Welcome–8), w każdej 5 krótkich scen | 🔲 | Scena trwa ok. minuty, da się ją pominąć i pojawia się raz. Odsłania ją wygrana na arenie; piąta otwiera następną krainę. Teksty zatwierdza Michał. |
| W-63 | Boss krainy: ostatni wróg areny z 3 fazami, własnymi kwestiami i ekranem zwycięstwa | 🔲 | Wpis w `enemies.json` z `boss: true`. |

## Postęp, rekordy, zapis

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-40 | Rekordy: najdłuższe combo i najszybsza wygrana runa, napis „Nowy rekord!” | ✅ | Test: `tests/save.test.ts`. |
| W-41 | Podpowiedzi w pierwszej walce pierwszej runy (3 dymki), potem już nie | ✅ | Po pokonaniu pierwszego wroga podpowiedzi nie wracają. |
| W-42 | Cały stan w jednym `SaveData` z polem `version`, tylko przez `save.ts`; zły zapis nie wywala gry | ✅ | Migracja starego zapisu (wersje 1 i 2) działa od zadania 2.32; zły lub nieznany zapis daje czysty zapis. Testy: `tests/save.test.ts`. |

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

## Wycofane plany

Nigdy nie powstały. Numerów nie używamy ponownie. Decyzja Michała 2026-12-22 ([DECYZJE.md](DECYZJE.md)).

| Nr | Co to było | Status | Zamiast tego |
|---|---|---|---|
| W-33 | Losowe przebrania wrogów | ❌ | Cechy wrogów (W-89) |
| W-34 | Złoty wróg | ❌ | Cechy wrogów (W-89) |
| W-60 | Mapa z kart ze ścieżkami | ❌ | Ekran wyboru (W-97), potem wioska (W-98) |
| W-61 | Skrzynie i przedmioty | ❌ | Ruda i łup z mini gier (W-94) |
| W-62 | Ognisko i wydarzenia | ❌ | Mini gry i sceny krain (W-102) |
| W-64 | Surowce za walki | ❌ | Ruda z kopalni (W-94, W-95) |
| W-65 | Warsztat z craftingiem | ❌ | Kuźnia (W-101) |
| W-66 | Rozbudowa straganu za surowce | ❌ | Stragan i wioska (W-100, W-98) |
| W-67 | Rozbudowany ekran startowy | ❌ | Ekran wyboru (W-97), potem wioska (W-98) |
| W-90 | Historia „Kto okradł Targ?” z 10 sprawami | ❌ | Krótkie sceny krain (W-102) |
| W-91 | Akta i wskazanie szefa | ❌ | Bez zastępstwa |

## Wymagania stałe (dla każdej zmiany)

| Nr | Wymaganie | Status | Kryteria akceptacji |
|---|---|---|---|
| W-70 | Tylko zasoby CC0 lub z licencją na publikację, każdy plik w `CREDITS.md` | ✅ | |
| W-71 | Zero danych osobowych dziecka, żadnej analityki ani zewnętrznych skryptów | ✅ | |
| W-72 | Klucze API nigdy w kodzie gry ani w repo (`.env.local` w `.gitignore`) | ✅ | |
| W-73 | Logika w `src/systems/` bez Phasera, z testami Vitest; dane w `src/data/*.json`; napisy w `texts.json` (w każdym języku, W-92) | ✅ | |
| W-74 | `npm run build` i `npm test` przechodzą po każdej zmianie | ✅ | |
| W-75 | Z podręcznika Stay Brainy 4 tylko tematy i słówka | ✅ | |
| W-82 | Po wdrożeniu każdego wymagania Hermes aktualizuje [KWESTIE_OTWARTE.md](KWESTIE_OTWARTE.md): dopisuje zauważone kwestie do podjęcia i zamyka rozwiązane | ✅ | Aktualizacja jest w tym samym commicie co wdrożenie. Każda nowa kwestia ma numer `K-xx`, datę, wymaganie, przy którym ją zauważono, opis i propozycję; bez powtórzeń. Gdy nic nowego nie zauważono, plik zostaje bez zmian, a Hermes pisze w podsumowaniu „Brak nowych kwestii”. W podsumowaniu wymienia numery kwestii dodanych i zamkniętych. Sam ich nie wdraża bez decyzji Michała. |
| W-92 | **Każdy tekst gry w każdym obsługiwanym języku** (dziś `pl` i `en`), z miejscem na kolejne języki | ✅ | Reguła stała, Michał 2026-12-22. (1) Lista języków w jednym miejscu: `SUPPORTED_LANGS` w `src/systems/i18n.ts`; nowy język = dopisanie kodu do listy i tłumaczeń w danych, bez zmian w scenach. (2) Teksty w danych jako mapa po kodzie języka, np. `"name": { "pl": "Śluz", "en": "Slime" }`, a nie pola z końcówką (`nameEn`, `hitLinesPl`); napisy interfejsu w `texts.json` tak samo (albo plik na język, np. `src/data/texts/pl.json`). (3) Każda nowa funkcja od razu dostaje teksty PL i EN. (4) Test w `tests/` przechodzi przez wszystkie teksty (interfejs, karty, wrogowie, kwestie, efekty) i zgłasza brak tłumaczenia w którymkolwiek języku z listy; w grze brakujący tekst pokazuje się po polsku, bez błędu. (5) Wyjątek: treść nauki (`words.json`, `sentences.json`) to pary słów PL–EN z założenia i nie jest tłumaczona; pytanie zawsze sprawdza angielski. (6) Nagrania głosów są osobno dla każdego języka kwestii (`npm run voices`), brak nagrania = syntezator. Od zadania 2.31 ✅: teksty interfejsu, kart, wrogów, efektów i kwestii mają mapy `pl`/`en`; test kompletności w `tests/i18n.test.ts`. |
| W-103 | Porządki w kodzie bez zmiany działania gry: wspólne części w osobnych plikach, `BattleScene.ts` podzielona na mniejsze | 🔲 | Zadania 2.34–2.36, każde na osobnej gałęzi. Gra wygląda, brzmi i działa tak samo; jedyny wyjątek to poprawka K-9. Zrzuty ekranu przed i po, z tym samym `?seed=`, są takie same. `npm run build` i `npm test` przechodzą, a istniejących testów się nie usuwa ani nie osłabia. Nowe pliki w `src/systems/` bez Phasera i z testami. Po 2.36 kopalnia i walka korzystają z tych samych klocków, a `BattleScene.ts` ma orientacyjnie ok. 1600 linii (dziś 2837); to szacunek, nie warunek. |
