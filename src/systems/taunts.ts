/**
 * Kwestie wroga przy pudle i w turze wroga (W-76, W-77, W-78).
 *
 * Po pudle wróg mówi przechwałkę z `tauntLinesPl` (W-77). Gdy po pudle
 * tura gracza się kończy (brak kart do zagrania albo „Koniec tury”),
 * tura wroga czeka na koniec tej kwestii i nie powtarza przechwałki
 * po swoim ciosie (W-78). Poprawna karta po pudle (albo nowa tura)
 * zdejmuje to ograniczenie — wtedy po ciosie wroga pada przechwałka (W-76).
 *
 * Czysty TypeScript bez Phasera — wszystko da się sprawdzić w Vitest.
 */

/** Pamięć kwestii wroga w bieżącej turze gracza. */
export interface TauntFlow {
  /** Po pudle w tej turze: kwestia z pudła leci do końca, tura wroga milczy. */
  readonly missedThisTurn: boolean;
}

/** Nowa tura gracza bez kwestii po pudle. */
export function createTauntFlow(): TauntFlow {
  return { missedThisTurn: false };
}

/** Pudło przy karcie — wróg powie kwestię z pudła (W-77). */
export function recordMiss(flow: TauntFlow): TauntFlow {
  return { ...flow, missedThisTurn: true };
}

/** Poprawna karta po pudle — kwestia z pudła nie jest już ostatnia w turze. */
export function recordCorrect(flow: TauntFlow): TauntFlow {
  return flow.missedThisTurn ? createTauntFlow() : flow;
}

/** Plan kwestii na początek tury wroga. */
export interface EnemyTurnTauntPlan {
  /** Tura wroga czeka na koniec kwestii z pudła (W-78). */
  readonly waitForMissTaunt: boolean;
  /** Po ciosie wroga pada przechwałka (W-76). */
  readonly tauntAfterHit: boolean;
  /** Stan dla kolejnej tury gracza. */
  readonly flow: TauntFlow;
}

/** Rozstrzyga, czy tura wroga czeka na kwestię z pudła i czy po ciosie jest przechwałka. */
export function planEnemyTurnTaunts(flow: TauntFlow): EnemyTurnTauntPlan {
  if (!flow.missedThisTurn) {
    return { waitForMissTaunt: false, tauntAfterHit: true, flow: createTauntFlow() };
  }
  return { waitForMissTaunt: true, tauntAfterHit: false, flow: createTauntFlow() };
}
