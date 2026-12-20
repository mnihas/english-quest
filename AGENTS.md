# AGENTS.md: zasady projektu „English Quest” (robocza nazwa)

Ten plik czyta Hermes Agent przy każdej sesji w folderze projektu. Trzymaj się go zawsze.
Jeśli polecenie użytkownika jest sprzeczne z tym plikiem, zapytaj, zanim zaczniesz.

## O projekcie

- Karciana gra roguelike w stylu pixel-art 16-bit do nauki angielskiego dla 10-latka (4 klasa SP, poziom A1).
- Runa = losowy tor kart (wrogowie, skrzynie, ognisko, kupiec, boss). Walka turowa: poprawna odpowiedź
  na pytanie z angielskiego = atak, błędna = atak wroga.
- Krainy odpowiadają rozdziałom podręcznika Stay Brainy 4. Z podręcznika bierzemy TYLKO tematy i słówka,
  nigdy tekstów, ćwiczeń ani ilustracji (prawa autorskie; gra może być kiedyś publiczna).
- Użytkownik (Michał) nie programuje na co dzień. Ty piszesz kod, on testuje grę. Tłumacz zmiany prostym
  językiem po polsku.

## Stack (nie zmieniaj bez pytania)

- Phaser 4 + TypeScript (tryb strict) + Vite.
- PWA (manifest + service worker przez vite-plugin-pwa), działa offline.
- Docelowe urządzenia: iPad i iPhone (Chrome/Safari, czyli WebKit) oraz komputer z Windows.
- Zapis postępu: localStorage, cały stan gry w JEDNYM obiekcie `SaveData` z polem `version`.
  Dostęp do zapisu tylko przez moduł `src/systems/save.ts` (później podmienimy go na serwer).
- Hosting: GitHub Pages, wdrożenie przez GitHub Actions po każdym pushu na `main`.
- Testy logiki: Vitest. Bez dodatkowych bibliotek bez pytania użytkownika.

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
  scenes/            Boot, Menu, Map (tor kart), Battle, Result, Camp (baza)
  systems/           logika bez Phaser: run.ts (losowanie toru), battle.ts, questions.ts, save.ts, rng.ts
  ui/                przyciski, paski życia, okna dialogowe
  data/              TYLKO dane JSON: words.json, sentences.json, enemies.json, items.json, cards.json, worlds.json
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
4. **Teksty dla dziecka po polsku**, angielski tylko w pytaniach i odpowiedziach.
5. **Dotyk przede wszystkim.** Przyciski min. 44×44 pt, brak hover jako jedynej informacji,
   brak klawiatury jako wymogu. Układ poziomy (iPad) i pionowy (iPhone).
6. **Dźwięk i mowa na iOS** startują dopiero po pierwszym dotknięciu: gra zaczyna się ekranem
   „Dotknij, aby zacząć”. Wymowa przez Web Speech API (`speechSynthesis`, głos `en-GB` lub `en-US`).
7. **Pixel-art:** `pixelArt: true` w konfiguracji Phaser, skalowanie całkowite, bez rozmywania.
8. **Licencje:** tylko zasoby CC0 lub z licencją na publikację. Każdy plik w `public/assets/` ma wpis
   w `CREDITS.md` (autor, link, licencja).
9. Zero danych osobowych dziecka. Żadnej analityki ani zewnętrznych skryptów.

## Format danych słówek (`src/data/words.json`)

```json
{ "id": "jacket", "en": "jacket", "pl": "kurtka", "unit": 3, "topic": "clothes", "level": 1, "icon": null }
```

`unit` = rozdział Stay Brainy 4 (0 = Welcome). Pytania są generowane z tych danych w `questions.ts`.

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
- Gdy utkniesz na błędzie po 2 próbach, zatrzymaj się i opisz problem zamiast próbować dalej.
- Lista zadań jest w `ZADANIA.md`. Po zrobieniu zadania zaznacz je tam jako wykonane.
