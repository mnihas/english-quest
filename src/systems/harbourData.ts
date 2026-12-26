/** Dane przystani (W-99): typy i sprawdzanie przy starcie. Czysty TypeScript bez Phasera. */

import type { ForgeSentence } from './types';

/** Odległości rzutu od najłatwiejszej. */
export const HARBOUR_ZONES = ['shallow', 'bay', 'deep'] as const;
export type HarbourZone = (typeof HARBOUR_ZONES)[number];

/** Pora wyprawy; `any` przy gatunku znaczy, że bierze zawsze. */
export const HARBOUR_TIMES = ['morning', 'day', 'evening'] as const;
export type HarbourTime = (typeof HARBOUR_TIMES)[number];

export const HARBOUR_UPGRADE_IDS = ['rod', 'reel', 'bait'] as const;
export type HarbourUpgradeId = (typeof HARBOUR_UPGRADE_IDS)[number];

export const HARBOUR_MEALS = ['soup', 'sandwich'] as const;
export type HarbourMeal = (typeof HARBOUR_MEALS)[number];

export interface FishSpecies {
  readonly id: string;
  readonly pl: string;
  readonly en: string;
  readonly zone: HarbourZone;
  /** Cena w monetach. */
  readonly coins: number;
  /** Najmniejsza i największa długość w centymetrach. */
  readonly cm: readonly [number, number];
  readonly time: 'any' | 'morning' | 'evening';
}

export interface HarbourData {
  readonly version: number;
  readonly fish: readonly FishSpecies[];
  /** Wagi losowania gatunku; `undiscovered` mnoży wagę nieznanych. */
  readonly weights: {
    readonly any: number;
    readonly morning: number;
    readonly evening: number;
    readonly undiscovered: number;
  };
  /** Ile ryb do wyboru pływa w każdej strefie. */
  readonly choices: Readonly<Record<HarbourZone, number>>;
  /** Po ilu rzutach wraca pomylone słowo. */
  readonly missedReturnsAfter: number;
  readonly reel: {
    readonly startProgress: number;
    readonly leakPerSecond: number;
    /** Czas na „Bierze!”, zanim zacznie się hol. */
    readonly biteSeconds: number;
    /** O ile punktów procentowych rośnie pole za dobrą odpowiedź bez powtórek. */
    readonly firstListenBonus: number;
    readonly difficulty: Readonly<Record<HarbourZone, number>>;
  };
  /** Największa ryba po ponownym słuchaniu, w procentach. */
  readonly repeatedSizePercent: number;
  readonly bottle: {
    readonly afterCast: number;
    readonly words: number;
    readonly choices: number;
    readonly coins: number;
  };
  /** Ile ryb kosztuje posiłek. */
  readonly meals: Readonly<Record<HarbourMeal, number>>;
  readonly upgrades: {
    readonly masteredWordsForTop: number;
    readonly rod: { readonly prices: readonly number[]; readonly zonePercent: readonly number[] };
    readonly reel: { readonly prices: readonly number[]; readonly seconds: readonly number[] };
    readonly bait: { readonly prices: readonly number[]; readonly casts: readonly number[] };
  };
}

/** Zdanie ze słuchu: angielskie, dobre tłumaczenie i dwa różniące się szczegółem. */
export interface HarbourSentence {
  readonly id: string;
  readonly unit: number;
  readonly en: string;
  readonly pl: string;
  readonly words: readonly string[];
  /** Lekcje Szkoły o gramatyce tego zdania (W-188). */
  readonly lessons: readonly string[];
  readonly wrong: readonly string[];
}

export interface HarbourSentencesData {
  readonly version: number;
  /** `id` wskazuje zdanie z `forgeSentences.json`. */
  readonly sentences: ReadonlyArray<{ readonly id: string; readonly wrong: readonly string[] }>;
}

export function parseHarbour(data: HarbourData): HarbourData {
  const ids = new Set<string>();
  for (const fish of data.fish) {
    const label = `harbour: ryba ${String(fish.id)}`;
    if (typeof fish.id !== 'string' || ids.has(fish.id)) throw new RangeError(`${label}: złe id`);
    ids.add(fish.id);
    if (fish.pl.trim() === '' || fish.en.trim() === '') throw new RangeError(`${label}: brak nazwy`);
    if (!HARBOUR_ZONES.includes(fish.zone)) throw new RangeError(`${label}: nieznana strefa`);
    if (!Number.isInteger(fish.coins) || fish.coins <= 0) throw new RangeError(`${label}: zła cena`);
    if (fish.cm[0] <= 0 || fish.cm[1] <= fish.cm[0]) throw new RangeError(`${label}: zła długość`);
  }
  for (const zone of HARBOUR_ZONES) {
    if (!data.fish.some((fish) => fish.zone === zone && fish.time === 'any')) {
      throw new RangeError(`harbour: strefa ${zone} nie ma ryb na każdą porę`);
    }
    if (data.choices[zone] < 2) throw new RangeError(`harbour: za mało wyborów w ${zone}`);
  }
  const { rod, reel, bait } = data.upgrades;
  if (
    rod.zonePercent.length !== rod.prices.length + 1 ||
    reel.seconds.length !== reel.prices.length + 1 ||
    bait.casts.length !== bait.prices.length + 1
  ) {
    throw new RangeError('harbour: ulepszenie ma złą liczbę wartości');
  }
  return data;
}

/** Łączy błędne tłumaczenia ze zdaniami kuźni. */
export function parseHarbourSentences(
  data: HarbourSentencesData,
  sentences: readonly ForgeSentence[],
  choices: number,
): HarbourSentence[] {
  const known = new Map(sentences.map((item) => [item.id, item]));
  const seen = new Set<string>();
  return data.sentences.map(({ id, wrong }) => {
    const label = `harbourSentences: zdanie ${String(id)}`;
    const base = known.get(id);
    if (base === undefined || seen.has(id)) throw new RangeError(`${label}: złe id`);
    seen.add(id);
    if (new Set([base.pl, ...wrong]).size !== choices || wrong.length !== choices - 1) {
      throw new RangeError(`${label}: zła liczba różnych tłumaczeń`);
    }
    return { id, unit: base.unit, en: base.en, pl: base.pl, words: base.words, lessons: base.lessons, wrong };
  });
}
