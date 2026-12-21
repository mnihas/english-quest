/**
 * Podsumowanie jednej walki.
 *
 * Trzymamy je osobno od całej runy: po pokonaniu wroga licznik zaczyna się od
 * zera, a ekran nagrody pokazuje tylko to, co wydarzyło się w tej walce.
 * Czysty TypeScript bez Phasera — da się testować.
 */

export interface BattleSummary {
  /** Łączne obrażenia zadane w tej walce (po combo i KRYTYKU). */
  readonly damageDealt: number;
  /** Najdłuższa seria dobrych odpowiedzi w tej walce. */
  readonly bestCombo: number;
}

/** Puste podsumowanie — początek walki. */
export const EMPTY_BATTLE_SUMMARY: BattleSummary = Object.freeze({
  damageDealt: 0,
  bestCombo: 0,
});

/** Dopisuje trafienie do podsumowania i zwraca nowy obiekt. */
export function afterHit(
  summary: BattleSummary,
  damage: number,
  combo: number,
): BattleSummary {
  const dealt = Math.max(0, Math.round(damage));
  const streak = Math.max(0, Math.floor(combo));

  if (dealt === 0 && streak <= summary.bestCombo) return summary;

  return {
    damageDealt: summary.damageDealt + dealt,
    bestCombo: Math.max(summary.bestCombo, streak),
  };
}
