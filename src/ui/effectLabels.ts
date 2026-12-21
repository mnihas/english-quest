/**
 * Odmiana efektów kart po polsku: 1 cios, 2 ciosy; 1 tarcza, 2 tarcze itd.
 * Jedno miejsce dla karty, miniatury na stole i paska sojuszu.
 */

import { text } from '../systems/texts';
import type { CardEffectType } from '../systems/types';

/** Krótki efekt bez znaku, np. „+1 cios”, „+2 tarcze”. */
export function effectLabel(type: CardEffectType, n: number): string {
  const count = Math.max(0, Math.round(n));
  if (count === 1) return text(`effect.short.${type}`, { n: count });
  return text(`effect.short.${type}Many`, { n: count });
}

/** Efekt nad miniaturą na stole: „-2”, „+1 tarcza”, „+2 serca”. */
export function popupLabel(type: CardEffectType | 'damage', n: number): string {
  const count = Math.max(0, Math.round(n));
  if (type === 'damage') return text('battle.popupDamage', { n: count });
  if (count === 1) return text(`battle.popup${cap(type)}`, { n: count });
  return text(`battle.popup${cap(type)}Many`, { n: count });
}

function cap(type: CardEffectType): string {
  if (type === 'shield') return 'Shield';
  if (type === 'draw') return 'Draw';
  return 'Heart';
}
