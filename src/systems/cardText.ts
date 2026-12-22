/**
 * Teksty kart, frakcji, efektów i nazwy wrogów w wybranym języku (W-83).
 *
 * Ustawienie `cardLang` decyduje tylko o tej grupie tekstów. Przy `'en'`
 * szukamy klucza z dopiskiem `.en` w `texts.json`; gdy tłumaczenia brak,
 * zwracamy polski tekst zamiast błędu. Pytania w walce, menu i reszta
 * napisów gry zostają po polsku (czytają `text()` bezpośrednio).
 *
 * Czysty TypeScript bez Phasera — da się testować w Vitest.
 */

import { getCardLang } from './settings';
import type { CardLang } from './settings';
import { hasText, text } from './texts';
import type { TextVars } from './texts';
import type { CardEffectType, DeckCard, Enemy, FactionId } from './types';

/** Tekst z tej grupy w bieżącym (albo podanym) języku kart. */
export function cardText(
  key: string,
  vars?: TextVars,
  lang: CardLang = getCardLang(),
): string {
  if (lang === 'en') {
    const enKey = `${key}.en`;
    if (hasText(enKey)) return text(enKey, vars);
  }
  return text(key, vars);
}

/** Nazwa karty w wybranym języku; brak `nameEn` daje polską nazwę. */
export function cardName(
  card: Pick<DeckCard, 'name' | 'nameEn'>,
  lang: CardLang = getCardLang(),
): string {
  if (lang === 'en' && typeof card.nameEn === 'string' && card.nameEn.trim() !== '') {
    return card.nameEn;
  }
  return card.name;
}

/** Nazwa wroga w wybranym języku; brak `nameEn` daje polską nazwę. */
export function enemyName(
  enemy: Pick<Enemy, 'name' | 'nameEn'>,
  lang: CardLang = getCardLang(),
): string {
  if (lang === 'en' && typeof enemy.nameEn === 'string' && enemy.nameEn.trim() !== '') {
    return enemy.nameEn;
  }
  return enemy.name;
}

/** Podpowiedź karty po długim przytrzymaniu (`card.hint.<id>`). */
export function cardHint(cardId: string, lang: CardLang = getCardLang()): string {
  return cardText(`card.hint.${cardId}`, undefined, lang);
}

/** Nazwa frakcji, np. „Kowale” / „Smiths”. */
export function factionName(faction: FactionId, lang: CardLang = getCardLang()): string {
  return cardText(`faction.${faction}`, undefined, lang);
}

/**
 * Nazwa frakcji w zdaniu o sojuszu („z Kowalem”).
 * Po angielsku nie ma przypadków, więc wystarczy zwykła nazwa.
 */
export function factionInstanceName(
  faction: FactionId,
  lang: CardLang = getCardLang(),
): string {
  if (lang === 'en') return factionName(faction, lang);
  return text(`faction.${faction}.inst`);
}

/**
 * Krótki efekt karty, np. „+1 cios” / „+1 hit”.
 * Angielska wersja nie odmienia przez liczbę mnogą po polsku: są osobne
 * klucze `...en` i `...Many.en`.
 */
export function effectLabel(
  type: CardEffectType,
  n: number,
  lang: CardLang = getCardLang(),
): string {
  const count = Math.max(0, Math.round(n));
  if (count === 1) return cardText(`effect.short.${type}`, { n: count }, lang);
  return cardText(`effect.short.${type}Many`, { n: count }, lang);
}

/** Efekt nad miniaturą na stole: „-2”, „+1 tarcza” / „+1 shield”. */
export function popupLabel(
  type: CardEffectType | 'damage',
  n: number,
  lang: CardLang = getCardLang(),
): string {
  const count = Math.max(0, Math.round(n));
  if (type === 'damage') return cardText('battle.popupDamage', { n: count }, lang);
  if (count === 1) return cardText(`battle.popup${cap(type)}`, { n: count }, lang);
  return cardText(`battle.popup${cap(type)}Many`, { n: count }, lang);
}

function cap(type: CardEffectType): string {
  if (type === 'shield') return 'Shield';
  if (type === 'draw') return 'Draw';
  return 'Heart';
}
