/**
 * Zdobycze Czekusia (W-174): czapki za spotkania, pamiątki z miejsc, w których
 * gracz go spotkał, i tańce, które widział. Zguby z kopalni liczy `visitorFinds.ts` (W-196). Wszystko wynika z zapisu `visitor`,
 * więc wcześniejsze spotkania też się liczą. Czysty TypeScript bez Phasera.
 */

import {
  VISITOR_DATA,
  VISITOR_PLACES,
  type VisitorPlace,
  type VisitorPrize,
  type VisitorSave,
} from './visitor';
import { DANCE_IDS, type DanceId } from './visitorDance';
import { ALL_FINDS } from './findsData';

export type VisitorTrophy =
  | { readonly kind: 'hat'; readonly id: string; readonly prize: VisitorPrize }
  | { readonly kind: 'souvenir'; readonly id: string; readonly place: VisitorPlace }
  | { readonly kind: 'dance'; readonly id: string; readonly dance: DanceId };

export const TROPHY_KINDS = ['hat', 'souvenir', 'dance'] as const satisfies ReadonlyArray<
  VisitorTrophy['kind']
>;

/** Id to zarazem część klucza napisów, np. `trophies.souvenir.arena.name`. */
export const VISITOR_TROPHIES: readonly VisitorTrophy[] = [
  ...VISITOR_DATA.prizes.map((prize) => ({ kind: 'hat' as const, id: prize.hat, prize })),
  ...VISITOR_PLACES.map((place) => ({ kind: 'souvenir' as const, id: place, place })),
  ...DANCE_IDS.map((dance) => ({ kind: 'dance' as const, id: dance, dance })),
];

export function hasTrophy(save: VisitorSave, trophy: VisitorTrophy): boolean {
  switch (trophy.kind) {
    case 'hat':
      return save.meetings >= trophy.prize.meetings;
    case 'souvenir':
      return save.met[trophy.place] !== undefined;
    case 'dance':
      return save.dances.includes(trophy.dance);
  }
}

/** Razem ze zgubami z kopalni. */
export function countTrophies(save: VisitorSave): { n: number; all: number } {
  const n = VISITOR_TROPHIES.filter((trophy) => hasTrophy(save, trophy)).length;
  return { n: n + save.finds.length, all: VISITOR_TROPHIES.length + ALL_FINDS.length };
}

/** Zapamiętuje taniec; ten sam drugi raz nic nie zmienia. */
export function withDance(save: VisitorSave, dance: DanceId): VisitorSave {
  return save.dances.includes(dance) ? save : { ...save, dances: [...save.dances, dance] };
}
