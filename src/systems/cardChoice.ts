/**
 * Podgląd działania karty w okienku „Uderz albo ryzykuj” (W-85).
 *
 * Liczy to samo, co `playCard` (siła x1–x3, sojusz, KRYTYK), żeby przycisk
 * pokazywał graczowi prawdziwą liczbę obrażeń, tarczy, serc i kart.
 * Czysty TypeScript bez Phasera — da się testować w Vitest.
 */

import { cardEffectTotals } from './battle';
import type { BattleState, PlayableCard } from './battle';
import { text } from './texts';
import type { CardEffectType } from './types';

export interface CardChoicePreview {
  /** Tekst działania, np. „4 obrażenia” albo „2 tarcze, 1 karta”. */
  readonly effect: string;
  /** Obrażenia przed tarczą wroga (0, gdy karta nie bije). */
  readonly damage: number;
  /** Czy podany cios pokona wroga razem z jego tarczą. */
  readonly lethal: boolean;
}

function pluralKey(n: number): 'one' | 'few' | 'many' {
  if (n === 1) return 'one';
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return 'few';
  return 'many';
}

function effectPart(type: CardEffectType, value: number): string {
  const n = Math.max(0, Math.round(value));
  const form = pluralKey(n);
  switch (type) {
    case 'damage':
      if (form === 'one') return text('battle.preview.damageOne', { n });
      if (form === 'few') return text('battle.preview.damage', { n });
      return text('battle.preview.damageMany', { n });
    case 'shield':
      if (form === 'one') return text('battle.preview.shield', { n });
      if (form === 'few') return text('battle.preview.shieldFew', { n });
      return text('battle.preview.shieldMany', { n });
    case 'heart':
      if (form === 'one') return text('battle.preview.heart', { n });
      if (form === 'few') return text('battle.preview.heartFew', { n });
      return text('battle.preview.heartMany', { n });
    case 'draw':
      if (form === 'one') return text('battle.preview.draw', { n });
      if (form === 'few') return text('battle.preview.drawFew', { n });
      return text('battle.preview.drawMany', { n });
  }
}

/** Czy karta ma obrażenia (na karcie z obrażeniami przycisk mówi „Uderz”, inaczej „Zagraj”). */
export function cardDealsDamage(card: PlayableCard): boolean {
  if (Math.max(0, Math.round(card.damage)) > 0) return true;
  return card.effect?.type === 'damage' && card.effect.value > 0;
}

/** Podgląd działania karty przy danej sile (1–3) i KRYTYKU. */
export function cardChoicePreview(
  battle: BattleState,
  card: PlayableCard,
  strength: number,
  critic: boolean,
): CardChoicePreview {
  const totals = cardEffectTotals(battle, card, strength, critic);
  const parts: string[] = [];
  if (totals.damage > 0) parts.push(effectPart('damage', totals.damage));
  if (totals.shield > 0) parts.push(effectPart('shield', totals.shield));
  if (totals.heal > 0) parts.push(effectPart('heart', totals.heal));
  if (totals.draw > 0) parts.push(effectPart('draw', totals.draw));

  return {
    effect: parts.join(', '),
    damage: totals.damage,
    lethal:
      totals.damage > 0 &&
      totals.damage >= battle.enemyHp + battle.enemyShield,
  };
}
