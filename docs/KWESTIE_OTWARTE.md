# English Quest: kwestie otwarte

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
| K-1 | 2026-12-22 | przegląd struktury | `src/scenes/BattleScene.ts` ma ponad 2800 linii; każda zmiana walki jest przez to droższa i bardziej ryzykowna. | Zdecydowane 2026-12-23: podział w zadaniach 2.34–2.36 (W-103); zamknąć po 2.36. |
| K-4 | 2026-12-22 | przegląd struktury | `MenuScene` jest w kodzie, ale żadna scena jej nie uruchamia. | Zdecydowane: staje się ekranem wyboru (W-97); zamknąć po zadaniu 2.33. |
| K-5 | 2026-12-22 | W-85 | Nowe życie wrogów (1, 3, 4, 5, 6, 6; razem 25) i siła x1–x3 pochodzą z symulacji opisanej w GDD 3.6, a nie z gry z synem. Runda może wyjść za łatwa albo za trudna. | Zagrać kilka rund i sprawdzić W-18; w razie potrzeby zmienić tylko liczby `hp` w `enemies.json`. |
| K-6 | 2026-12-22 | W-84 | Przycisk wyjścia z walki jest nieaktywny na ekranie nagrody po walce (i na ekranie końca runy go nie ma). Wymaganie mówi tylko o turze gracza, okienku odpowiedzi, turze wroga i animacjach. | Zdecydować, czy w nagrodzie dziecko też ma móc wyjść do ekranu startowego; jeśli tak, włączyć przycisk w trybie nagrody (`showReward`). |
| K-7 | 2026-12-23 | W-94, W-95 | Czas lampy, ilość rudy i progi medali w kopalni (10, 20, 30) są z wyliczenia, a nie z gry z synem. | Zagrać kilka wypraw i w razie potrzeby zmienić same liczby w pliku danych kopalni. |
| K-8 | 2026-12-23 | W-93 | Zmiana „Języka gry” nie zmienia języka kart, nazw wrogów ani ich okrzyków i kwestii — to osobne ustawienia (W-79, W-83), więc po przełączeniu na angielski interfejs jest angielski, a karty i wrogowie dalej po polsku. | Zdecydować, czy przy zmianie „Języka gry” te trzy ustawienia mają przełączać się razem z nim (z możliwością ręcznej zmiany), czy zostają osobne. |
| K-9 | 2026-12-23 | przegląd kodu | Napis wylatujący po zagraniu karty ma zawsze liczbę pojedynczą („+2 tarcza” zamiast „+2 tarcze”) i idzie za językiem interfejsu, a nie kart. `showCardPopups` w `BattleScene.ts` używa `text(...)` zamiast `popupLabel` z `cardText.ts`. | Zdecydowane 2026-12-23: poprawka na początku zadania 2.34. |

## Zamknięte

| Nr | Data zamknięcia | Kwestia | Wynik |
|---|---|---|---|
| K-3 | 2026-12-22 | `PLAN-tura-wroga.md` w głównym folderze opisuje zmianę już wdrożoną. | Usunięty z repo (zostaje w historii gita), a `PLAN*` dopisane do `.gitignore`: decyzja Michała. |
| K-2 | 2026-12-23 | `AGENTS.md` wymieniał sceny Map, Result, Camp, których nie ma. | Mapa i baza wycofane; lista scen w `AGENTS.md` poprawiona. |
