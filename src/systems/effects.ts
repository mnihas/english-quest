/**
 * Śmieszne efekty po trafieniu wroga.
 *
 * Lista efektów i napisy do dymku siedzą w `src/data/effects.json`, żeby nowy
 * napis był wpisem w danych, a nie zmianą kodu. Napisy są mapami po kodzie
 * języka (W-92). Ten moduł nie używa Phasera — tylko sprawdza dane i losuje,
 * więc da się go testować w Vitest.
 */

import { DEFAULT_LANG, SUPPORTED_LANGS, type LocalizedList } from './i18n';
import type { Rng } from './rng';
import type { EffectsData, HitEffectId } from './types';

/** Efekty, które potrafi odegrać scena (kolejność nie ma znaczenia). */
export const HIT_EFFECT_IDS: readonly HitEffectId[] = ['squash', 'stars', 'comic', 'flight'];

/** Efekty muszą być co najmniej dwa, żeby cios specjalny mógł połączyć różne. */
export const MIN_HIT_EFFECTS = 2;

function isHitEffectId(value: string): value is HitEffectId {
  return (HIT_EFFECT_IDS as readonly string[]).includes(value);
}

function checkComicWords(map: unknown): void {
  if (typeof map !== 'object' || map === null || Array.isArray(map)) {
    throw new RangeError('effects: napisy do dymku (comicWords) muszą być mapą języków');
  }
  const words = map as Record<string, unknown>;
  for (const lang of SUPPORTED_LANGS) {
    if (lang !== DEFAULT_LANG && !(lang in words)) continue;
    const list = words[lang];
    if (
      !Array.isArray(list) ||
      list.length === 0 ||
      list.some((word) => typeof word !== 'string' || word.trim() === '')
    ) {
      throw new RangeError(
        `effects: pusta lista napisów do dymku (comicWords.${lang})`,
      );
    }
  }
  for (const [lang, list] of Object.entries(words)) {
    if (
      !Array.isArray(list) ||
      list.length === 0 ||
      list.some((word) => typeof word !== 'string' || word.trim() === '')
    ) {
      throw new RangeError(
        `effects: pusta lista napisów do dymku (comicWords.${lang})`,
      );
    }
  }
}

/**
 * Sprawdza `effects.json` i zwraca dane w niezmienialnej formie.
 * Rzuca `RangeError`, gdy lista jest pusta, powtórzona albo nieznana.
 */
export function parseEffects(data: EffectsData): EffectsData {
  if (!Array.isArray(data.effects) || data.effects.length < MIN_HIT_EFFECTS) {
    throw new RangeError(`effects: potrzeba co najmniej ${String(MIN_HIT_EFFECTS)} efektów`);
  }

  const seen = new Set<string>();
  for (const effect of data.effects) {
    if (typeof effect !== 'string' || !isHitEffectId(effect)) {
      throw new RangeError(`effects: nieznany efekt "${String(effect)}"`);
    }
    if (seen.has(effect)) {
      throw new RangeError(`effects: powtórzony efekt "${effect}"`);
    }
    seen.add(effect);
  }

  checkComicWords(data.comicWords);

  const comicWords: Record<string, string[]> = {};
  for (const [lang, list] of Object.entries(data.comicWords as Record<string, readonly string[]>)) {
    comicWords[lang] = list.slice();
  }

  return {
    version: data.version,
    effects: data.effects.slice(),
    comicWords: comicWords as unknown as LocalizedList,
  };
}

/** Losuje jeden efekt po trafieniu. */
export function pickHitEffect(rng: Rng, effects: readonly HitEffectId[]): HitEffectId {
  return rng.pick(effects);
}

/**
 * Losuje dwa RÓŻNE efekty dla ciosu specjalnego.
 * Gdy w danych jest tylko jeden efekt, zwraca go dwa razy.
 */
export function pickSpecialEffects(
  rng: Rng,
  effects: readonly HitEffectId[],
): readonly [HitEffectId, HitEffectId] {
  if (effects.length < 2) {
    const only = effects[0]!;
    return [only, only];
  }
  const [first, second] = rng.shuffle(effects);
  return [first!, second!];
}

/** Losuje napis do dymku komiksowego. */
export function pickComicWord(rng: Rng, words: readonly string[]): string {
  return rng.pick(words);
}
