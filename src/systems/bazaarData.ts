/** Dane bazaru (W-100): typy i sprawdzanie przy starcie. Czysty TypeScript bez Phasera. */

import type { Word } from './types';

export const GOOD_COLORS = ['red', 'blue', 'green', 'yellow', 'purple', 'pink'] as const;
export type GoodColor = (typeof GOOD_COLORS)[number];

export const GOOD_TOPICS = ['animals', 'things', 'school things', 'clothes', 'food'] as const;
export type GoodTopic = (typeof GOOD_TOPICS)[number];

export const BAZAAR_UPGRADE_IDS = ['awning', 'tea', 'sign'] as const;
export type BazaarUpgradeId = (typeof BAZAAR_UPGRADE_IDS)[number];

/** `one`: a cap, two caps; `pair`: gloves (zawsze liczba mnoga); `some`: some bread. */
export type GoodKind = 'one' | 'pair' | 'some';

export interface Good {
  readonly id: string;
  /** Id słówka z `words.json`; jego rozdział decyduje, kiedy towar się pojawia. */
  readonly word: string;
  readonly en: string;
  readonly plural: string;
  readonly kind: GoodKind;
  readonly topic: GoodTopic;
  /** Towary z tej samej grupy pasują do podobnych opisów, więc nie wchodzą razem do zagadki. */
  readonly group: string;
  /** Czy towar ma kolory; pozostałe wyglądają zawsze tak samo. */
  readonly colors: boolean;
  /** Barwy towaru bez kolorów: taki towar też pasuje do prośby „something red”. */
  readonly looks?: readonly GoodColor[];
  /** Cena w funtach; monety liczy `basePay`. */
  readonly price: number;
  /** Zagadka po angielsku. */
  readonly clue: string;
  /** Karteczka klienta z poranka. */
  readonly note: string;
}

export const GIFT_KINDS = ['lantern', 'flowers', 'pennant'] as const;
export type GiftKind = (typeof GIFT_KINDS)[number];

export interface Gift {
  readonly kind: GiftKind;
  readonly color: GoodColor;
}

export interface Regular {
  readonly id: string;
  readonly name: string;
  /** Kafelek postaci z arkusza Tiny Dungeon. */
  readonly frame: number;
  /** Inny kolor stroju albo włosów, gdy kafelek ma już kogoś innego. */
  readonly tint?: 'brown' | 'green' | 'blue';
  readonly likes: { readonly color?: GoodColor; readonly topic?: GoodTopic };
  readonly gift: Gift;
}

export interface BazaarData {
  readonly version: number;
  /** Klienci na jeden dzień targowy. */
  readonly customers: number;
  /** Ile towarów jest do wyboru rano i ile mieści stragan (wybrane przez gracza i dobrane przez grę). */
  readonly offer: number;
  readonly pack: number;
  /** Ile spakowanych towarów ma na ladzie drugi kolor. */
  readonly twins: number;
  readonly notes: number;
  /** Ilu klientów bez karteczki prosi o coś, czego nie ma. */
  readonly missing: number;
  readonly patienceSeconds: number;
  readonly mistakePatience: number;
  /** Po tylu pomyłkach dobry towar świeci. */
  readonly mistakesToHint: number;
  readonly basePay: number;
  readonly starPay: number;
  readonly maxTip: number;
  readonly extraTipFactor: number;
  readonly maxQuantity: number;
  /** Ilu klientów trzeba obsłużyć bez pomyłki, żeby zdobyć następną gwiazdkę. */
  readonly starGoal: number;
  readonly maxStars: number;
  /** Ile dobrych obsług daje 1., 2. i 3. serce. */
  readonly heartVisits: readonly number[];
  readonly medals: {
    readonly bronze: number;
    readonly silver: number;
    readonly gold: number;
    readonly goldWords: number;
  };
  readonly fishBonusPercent: number;
  readonly exchange: { readonly coins: number; readonly ore: number };
  readonly upgrades: {
    readonly masteredWordsForTop: number;
    readonly awning: { readonly prices: readonly number[]; readonly patiencePercent: readonly number[] };
    readonly tea: { readonly prices: readonly number[]; readonly uses: readonly number[] };
    readonly sign: { readonly prices: readonly number[]; readonly tipPercent: readonly number[] };
  };
  readonly goods: readonly Good[];
  readonly regulars: readonly Regular[];
}

/** Towar razem z rozdziałem jego słówka. */
export interface StockGood extends Good {
  readonly unit: number;
}

export interface BazaarConfig extends BazaarData {
  readonly goods: readonly StockGood[];
}

export function parseBazaar(data: BazaarData, words: readonly Word[]): BazaarConfig {
  const units = new Map(words.map((word) => [word.id, word.unit]));
  const ids = new Set<string>();
  const goods = data.goods.map((good): StockGood => {
    const label = `bazaar: towar ${String(good.id)}`;
    if (typeof good.id !== 'string' || ids.has(good.id)) throw new RangeError(`${label}: złe id`);
    ids.add(good.id);
    const unit = units.get(good.word);
    if (unit === undefined) throw new RangeError(`${label}: nieznane słówko`);
    if (!Number.isInteger(good.price) || good.price < 1 || good.price > 100) {
      throw new RangeError(`${label}: zła cena`);
    }
    if (!GOOD_TOPICS.includes(good.topic)) throw new RangeError(`${label}: zły temat`);
    if (good.clue.trim() === '' || good.note.trim() === '') throw new RangeError(`${label}: brak opisu`);
    return { ...good, unit };
  });
  if (goods.filter((good) => good.unit === 0).length < data.offer) {
    throw new RangeError('bazaar: za mało towarów w pierwszym rozdziale');
  }
  const people = new Set<string>();
  for (const { id, likes } of data.regulars) {
    if (people.has(id)) throw new RangeError(`bazaar: klient ${id}: złe id`);
    people.add(id);
    if ((likes.color === undefined) === (likes.topic === undefined)) {
      throw new RangeError(`bazaar: klient ${id} ma lubić jedną rzecz`);
    }
  }
  if (people.size < data.customers) throw new RangeError('bazaar: za mało klientów');
  const { awning, tea, sign } = data.upgrades;
  if (
    awning.patiencePercent.length !== awning.prices.length + 1 ||
    tea.uses.length !== tea.prices.length + 1 ||
    sign.tipPercent.length !== sign.prices.length + 1
  ) {
    throw new RangeError('bazaar: ulepszenie ma złą liczbę wartości');
  }
  return { ...data, goods };
}
