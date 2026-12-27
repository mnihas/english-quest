/**
 * Wielkie ryby zestawów (W-194, W-195): jedna na zestaw, złowienie jej kończy zestaw.
 * Bierze, gdy gracz przerobił lekcje zestawu i utrwalił większość jego słówek.
 * Czysty TypeScript bez Phasera; widoki są w `ui/harbourLegendViews.ts`.
 */

import rawLegends from '../data/legends.json';
import { CHAPTERS, isChapter } from './chapters';
import { chapterWords } from './gameData';
import { chapterLessons } from './gameKeys';
import {
  createHarbourRound,
  type HarbourContext,
  type HarbourRound,
  type HarbourTrip,
} from './harbour';
import { HARBOUR_ZONES, type HarbourZone } from './harbourData';
import type { SaveData } from './save';
import { lessonStars } from './school';
import { countWordStages } from './wordStages';

export interface LegendFish {
  readonly id: string;
  /** Zestaw, który ta ryba kończy. */
  readonly unit: number;
  readonly pl: string;
  readonly en: string;
}

/** Jedna część połowu: czego gracz słucha i jak trudny jest potem hol. */
export interface LegendPart {
  readonly listen: HarbourZone;
  readonly reel: HarbourZone;
}

/** Zdanie do nauki: para PL i EN, jak w `visitor.json`. */
export interface LegendLine {
  readonly en: string;
  readonly pl: string;
}

export interface LegendsData {
  readonly version: number;
  /** Jaka część słówek zestawu musi być utrwalona albo opanowana, w procentach. */
  readonly wordsPercent: number;
  readonly parts: readonly LegendPart[];
  readonly farewell: LegendLine;
  /** Gdy gracz ma już wszystkie wielkie ryby. */
  readonly farewellLast: LegendLine;
  readonly fish: readonly LegendFish[];
}

export function parseLegends(data: LegendsData): LegendsData {
  if (!(data.wordsPercent > 0 && data.wordsPercent <= 100)) {
    throw new RangeError('legends: zły próg słówek');
  }
  const zones = data.parts.flatMap((part) => [part.listen, part.reel]);
  if (zones.length === 0 || zones.some((zone) => !HARBOUR_ZONES.includes(zone))) {
    throw new RangeError('legends: zła część połowu');
  }
  if (new Set(data.fish.map((fish) => fish.id)).size !== data.fish.length) {
    throw new RangeError('legends: powtórzone id');
  }
  for (const chapter of CHAPTERS) {
    if (data.fish.filter((fish) => fish.unit === chapter).length !== 1) {
      throw new RangeError(`legends: zestaw ${String(chapter)} musi mieć jedną rybę`);
    }
  }
  return data;
}

export const LEGENDS_DATA = parseLegends(rawLegends as unknown as LegendsData);

export interface LegendsSave {
  /** Zestawy, w których ryba już bierze; późniejsza pomyłka jej nie płoszy. */
  readonly open: readonly number[];
  /** Zestawy zakończone złowieniem ryby. */
  readonly caught: readonly number[];
}

export function createEmptyLegendsSave(): LegendsSave {
  return { open: [], caught: [] };
}

export function sanitizeLegendsSave(value: unknown): LegendsSave {
  if (typeof value !== 'object' || value === null) return createEmptyLegendsSave();
  const entry = value as Partial<Record<keyof LegendsSave, unknown>>;
  const chapters = (stored: unknown): number[] =>
    Array.isArray(stored) ? [...new Set(stored.filter(isChapter))].sort((a, b) => a - b) : [];
  return { open: chapters(entry.open), caught: chapters(entry.caught) };
}

export function legendFish(chapter: number): LegendFish {
  const fish = LEGENDS_DATA.fish.find((item) => item.unit === chapter);
  if (fish === undefined) throw new RangeError(`legends: brak ryby zestawu ${String(chapter)}`);
  return fish;
}

export interface LegendProgress {
  /** `growing` = jeszcze nie bierze, `ready` = można łowić. */
  readonly state: 'growing' | 'ready' | 'caught';
  readonly lessons: { readonly n: number; readonly total: number };
  /** Słówka utrwalone i opanowane; `total` to próg, a nie cały zestaw. */
  readonly words: { readonly n: number; readonly total: number };
}

type LegendInput = Pick<SaveData, 'legends' | 'school' | 'words'>;

export function legendProgress(save: LegendInput, chapter: number): LegendProgress {
  const lessons = chapterLessons(chapter);
  const done = lessons.filter((lesson) => lessonStars(save.school, lesson.id) > 0).length;
  const counts = countWordStages(save.words, chapterWords(chapter));
  const needed = Math.ceil((counts.total * LEGENDS_DATA.wordsPercent) / 100);
  const firm = counts.consolidated + counts.mastered;
  const met = done >= lessons.length && firm >= needed;
  const { open, caught } = save.legends;
  return {
    state: caught.includes(chapter) ? 'caught' : met || open.includes(chapter) ? 'ready' : 'growing',
    lessons: { n: done, total: lessons.length },
    words: { n: Math.min(firm, needed), total: needed },
  };
}

/** Zapamiętuje ryby, które właśnie zaczęły brać; bez zmian zwraca ten sam zapis. */
export function openLegends(save: SaveData): SaveData {
  const fresh = CHAPTERS.filter(
    (chapter) =>
      !save.legends.open.includes(chapter) && legendProgress(save, chapter).state === 'ready',
  );
  if (fresh.length === 0) return save;
  return { ...save, legends: { ...save.legends, open: [...save.legends.open, ...fresh] } };
}

export function catchLegend(save: LegendsSave, chapter: number): LegendsSave {
  return save.caught.includes(chapter) ? save : { ...save, caught: [...save.caught, chapter] };
}

/** Następny niezakończony zestaw, po ostatnim od początku; null = wszystkie zakończone. */
export function nextChapter(save: LegendsSave, chapter: number): number | null {
  const order = [...CHAPTERS.slice(chapter + 1), ...CHAPTERS.slice(0, chapter)];
  return order.find((item) => !save.caught.includes(item)) ?? null;
}

// --- Wielki połów ---

/** Połów to wyprawa z jednym rzutem na część; w `results` są tylko wygrane części. */
export function createLegendTrip(): HarbourTrip {
  return {
    casts: LEGENDS_DATA.parts.length,
    time: 'evening',
    results: [],
    heard: 0,
    used: [],
    missed: [],
    bottleDone: true,
  };
}

/** Bieżąca część połowu. */
export function legendPart(trip: HarbourTrip): LegendPart {
  return LEGENDS_DATA.parts[Math.min(trip.results.length, LEGENDS_DATA.parts.length - 1)]!;
}

/** Pytania są tylko z kończonego zestawu, bez powtórek z wcześniejszych. */
export function createLegendRound(context: HarbourContext, trip: HarbourTrip): HarbourRound {
  const own = <T extends { readonly unit: number }>(items: readonly T[]): T[] =>
    items.filter((item) => item.unit === context.chapter);
  return createHarbourRound(
    { ...context, words: own(context.words), sentences: own(context.sentences) },
    trip,
    legendPart(trip).listen,
  );
}

/** Po pudle ta sama część dostaje nowe pytanie; wygrany hol przechodzi do następnej. */
export function finishLegendCast(
  trip: HarbourTrip,
  round: HarbourRound,
  won: boolean,
): HarbourTrip {
  return {
    ...trip,
    results: won ? [...trip.results, true] : trip.results,
    used: [...trip.used, round.sourceId],
  };
}
