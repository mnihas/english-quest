/**
 * Magiczne ziemniaki (W-202–W-205): każdą lekcję gramatyki zaczyna inny ziemniak, a lekcja
 * bez pomyłki daje jego kartkę. Kartki wynikają z gwiazdek Szkoły, więc nie mają
 * własnego zapisu: gwiazdka to kartka, 2 gwiazdki to złota kartka.
 * Czysty TypeScript bez Phasera; rysuje `ui/potatoStage.ts` i `scenes/PotatoesScene.ts`.
 */
import rawPotatoes from '../data/potatoes.json';
import type { LocalizedText } from './i18n';
import type { Rng } from './rng';
import { MAX_STARS, lessonStars, type SchoolSave } from './school';

type Line = Readonly<Record<'pl' | 'en', string>>;

export interface PotatoCard {
  /** Id lekcji albo `secret`. */
  readonly id: string;
  readonly name: LocalizedText;
  /** Krótsza nazwa na małe pole w albumie, gdy pełna się nie mieści. */
  readonly short?: LocalizedText;
  /** Zdanie do nauki na kartce, po angielsku z tłumaczeniem. */
  readonly card: Line;
}

export interface Potato extends PotatoCard {
  /** Powitanie na początku lekcji. */
  readonly hello: Line;
}

interface PotatoData {
  /** Czekuś zagaduje ziemniaka średnio raz na tyle lekcji. */
  readonly jokeOneIn: number;
  readonly won: readonly Line[];
  readonly again: readonly Line[];
  /** Odpowiedzi na zdania Czekusia z `visitor.json` (`potato`), w tej samej kolejności. */
  readonly replies: readonly Line[];
  readonly potatoes: readonly Potato[];
  readonly secret: PotatoCard;
}

export const POTATO_DATA: PotatoData = rawPotatoes;
export const SECRET_POTATO = POTATO_DATA.secret.id;
/** Wszystkie kartki w kolejności rysunków: lekcje, a na końcu tajna. */
export const POTATO_CARDS: readonly PotatoCard[] = [...POTATO_DATA.potatoes, POTATO_DATA.secret];

export type CardKind = 'none' | 'normal' | 'gold';
export interface EarnedCard {
  readonly id: string;
  readonly gold: boolean;
}

export function findPotato(lessonId: string): Potato {
  const potato = POTATO_DATA.potatoes.find((item) => item.id === lessonId);
  if (potato === undefined) throw new RangeError(`potatoes: lekcja "${lessonId}" nie ma ziemniaka`);
  return potato;
}

/** Numer klatki w obu arkuszach. */
export function potatoFrame(id: string): number {
  return POTATO_CARDS.findIndex((item) => item.id === id);
}

/** Tajna kartka pojawia się po zebraniu wszystkich, a złota jest, gdy wszystkie są złote. */
export function cardKind(school: SchoolSave, id: string): CardKind {
  const stars =
    id === SECRET_POTATO
      ? Math.min(...POTATO_DATA.potatoes.map((item) => lessonStars(school, item.id)))
      : lessonStars(school, id);
  return stars >= MAX_STARS ? 'gold' : stars > 0 ? 'normal' : 'none';
}

/** Kartki zdobyte albo zamienione w złote między dwoma zapisami. */
export function earnedCards(before: SchoolSave, after: SchoolSave): EarnedCard[] {
  return POTATO_CARDS.filter(({ id }) => {
    const kind = cardKind(after, id);
    return kind !== 'none' && kind !== cardKind(before, id);
  }).map(({ id }) => ({ id, gold: cardKind(after, id) === 'gold' }));
}

export function countCards(school: SchoolSave): { n: number; all: number; gold: number } {
  const kinds = POTATO_CARDS.map(({ id }) => cardKind(school, id));
  return {
    n: kinds.filter((kind) => kind !== 'none').length,
    all: kinds.length,
    gold: kinds.filter((kind) => kind === 'gold').length,
  };
}

export function isPotatoJokeTime(rng: Rng): boolean {
  return rng.chance(1 / POTATO_DATA.jokeOneIn);
}

export type PotatoLineGroup = 'won' | 'again' | 'replies';

/**
 * Nagranie (W-205): `potato/<lekcja>-1.mp3` to powitanie, `potato/<lekcja>-card-1.mp3` zdanie
 * z kartki, `potato/won-2.mp3` wspólna kwestia. Polskie mają `-pl` przed numerem.
 */
export function potatoVoiceFile(name: string, lang: 'pl' | 'en', index = 0): string {
  return `potato/${name}${lang === 'pl' ? '-pl' : ''}-${String(index + 1)}.mp3`;
}

/** Zdanie z kartki jest zawsze po angielsku. */
export function cardVoiceFile(id: string): string {
  return potatoVoiceFile(`${id}-card`, 'en');
}
