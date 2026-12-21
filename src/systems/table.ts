/**
 * Stół walki: karty zagrane w tej turze i licznik tury.
 *
 * Miniatury na stole pokazują karty, które właśnie zadziałały. Na koniec tury
 * zjeżdżają na stos odrzuconych, a licznik wraca do zera. Ten moduł nie rysuje
 * niczego — scena tylko czyta z niego dane.
 */

import type { DeckCard } from './types';

/** Karta zagrana w tej turze. */
export interface PlayedCard {
  readonly card: DeckCard;
  /** Czy przy tej karcie zadziałał bonus sojuszu. */
  readonly allyBonus: boolean;
}

/** Licznik widoczny nad stołem. */
export interface TurnStats {
  readonly damage: number;
  readonly shield: number;
}

export interface TableState {
  readonly played: readonly PlayedCard[];
  readonly stats: TurnStats;
}

/** Pusty stół — początek tury. */
export function createTable(): TableState {
  return {
    played: [],
    stats: { damage: 0, shield: 0 },
  };
}

/**
 * Dokłada zagraną kartę i zwiększa licznik tury.
 * Obrażenia i tarcza są już po wszystkich mnożnikach, czyli takie, jakie
 * naprawdę dostał wróg albo gracz.
 */
export function recordPlay(
  table: TableState,
  card: DeckCard,
  allyBonus: boolean,
  damage: number,
  shieldGained: number,
): TableState {
  return {
    played: [...table.played, { card, allyBonus }],
    stats: {
      damage: table.stats.damage + Math.max(0, Math.round(damage)),
      shield: table.stats.shield + Math.max(0, Math.round(shieldGained)),
    },
  };
}

/** Czyści stół na nową turę (miniatury zjeżdżają wtedy na stos odrzuconych). */
export function resetTurn(table: TableState): TableState {
  if (table.played.length === 0 && table.stats.damage === 0 && table.stats.shield === 0) {
    return table;
  }
  return createTable();
}
