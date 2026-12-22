/**
 * Napisy interfejsu.
 *
 * Wszystkie widoczne teksty leżą w src/data/texts.json jako mapy po kodzie
 * języka (W-92), żeby dało się je zmieniać bez dotykania kodu. Ten moduł
 * wybiera język interfejsu (`uiLang`) i podstawia miejsca w rodzaju `{n}`
 * albo `{name}`. Brak tłumaczenia daje polski tekst, bez błędu.
 */

import rawTexts from '../data/texts.json';
import { localizedText, type Lang } from './i18n';
import { getUiLang } from './settings';
import type { TextsData } from './types';

const DATA = rawTexts as unknown as TextsData;
const TEXTS: Readonly<Record<string, TextsData['texts'][string]>> = DATA.texts;

export interface TextVars {
  [name: string]: string | number;
}

/**
 * Zwraca napis z texts.json w podanym (albo bieżącym) języku interfejsu
 * z podstawionymi miejscami. Brak tłumaczenia daje polski tekst.
 * Nieznany klucz zwraca sam klucz — łatwo wtedy zauważyć brakujący tekst,
 * a gra nie pada.
 */
export function text(key: string, vars?: TextVars, lang: Lang = getUiLang()): string {
  const template = localizedText(TEXTS[key], lang);
  if (template === undefined) return key;
  if (vars === undefined) return template;

  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

/** Czy w texts.json jest taki klucz (w dowolnym języku). */
export function hasText(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(TEXTS, key);
}
