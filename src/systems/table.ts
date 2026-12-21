/**
 * Stół walki: karty zagrane w tej turze i licznik tury.
 *
 * Miniatury na stole pokazują karty, które właśnie zadziałały. Każda karta
 * pamięta swoje efekty (obrażenia, tarcza, serca, dobranie), żeby scena mogła
 * napisać nad nią „-2”, „+1 tarcza” albo „+1 karta”. Na koniec tury miniatury
 * zjeżdżają na stos odrzuconych, a licznik wraca do zera.
 *
 * Ten moduł nie rysuje niczego — scena tylko czyta z niego dane.
 */

import type { DeckCard } from './types';

/** Efekty jednej zagranej karty, już po mnożnikach i bonusach. */
export interface PlayedEffects {
  /** Ile życia naprawdę stracił wróg. */
  readonly damage: number;
  /** Ile punktów tarczy doszło. */
  readonly shield: number;
  /** Ile serc gracz odzyskał. */
  readonly hearts: number;
  /** Ile kart gracz dobrał. */
  readonly draw: number;
}

/** Karta zagrana w tej turze. */
export interface PlayedCard {
  readonly card: DeckCard;
  /** Czy przy tej karcie zadziałał bonus sojuszu. */
  readonly allyBonus: boolean;
  readonly damage: number;
  readonly shield: number;
  readonly hearts: number;
  readonly draw: number;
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

function positive(value: number): number {
  return Math.max(0, Math.round(value));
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
  effects: PlayedEffects,
): TableState {
  const damage = positive(effects.damage);
  const shield = positive(effects.shield);
  const hearts = positive(effects.hearts);
  const draw = positive(effects.draw);

  return {
    played: [...table.played, { card, allyBonus, damage, shield, hearts, draw }],
    stats: {
      damage: table.stats.damage + damage,
      shield: table.stats.shield + shield,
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
