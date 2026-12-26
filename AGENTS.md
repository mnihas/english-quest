# AGENTS.md: zasady projektu „WordHill”

Ten plik czyta Hermes Agent przy każdej sesji w folderze projektu. Trzymaj się go zawsze.
Jeśli polecenie użytkownika jest sprzeczne z tym plikiem, zapytaj, zanim zaczniesz.

## O projekcie

- Karciana gra roguelike w stylu pixel-art 16-bit do nauki angielskiego dla początkujących (poziom A1).
- Runa = losowy tor kart (wrogowie, skrzynie, ognisko, kupiec, boss). Walka = budowanie talii kart:
  kartę zagrywa się poprawną odpowiedzią na słowo po angielsku. Aktualne zasady są w `docs/GDD.md`.
- Kraina = rozdział gry, czyli grupa tematów (np. ubrania, jedzenie) na poziomie A1. Zdania i teksty piszemy sami.
  Nie kopiujemy cudzych tekstów, ćwiczeń, ilustracji ani gotowych list słówek i nie wpisujemy do repo
  nazw podręczników ani wydawnictw (W-75).
- Użytkownik (Michał) nie programuje na co dzień. Ty piszesz kod, on testuje grę. Tłumacz zmiany prostym
  językiem po polsku.

## Dokumentacja gry (`docs/`) — źródło prawdy

- `docs/GDD.md` — jak gra działa (zasady walki, talia, wrogowie, słówka, zapis).
- `docs/WYMAGANIA.md` — wymagania z numerami `W-xx`, statusem i kryteriami akceptacji.
- `docs/UI.md` — układ ekranów, rozmiary, czcionki, kolory, dziennik drobnych zmian UI.
- `docs/DECYZJE.md` — dziennik decyzji (data, decyzja, powód).
- `docs/KWESTIE_OTWARTE.md` — zauważone kwestie `K-xx`, które czekają na decyzję użytkownika.

Zasady:
1. **Przed pracą przeczytaj** wiersze `W-xx` swojego zadania z `docs/WYMAGANIA.md` (znajdź je przez
   `grep`, nie czytaj całego pliku) i te części `docs/`, których dotyczy zadanie (zasady gry → GDD, wygląd → UI). Polecenie typu „Zrealizuj W-13” oznacza: zrób to, co opisuje
   wymaganie, i spełnij jego kryteria akceptacji.
2. **Nie zmieniaj zasad gry bez wpisu w `docs/`.** Jeśli polecenie zmienia zasady (liczby, kolejność
   tury, efekty kart, nagrody), najpierw zaktualizuj GDD i WYMAGANIA oraz dopisz wpis w DECYZJE.md,
   dopiero potem kod. Jeśli polecenie jest sprzeczne z `docs/`, zapytaj, zanim zaczniesz.
3. **Gdy wymaganie jest niejasne albo niepełne, zapytaj** użytkownika zamiast zgadywać.
4. **Drobne poprawki wyglądu** (położenie, rozmiar, kolor, napis) możesz robić od razu, ale dopisz je
   do tabeli „Dziennik drobnych zmian UI” w `docs/UI.md` i popraw opis ekranu, jeśli się zmienił.
5. Po zrobieniu wymagania zmień jego status w `docs/WYMAGANIA.md` (🔲 → ✅) i zaznacz zadanie w `ZADANIA.md`.
6. Gdy zauważysz, że kod działa inaczej, niż opisuje `docs/`, nie poprawiaj po cichu: napisz o tym użytkownikowi.
7. **Po wdrożeniu każdego wymagania zaktualizuj `docs/KWESTIE_OTWARTE.md`** (W-82), w tym samym commicie:
   dopisz zauważone kwestie do podjęcia (niejasności, ryzyka, dług techniczny, rozjazdy z `docs/`)
   i przenieś rozwiązane do „Zamknięte”. Nie wdrażaj ich bez decyzji użytkownika. W podsumowaniu podaj
   numery dodanych i zamkniętych kwestii albo napisz „Brak nowych kwestii”.

## Stack (nie zmieniaj bez pytania)

- Phaser 4 + TypeScript (tryb strict) + Vite.
- PWA (manifest + service worker przez vite-plugin-pwa), działa offline.
- Docelowe urządzenia: iPad i iPhone (Chrome/Safari, czyli WebKit) oraz komputer z Windows.
- Zapis postępu: localStorage, cały stan gry w JEDNYM obiekcie `SaveData` z polem `version`.
  Dostęp do zapisu tylko przez moduł `src/systems/save.ts` (później podmienimy go na serwer).
