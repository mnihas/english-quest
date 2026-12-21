/**
 * Napisy interfejsu.
 *
 * Wszystkie widoczne teksty leżą w src/data/texts.json, żeby dało się je
 * zmieniać bez dotykania kodu. Ten moduł tylko podstawia miejsca w rodzaju
 * `{n}` albo `{name}`.
 */

import rawTexts from '../data/texts.json';
import type { TextsData } from './types';

const DATA = rawTexts as unknown as TextsData;
const TEXTS: Readonly<Record<string, string>> = DATA.texts;

export interface TextVars {
  [name: string]: string | number;
}

/**
 * Zwraca napis z texts.json z podstawionymi miejscami.
 * Nieznany klucz zwraca sam klucz — łatwo wtedy zauważyć brakujący tekst,
 * a gra nie pada.
 */
export function text(key: string, vars?: TextVars): string {
  const template = TEXTS[key];
  if (template === undefined) return key;
  if (vars === undefined) return template;

  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

/** Czy w texts.json jest taki klucz (przydaje się w testach i przy rozwoju). */
export function hasText(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(TEXTS, key);
}
