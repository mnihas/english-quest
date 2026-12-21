# Plan: tura wroga w walce

Cel: walka ma być turowa — gracz zagrywa karty, kończy turę, a wróg wykonuje
swoją akcję (zapowiedzianą z góry ikoną). Teraz wróg bije tylko od razu po
błędnej odpowiedzi, a tarcza gracza tylko rośnie i nigdy się nie zużywa.

Stan obecny (co już jest):
- `src/systems/battle.ts` — liczy obrażenia kart, tarczę, serca, wrogów po kolei.
- `src/systems/deck.ts` — talia, ręka, blokowanie kart po pudle, `playableCards()`.
- `src/scenes/BattleScene.ts` — rysuje walkę, ma już `startTurn()`/`finishTurn()`
  i animację ciosu `playAttack()`.
- Ekran „Przegrana" + „Jeszcze raz" już działa (`battle.lost` + `battle.restart`).

## 1. Dane: akcje wroga

- W `src/systems/types.ts` dodaj do `Enemy` pole `actions`: lista akcji, które
  wróg wykonuje po kolei w pętli. Akcja to jedno z trzech:
  - `{ "type": "attack", "value": N }` — zwykły atak (miecz),
  - `{ "type": "block", "value": N }`  — wróg się broni (tarcza dla wroga),
  - `{ "type": "strong", "value": N }` — mocny atak (czaszka).
- W `src/data/enemies.json` dopisz `actions` każdemu wrogowi, przykładowo:
  - Śluz `[atak 1]`, Nietoperz `[atak 1, atak 1, atak 2]`,
  - Pająk `[atak 2, obrona 1, atak 2]`, Duch `[obrona 1, atak 2, atak 3]`,
  - Wilkołak `[atak 2, obrona 2, atak 4]`, Troll `[atak 2, atak 3, obrona 2]`.
  (dokładne liczby do ustalenia przy balansie — patrz punkt 5).
- W `src/systems/enemies.ts` (`parseEnemies`) sprawdzaj, że `actions` nie jest
  puste, typy to „attack"/"block"/"strong", a `value` to dodatnia liczba.
- `tests/enemies.test.ts`: dodaj test, że każdy wróg ma niepustą, poprawną listę akcji.

## 2. Nowy moduł „src/systems/combat.ts" (bez Phasera)

Tu trafia cała logika tury i akcji wroga — czysty TypeScript do testów:
- Typ `EnemyAction` i pomoc `currentIntent(enemy, state)`: zwraca następną akcję
  wroga, czyli `actions[enemyActionIndex]` (to ona jest pokazywana ikoną).
- Stan tury rozszerzamy o:
  - `enemyActionIndex` — indeks akcji bieżącego wroga (startuje od 0, dla każdego
    nowego wroga od nowa),
  - `enemyShield` — tarcza wroga z akcji „block", pochłaniająca obrażenia gracza
    w następnej turze gracza.
- Funkcja `resolveEnemyTurn(state)`: rozlicza koniec tury gracza i uderzenie wroga.
  Dokładnie:
  - akcja „attack"/"strong": odejmij `value` od tarczy gracza, nadmiar zdejmij
    z serc gracza (tarcza pochłania, resztę łapie serce);
  - akcja „block": wróg dostaje `enemyShield = value` (nie bije gracza);
  - na końcu tarcza gracza = 0 (zawsze, nawet gdy nie została zużyta),
  - przesuń `enemyActionIndex` o 1 (zawijaj na koniec listy),
  - gdy serca = 0, status = „lost".
- Obrona wroga: w `battle.ts` przy zadawaniu obrażeń kartą odejmij od `enemyShield`
  (i jej nadmiar od życia wroga), a `enemyShield` zeruj na początku tury wroga
  (albo gdy zostanie zużyta — do ustalenia jedną regułą, patrz pytanie niżej).

## 3. Zmiany w „battle.ts": cios wroga wychodzi z błędnej odpowiedzi

Teraz przy błędnej odpowiedzi `playCard` od razu zabiera graczowi serce (albo tarczę).
To przenosimy do tury wroga:
- Błędna odpowiedź (pudło) już NIE zadaje graczowi obrażeń — tylko blokuje kartę
  do końca tury (jest to już w `deck.blockCard`) i zeruje serię.
- Obrażenia gracza pochodzą wyłącznie z `resolveEnemyTurn` (punkt 2).
- Przegrana (serca = 0) → status „lost" jak dotychczas, ale też z tury wroga.

To jest jedyna decyzja projektowa do potwierdzenia (nie wynika wprost z Twojego
opisu, ale bez niej „wróg nie atakuje" nie da się naprawić porządnie).

## 4. Scena „BattleScene": przycisk, zapowiedź i animacja

- Przycisk „Koniec tury" (duży, min. 44×44, prawy dół nad stosem odrzuconych)
  — woła `finishTurn()`. Tura kończy się też sama, gdy `playableCards()` pusta.
- Ikona zapowiedzi nad wrogiem, widoczna przez całą turę gracza:
  miecz + liczba (atak), tarcza (wróg się broni), czaszka + liczba (mocny atak).
  Rysowana z danych `currentIntent(...)`.
- Animacja tury wroga przy „attack"/"strong":
  wróg doskakuje do bohatera (jest `playAttack`), bohater miga,
  przy sercach napis „-X", a gdy cios pochłonęła tarcza — „zablokowane!" przy tarczy.
  Przy „block" krótki napis, że wróg się broni.
- Na końcu tury wroga tarcza = 0, dobierana jest nowa ręka (`startTurn`).

## 5. Balans na start

- Gracz ma już 5 serc (bez zmian).
- Zwykły atak wroga = 1–2 obrażeń, mocny atak = 3–4.
- Obrona wroga = 1–2 punkty tarczy na następną turę gracza.
- Dobrać liczby tak, żeby sam błąd nie zabijał od razu — bohater ma przegrywać
  dopiero po kilku słabych turach.

## 6. Ekran przegranej

- Już istnieje i działa: „Przegrana..." + przycisk „Jeszcze raz", a `save.ts`
  nie czyści postępu — czyli „surowce zostają". Trzeba tylko podpiąć, żeby
  przegrana przez turę wroga też go pokazywała (status „lost" → `finishBattle`).

## Testy (Vitest)

- Nowy `tests/combat.test.ts`:
  - tarcza pochłania cios, nadmiar zdejmuje serca,
  - tarcza gracza zeruje się na końcu tury wroga,
  - akcje idą w pętli (indeks zawija się po ostatniej),
  - obrona wroga daje tarczę pochłaniającą obrażenia gracza,
  - mocny atak zadaje więcej, przegrana przy sercach = 0.
- Zaktualizuj `tests/battle.test.ts`: testy „błędna odpowiedź zabiera serce"
  odpadną (pudło już nie bije) — zastąpi je logika z `combat.test.ts`.
- `tests/enemies.test.ts`: dopisz sprawdzanie pola `actions`.
- `npm run build` i `npm test` muszą przejść; potem commit po polsku i push.

## Do potwierdzenia

- Czy błędna odpowiedź ma już nie zadawać obrażeń (tylko blokować kartę),
  a wszystkie obrażenia wroga przenieść do osobnej tury wroga? (proponuję: tak)
- Kiedy zeruje się tarcza wroga z „block": po pierwszym trafieniu gracza, czy
  dopiero na koniec jego tury? (proponuję: działa do końca tury gracza, potem znika)