- Hosting: GitHub Pages, wdrożenie przez GitHub Actions po każdym pushu na `main`.
- Testy logiki: Vitest. Bez dodatkowych bibliotek bez pytania użytkownika.

## Biblioteki npm

- Do instalacji używaj `npm ci`. `npm install <nazwa>` i `npm update` tylko za zgodą użytkownika.
- Zanim zaproponujesz bibliotekę, sprawdź, czy da się bez niej. Potem sprawdź w rejestrze (`npm view <nazwa>`), że
  istnieje pod dokładnie tą nazwą, i podaj użytkownikowi adres jej repo, datę wydania i liczbę zależności. Nie zgaduj nazw.
- Nie zmieniaj ani nie obchodź `.npmrc` (`ignore-scripts`, `min-release-age`), także opcjami w poleceniu. Gdy
  biblioteka bez tego nie działa, zatrzymaj się i zapytaj.
- Nie uruchamiaj `npm audit fix --force` ani `npx` z pakietem, którego nie ma w `package.json`.
- Zmiana `package.json` i `package-lock.json` idzie w osobnym commicie z powodem w opisie.

## Środowisko

- Pracujesz WYŁĄCZNIE w profilu Hermesa `english-quest` (uruchamianym przez `english-quest chat`).
  Skille, pamięć i ustawienia dotyczące gry zapisuj tylko w tym profilu. Nie zmieniaj domyślnego
  profilu Hermesa ani innych profili. Jeśli wykryjesz, że działasz w innym profilu, przerwij i powiedz o tym.
- Model i klucz OpenRouter są ustawione w profilu; nie zmieniaj ich bez zgody użytkownika.
- Windows + WSL (Ubuntu). Projekt leży w `~/english-quest` w systemie plików Ubuntu, nie w `/mnt/c`.
- Serwer deweloperski: `npm run dev -- --host`, podgląd w Chrome na Windows pod `http://localhost:5173`.

## Struktura folderów

```
src/
  main.ts            konfiguracja Phaser
  scenes/            Boot, Menu (planowany ekran wyboru, W-97), Battle; planowana Mine (kopalnia, W-94)
  systems/           logika bez Phaser: battle.ts, questions.ts, save.ts, rng.ts
  ui/                przyciski, paski życia, okna dialogowe
  data/              TYLKO dane JSON: words.json, sentences.json, enemies.json, deck.json, texts.json, effects.json
                     (później items.json, events.json, recipes.json, worlds.json)
docs/                dokumentacja gry: GDD, WYMAGANIA, UI, DECYZJE, KWESTIE_OTWARTE
public/assets/       grafiki, muzyka, dźwięki (+ wpis w CREDITS.md)
tests/               testy Vitest dla src/systems
```

## Najważniejsze zasady kodu

1. **Gra sterowana danymi.** Wrogowie, przedmioty, karty, krainy, słówka i zdania są w `src/data/*.json`.
   Nowy wróg albo kraina to wpis w JSON, nie nowy kod. Jeśli brakuje pola w danych, dodaj je do typu
   w `src/systems/types.ts` i do JSON.
2. **Logika oddzielona od Phaser.** Wszystko w `src/systems/` to czysty TypeScript bez importu Phaser,
   żeby dało się to testować.
3. **Losowość przez `rng.ts`** z ziarnem (seed), żeby dało się powtórzyć runę przy szukaniu błędów.
4. **Każdy tekst gry w każdym języku z `SUPPORTED_LANGS`** (dziś polski i angielski; W-92 w
   `docs/WYMAGANIA.md`). Nowy napis, karta, wróg albo kwestia od razu dostaje wersję PL i EN, jako
   mapa po kodzie języka (`{ "pl": …, "en": … }`), nigdy jako pole `…En`/`…Pl`. Domyślny język to
   polski. Wyjątek: słówka i zdania do nauki (`words.json`, `sentences.json`) to pary PL–EN i nie są
   tłumaczone. Test kompletności tłumaczeń musi przechodzić.
5. **Dotyk przede wszystkim.** Przyciski min. 44×44 pt, brak hover jako jedynej informacji,
   brak klawiatury jako wymogu. Gra tylko w poziomie, rozdzielczość logiczna 960×540 (szczegóły w `docs/UI.md`).
6. **Dźwięk i mowa na iOS** startują dopiero po pierwszym dotknięciu: gra zaczyna się ekranem
   „Dotknij, aby zacząć”. Głosy wrogów to nagrania MP3 z `public/assets/voices/`; awaryjnie Web Speech API.
7. **Pixel-art:** `pixelArt: true` w konfiguracji Phaser, skalowanie całkowite, bez rozmywania.
8. **Licencje:** tylko zasoby CC0 lub z licencją na publikację. Każdy plik w `public/assets/` ma wpis
   w `CREDITS.md` (autor, link, licencja).
