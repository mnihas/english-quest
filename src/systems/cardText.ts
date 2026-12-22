/**
 * Teksty kart, frakcji, efektów i nazwy wrogów w wybranym języku (W-83, W-92).
 *
 * Ustawienie `cardLang` decyduje tylko o tej grupie tekstów. Nazwy kart i
 * wrogów oraz teksty interfejsu kart leżą w danych jako mapy po kodzie języka;
 * gdy tłumaczenia brak, zwracamy polski tekst zamiast błędu. Pytania w walce,
 * menu i reszta napisów gry korzystają z języka interfejsu (`uiLang`).
 *
 * Czysty TypeScript bez Phasera — da się testować w Vitest.
 */

import { localizedText } from './i18n';
import { getCardLang } from './settings';
import type { CardLang } from './settings';
import { text } from './texts';
import type { TextVars } from './texts';
import type { CardEffectType, DeckCard, Enemy, FactionId } from './types';

/** Tekst z tej grupy w bieżącym (albo podanym) języku kart. */
export function cardText(
  key: string,
  vars?: TextVars,
  lang: CardLang = getCardLang(),
): string {
  return text(key, vars, lang);
}

/** Nazwa karty w wybranym języku; brak tłumaczenia daje polską nazwę. */
export function cardName(
  card: Pick<DeckCard, 'name'>,
  lang: CardLang = getCardLang(),
): string {
  return localizedText(card.name, lang) ?? '';
}

/** Nazwa wroga w wybranym języku; brak tłumaczenia daje polską nazwę. */
export function enemyName(
  enemy: Pick<Enemy, 'name'>,
  lang: CardLang = getCardLang(),
): string {
  return localizedText(enemy.name, lang) ?? '';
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
  return text(`faction.${faction}.inst`, undefined, lang);
}

/** Forma liczby mnogiej w języku polskim: 1 (`one`), 2–4 (`few`, poza 12–14), reszta (`many`). */
export type PluralForm = 'one' | 'few' | 'many';

/** Wybór formy odmiany dla liczby `n` (wspólny dla podglądu karty i etykiet efektów). */
export function pluralKey(n: number): PluralForm {
  if (n === 1) return 'one';
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return 'few';
  return 'many';
}

/**
 * Krótki efekt karty, np. „+1 cios” / „+1 hit”.
 * Polska wersja ma osobne klucze dla 2–4 (`...Few`) i 5+ (`...Many`).
 */
export function effectLabel(
  type: CardEffectType,
  n: number,
  lang: CardLang = getCardLang(),
): string {
  const count = Math.max(0, Math.round(n));
  const form = pluralKey(count);
  if (form === 'one') return cardText(`effect.short.${type}`, { n: count }, lang);
  if (form === 'few') return cardText(`effect.short.${type}Few`, { n: count }, lang);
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
  const form = pluralKey(count);
  if (form === 'one') return cardText(`battle.popup${cap(type)}`, { n: count }, lang);
  if (form === 'few') return cardText(`battle.popup${cap(type)}Few`, { n: count }, lang);
  return cardText(`battle.popup${cap(type)}Many`, { n: count }, lang);
}

function cap(type: CardEffectType): string {
  if (type === 'shield') return 'Shield';
  if (type === 'draw') return 'Draw';
  return 'Heart';
}
