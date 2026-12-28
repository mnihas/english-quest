/**
 * Zdobycze Czekusia (W-174): czapki za spotkania, pamiątki z miejsc, w których
 * gracz go spotkał, zguby z kopalni (W-196) i tańce, które widział. Wszystko wynika z zapisu `visitor`,
 * więc wcześniejsze spotkania też się liczą. Czysty TypeScript bez Phasera.
 */

import {
  VISITOR_DATA,
  VISITOR_PLACES,
  type VisitorPlace,
  type VisitorPrize,
  type VisitorSave,
} from './visitor';
import { DEFAULT_LANG } from './i18n';
import { getUiLang } from './settings';
import { text } from './texts';
import { DANCE_IDS, type DanceId } from './visitorDance';
import { FIND_IDS, type FindId } from './visitorFinds';

export type VisitorTrophy =
  | { readonly kind: 'hat'; readonly id: string; readonly prize: VisitorPrize }
  | { readonly kind: 'souvenir'; readonly id: string; readonly place: VisitorPlace }
  | { readonly kind: 'find'; readonly id: string; readonly find: FindId }
  | { readonly kind: 'dance'; readonly id: string; readonly dance: DanceId };

export const TROPHY_KINDS = ['hat', 'souvenir', 'find', 'dance'] as const satisfies ReadonlyArray<
  VisitorTrophy['kind']
>;

/** Id to zarazem część klucza napisów, np. `trophies.souvenir.arena.name`. */
export const VISITOR_TROPHIES: readonly VisitorTrophy[] = [
  ...VISITOR_DATA.prizes.map((prize) => ({ kind: 'hat' as const, id: prize.hat, prize })),
  ...VISITOR_PLACES.map((place) => ({ kind: 'souvenir' as const, id: place, place })),
  ...FIND_IDS.map((find) => ({ kind: 'find' as const, id: find, find })),
  ...DANCE_IDS.map((dance) => ({ kind: 'dance' as const, id: dance, dance })),
];

export function hasTrophy(save: VisitorSave, trophy: VisitorTrophy): boolean {
  switch (trophy.kind) {
    case 'hat':
      return save.meetings >= trophy.prize.meetings;
    case 'souvenir':
      return save.met[trophy.place] !== undefined;
    case 'find':
      return save.finds.includes(trophy.find);
    case 'dance':
      return save.dances.includes(trophy.dance);
  }
}

export function countTrophies(save: VisitorSave): { n: number; all: number } {
  const n = VISITOR_TROPHIES.filter((trophy) => hasTrophy(save, trophy)).length;
  return { n, all: VISITOR_TROPHIES.length };
}

/** Zapamiętuje taniec; ten sam drugi raz nic nie zmienia. */
export function withDance(save: VisitorSave, dance: DanceId): VisitorSave {
  return save.dances.includes(dance) ? save : { ...save, dances: [...save.dances, dance] };
}

/** Po polsku nazwa jest też po angielsku, żeby przy okazji zapamiętać słowo. */
export function trophyFullName(kind: VisitorTrophy['kind'], id: string): string {
  const key = `trophies.${kind}.${id}.name`;
  const name = text(key);
  const english = text(key, undefined, 'en');
  return getUiLang() === DEFAULT_LANG && english !== name ? `${name} = ${english}` : name;
}