9. Zero danych osobowych w grze i w repo (repo jest publiczne), także w `docs/`, commitach i opisach PR.
   O osobie, która gra, pisz „gracz”: bez wieku, szkoły, klasy, rodziny i upodobań.
   Żadnej analityki ani zewnętrznych skryptów.

## Format danych słówek (`src/data/words.json`)

```json
{ "id": "jacket", "en": "jacket", "pl": "kurtka", "unit": 3, "topic": "clothes", "level": 1, "icon": null, "thing": true }
```

`unit` = numer rozdziału gry (0 = Wstęp). Pytania są generowane z tych danych w `questions.ts`.

## Oszczędzanie kontekstu (czas i koszt)

- Jedno zadanie = jedna nowa sesja (`/new`). Po skończonym zadaniu przypomnij o tym użytkownikowi.
- Plik z kodem, który zmieniasz, przeczytaj raz w całości, zanim zaczniesz. Duży plik (np.
  `src/scenes/BattleScene.ts`) czytaj kolejnymi częściami, po ok. 1000 linii, aż do końca, bez pomijania.
  Nie czytaj drugi raz fragmentu, który już widziałeś i którego nie zmieniłeś.
- Zanim zmienisz funkcję, pole albo klucz tekstu, znajdź przez `grep` wszystkie użycia w `src/` i `tests/`.
- Plików, których nie zmieniasz, nie musisz czytać w całości: wystarczą funkcje, z których korzystasz.
- Nie otwieraj `package-lock.json`, `public/assets/voices/voices.json`, `dist/` ani `node_modules/`.
- W trakcie pracy uruchamiaj tylko testy zmienianej części, np. `npx vitest run tests/battle.test.ts`.
  Pełne `npm test` i `npm run build` raz na końcu; jeśli coś nie przejdzie, popraw i powtórz.
- Powiązane poprawki w jednym pliku rób za jednym razem, zamiast wielu małych edycji.

## Sposób pracy

- Jedno zadanie na raz. Przed większą zmianą napisz krótki plan (3–6 punktów) i poczekaj na „ok”.
- Po każdym zadaniu: `npm run build` i `npm test` muszą przejść. Potem commit z opisem po polsku
  (np. „Dodaj kartę Ogniska”) i push.
- Na koniec zadania napisz użytkownikowi: co się zmieniło, jak to sprawdzić w grze (co kliknąć),
  oraz czy coś wymaga jego decyzji.
- Nie usuwaj ani nie przepisuj działających części bez wyraźnej potrzeby. Nie zmieniaj tego pliku
  bez zgody użytkownika.
- Nigdy nie używaj `sudo` i nie instaluj pakietów systemowych. Jeśli coś tego wymaga, zatrzymaj się
  i napisz użytkownikowi, jakie polecenie ma wpisać sam.
- Nie uruchamiaj przeglądarki do sprawdzania gry; grę na ekranie sprawdza użytkownik.
- Nie uruchamiaj niczego w Windows (powershell.exe, cmd.exe, pliki .exe). Nie czytaj, nie przeszukuj
  i nie zapisuj niczego w `/mnt/c` ani poza `~/english-quest` (wyjątek: narzędzia w `~/.nvm`,
  `~/.local/bin` oraz pliki tymczasowe w `/tmp`). Jeśli brakuje pliku, zapytaj użytkownika, gdzie jest,
  zamiast go szukać.
- **Nie dotykaj tokenów, haseł ani kluczy.** Nie czytaj, nie wypisuj, nie kopiuj i nie szukaj ich: dotyczy to
  `.env.local` i innych plików `.env*`, `~/.config/gh`, `~/.git-credentials`, `~/.ssh` i zmiennych środowiskowych
  z kluczami. Nie używaj `gh auth token`, `git credential fill`, `GIT_CURL_VERBOSE` ani `GIT_TRACE_CURL`.
  Zwykłe `git push`, `gh` oraz skrypty `npm run voices` i `npm run tts:test` są w porządku, bo same biorą klucz.
  Gdy logowanie nie działa (np. błąd 401 albo 403), zatrzymaj się i napisz użytkownikowi, co ma zrobić sam.
- Gdy utkniesz na błędzie po 2 próbach, zatrzymaj się i opisz problem zamiast próbować dalej.
- Lista zadań jest w `ZADANIA.md`. Każde zadanie wskazuje numery wymagań z `docs/WYMAGANIA.md`.
  Po zrobieniu zadania zaznacz je tam jako wykonane i zaktualizuj status wymagań.
