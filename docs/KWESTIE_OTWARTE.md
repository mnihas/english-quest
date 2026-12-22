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
| K-1 | 2026-12-22 | przegląd struktury | `src/scenes/BattleScene.ts` ma ponad 2200 linii; każda zmiana walki jest przez to droższa i bardziej ryzykowna. | Podzielić na mniejsze pliki w `ui/` i `systems/` przed mapą (W-60), bez zmiany działania gry. |
| K-2 | 2026-12-22 | przegląd struktury | `AGENTS.md` wymienia sceny Map, Result, Camp i plik `run.ts`, których jeszcze nie ma. Może to mylić agenta. | Oznaczyć je w `AGENTS.md` jako planowane. |
| K-4 | 2026-12-22 | przegląd struktury | `MenuScene` jest w kodzie, ale żadna scena jej nie uruchamia. | Zdecydować przy ekranie startowym (W-67): rozbudować ją albo usunąć. |

## Zamknięte

| Nr | Data zamknięcia | Kwestia | Wynik |
|---|---|---|---|
| K-3 | 2026-12-22 | `PLAN-tura-wroga.md` w głównym folderze opisuje zmianę już wdrożoną. | Usunięty z repo (zostaje w historii gita), a `PLAN*` dopisane do `.gitignore`: decyzja Michała. |
