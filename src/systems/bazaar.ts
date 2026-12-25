/**
 * Zasady dnia targowego (W-100): poranek z karteczkami, prośby klientów, ceny
 * i napiwki. Czysty TypeScript bez Phasera; czas i losowość przychodzą z zewnątrz.
 */

import {
  GOOD_COLORS,
  type BazaarConfig,
  type GoodColor,
  type Regular,
  type StockGood,
} from './bazaarData';
import { pickChapterWord } from './difficulty';
import type { Rng } from './rng';
import type { Word } from './types';
import type { WordProgressMap } from './wordStages';

export interface BazaarContext {
  readonly config: BazaarConfig;
  readonly chapter: number;
  readonly words: readonly Word[];
  readonly progress: WordProgressMap;
  readonly rng: Rng;
  /** Gwiazdki straganu 1–5: im więcej, tym trudniejsze prośby. */
  readonly stars: number;
}

/** Towar w konkretnym kolorze (null = towar bez kolorów). */
export interface ShelfItem {
  readonly good: StockGood;
  readonly color: GoodColor | null;
}

export interface OrderLine extends ShelfItem {
  readonly quantity: number;
}

export interface Order {
  readonly lines: readonly OrderLine[];
  /** Cała prośba po angielsku. */
  readonly text: string;
  /** Powtórzenie po pomyłce, np. „A red cap, please.”. */
  readonly reminder: string;
  /** Czy towar jest na ladzie; gdy nie, dobra odpowiedź to „Sorry, I haven't”. */
  readonly available: boolean;
}

export interface MorningNote {
  readonly regular: Regular;
  readonly text: string;
  /** Numer towaru z `offered`, o który klient poprosi. */
  readonly target: number;
}

export interface Morning {
  readonly offered: readonly ShelfItem[];
  readonly notes: readonly MorningNote[];
}

export interface Customer {
  readonly regular: Regular;
  readonly order: Order;
}

export interface MarketDay {
  readonly shelf: readonly ShelfItem[];
  readonly customers: readonly Customer[];
}

const ONES = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
] as const;
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'] as const;
/** Najwyższa kwota, jaką gracz odczytuje. */
export const MAX_PRICE = 100;

/** Liczba 1–100 słowami, np. 45 → „forty-five”. */
export function numberWords(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > MAX_PRICE) {
    throw new RangeError(`bazaar: liczba ${String(value)} poza zakresem`);
  }
  if (value === MAX_PRICE) return 'a hundred';
  if (value < 20) return ONES[value]!;
  const ones = value % 10;
  return `${TENS[Math.floor(value / 10)]!}${ones === 0 ? '' : `-${ONES[ones]!}`}`;
}

/** Id słówka liczby albo null, gdy liczba składa się z dwóch słów. */
export function numberWordId(value: number): string | null {
  if (value === MAX_PRICE) return 'one-hundred';
  return value < 20 || value % 10 === 0 ? numberWords(value) : null;
}

export function sameItem(a: ShelfItem, b: ShelfItem): boolean {
  return a.good.id === b.good.id && a.color === b.color;
}

/** Nazwa bez przedimka, np. „red cap” albo „blue gloves”. */
export function itemName({ good, color }: ShelfItem, many = false): string {
  const noun = many ? good.plural : good.en;
  return color === null ? noun : `${color} ${noun}`;
}

/** Np. „a red cap”, „three lemons”, „some bread”; w pytaniu „any bread”. */
export function linePhrase(line: OrderLine, question = false): string {
  if (line.quantity > 1) return `${numberWords(line.quantity)} ${itemName(line, true)}`;
  const name = itemName(line);
  if (line.good.kind !== 'one') return `${question ? 'any' : 'some'} ${name}`;
  return `${/^[aeiou]/u.test(name) ? 'an' : 'a'} ${name}`;
}

function capital(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function colorSentence({ good, color }: ShelfItem): string {
  if (color === null) return '';
  return good.kind === 'pair' ? ` They're ${color}.` : ` It's ${color}.`;
}

function phraseOrder(rng: Rng, lines: readonly OrderLine[], available: boolean): Order {
  const phrases = lines.map((line) => linePhrase(line));
  const joined = phrases.join(' and ');
  const single = lines.length === 1 && lines[0]!.quantity === 1;
  const texts = [
    `Hello! Can I have ${joined}, please?`,
    `Good morning! ${capital(joined)}, please.`,
    ...(single
      ? [`Hi! Have you got ${linePhrase(lines[0]!, true)}?`, `Hello! I'm looking for ${joined}.`]
      : []),
  ];
  return { lines, text: rng.pick(texts), reminder: `${capital(joined)}, please.`, available };
}

function riddleOrder(item: ShelfItem): Order {
  const hint = `${item.good.clue}${colorSentence(item)}`;
  return {
    lines: [{ ...item, quantity: 1 }],
    text: `What's the word? ${hint}`,
    reminder: hint,
    available: true,
  };
}

// --- Poranek ---

function groupCount(items: readonly ShelfItem[], group: string): number {
  return items.filter(({ good }) => good.group === group).length;
}

function drawOffer({ config, chapter, words, progress, rng }: BazaarContext): ShelfItem[] {
  const byWord = new Map(
    config.goods.filter((good) => good.unit <= chapter).map((good) => [good.word, good]),
  );
  const stockWords = words.filter((word) => byWord.has(word.id));
  const offered: ShelfItem[] = [];
  const used: string[] = [];
  while (offered.length < config.offer) {
    const { id } = pickChapterWord(rng, stockWords, chapter, progress, used);
    used.push(id);
    const good = byWord.get(id)!;
    offered.push({ good, color: good.colors ? rng.pick(GOOD_COLORS) : null });
  }
  return offered;
}

/** Karteczki: każda pasuje do dokładnie jednego towaru z porannej oferty. */
function writeNotes({ config, rng }: BazaarContext, offered: readonly ShelfItem[]): MorningNote[] {
  const notes: MorningNote[] = [];
  const taken = new Set<number>();
  const clear = offered.map((item, index) => ({ item, index })).filter(
    ({ item }) => groupCount(offered, item.good.group) === 1,
  );
  for (const regular of rng.shuffle(config.regulars)) {
    if (notes.length >= config.notes) break;
    const { color, topic } = regular.likes;
    const colored = offered.findIndex((item) => color !== undefined && item.color === color);
    const onlyOne =
      offered.filter(
        (item) => color !== undefined && (item.color === color || item.good.looks?.includes(color)),
      ).length === 1;
    if (colored >= 0 && onlyOne && !taken.has(colored)) {
      taken.add(colored);
      notes.push({ regular, text: `I love ${color!}. Have you got something ${color!}?`, target: colored });
      continue;
    }
    const free = clear.filter(({ index }) => !taken.has(index));
    const liked = free.filter(({ item }) => item.good.topic === topic);
    const pool = liked.length > 0 ? liked : free;
    if (pool.length === 0) continue;
    const { item, index } = rng.pick(pool);
    taken.add(index);
    notes.push({ regular, text: item.good.note, target: index });
  }
  return notes;
}

const OFFER_TRIES = 30;

export function createMorning(context: BazaarContext): Morning {
  let best: Morning | null = null;
  for (let attempt = 0; attempt < OFFER_TRIES; attempt += 1) {
    const offered = drawOffer(context);
    const notes = writeNotes(context, offered);
    if (best === null || notes.length > best.notes.length) best = { offered, notes };
    if (notes.length >= context.config.notes) break;
  }
  return best!;
}

// --- Wybór dla klientów (W-159) ---

/** Numer towaru z oferty dla każdej karteczki; null = jeszcze nic. */
export type MorningPicks = ReadonlyArray<number | null>;

export function isPicked(picks: MorningPicks): boolean {
  return picks.every((pick) => pick !== null);
}

/** Pierwsza pusta karteczka, a gdy wszystkie są pełne, ta sama co dotąd. */
export function nextNote(picks: MorningPicks, current: number): number {
  const empty = picks.indexOf(null);
  return empty < 0 ? current : empty;
}

/** Dotknięty towar trafia do wskazanej karteczki; już wybrany wraca na półkę. */
export function pickGood(picks: MorningPicks, note: number, offer: number): MorningPicks {
  if (picks.includes(offer)) return picks.map((pick) => (pick === offer ? null : pick));
  return picks.map((pick, index) => (index === note ? offer : pick));
}

/**
 * Numery wszystkich towarów na stragan: wybór gracza i reszta dobrana przez grę.
 * Gra nie dokłada towaru z karteczki, którego gracz nie wybrał, bo zdradziłaby pomyłkę.
 */
export function packStall({ config, rng }: BazaarContext, morning: Morning, picks: MorningPicks): number[] {
  const chosen = picks.filter((pick) => pick !== null);
  const wanted = new Set(morning.notes.map(({ target }) => target));
  const free = [...morning.offered.keys()].filter(
    (index) => !chosen.includes(index) && !wanted.has(index),
  );
  return [...chosen, ...rng.shuffle(free).slice(0, config.pack - chosen.length)];
}

// --- Dzień ---

/** Od 2 gwiazdek część towarów leży na ladzie w dwóch kolorach. */
function buildShelf({ config, rng, stars }: BazaarContext, packed: readonly ShelfItem[]): ShelfItem[] {
  const twins = new Set(
    stars < 2
      ? []
      : rng
          .shuffle(packed.filter((item) => item.color !== null))
          .slice(0, config.twins)
          .map((item) => item.good.id),
  );
  return packed.flatMap((item) =>
    twins.has(item.good.id)
      ? [item, { ...item, color: rng.pick(GOOD_COLORS.filter((color) => color !== item.color)) }]
      : [item],
  );
}

/** Przy jednej gwiazdce klienci nie mówią o kolorach. */
function spokenItem(item: ShelfItem, stars: number): ShelfItem {
  return stars < 2 ? { ...item, color: null } : item;
}

type OrderKind = 'plain' | 'many' | 'two' | 'riddle';

function pickKind(rng: Rng, stars: number): OrderKind {
  const roll = rng.next();
  if (stars >= 5) return roll < 0.4 ? 'riddle' : roll < 0.7 ? 'two' : roll < 0.9 ? 'many' : 'plain';
  if (stars === 4) return roll < 0.5 ? 'two' : roll < 0.8 ? 'many' : 'plain';
  if (stars === 3) return roll < 0.6 ? 'many' : 'plain';
  return 'plain';
}

function quantityFor(context: BazaarContext, item: ShelfItem): number {
  const { config, rng } = context;
  const most = Math.min(config.maxQuantity, Math.floor(MAX_PRICE / 2 / item.good.price));
  return item.good.kind === 'one' && most >= 2 ? rng.int(2, most) : 1;
}

function shelfOrder(context: BazaarContext, shelf: readonly ShelfItem[], item: ShelfItem): Order {
  const { rng, stars } = context;
  const kind = pickKind(rng, stars);
  const spoken = spokenItem(item, stars);
  if (kind === 'riddle' && isClearRiddle(shelf, item)) return riddleOrder(spoken);
  const first: OrderLine = {
    ...spoken,
    quantity: kind === 'many' ? quantityFor(context, item) : 1,
  };
  if (kind === 'two') {
    const others = shelf.filter(
      ({ good }) => good.id !== item.good.id && good.price + item.good.price <= MAX_PRICE,
    );
    if (others.length > 0) {
      const second = spokenItem(rng.pick(others), stars);
      return phraseOrder(rng, [first, { ...second, quantity: 1 }], true);
    }
  }
  return phraseOrder(rng, [first], true);
}

/** Zagadka jest uczciwa, gdy na ladzie nie leży nic podobnego. */
function isClearRiddle(shelf: readonly ShelfItem[], item: ShelfItem): boolean {
  return shelf.every(({ good }) => good.id === item.good.id || good.group !== item.good.group);
}

function missingOrder(context: BazaarContext, item: ShelfItem): Order {
  return phraseOrder(context.rng, [{ ...spokenItem(item, context.stars), quantity: 1 }], false);
}

/** Coś, czego nie ma: niespakowany towar albo zły kolor czegoś, co leży na ladzie. */
function pickMissing(
  { rng, stars }: BazaarContext,
  shelf: readonly ShelfItem[],
  unpacked: readonly ShelfItem[],
): ShelfItem {
  const colored = shelf.filter((item) => item.color !== null);
  if (stars >= 2 && colored.length > 0 && rng.chance(0.5)) {
    const { good } = rng.pick(colored);
    const free = GOOD_COLORS.filter(
      (color) => !shelf.some((item) => item.good.id === good.id && item.color === color),
    );
    return { good, color: rng.pick(free) };
  }
  return rng.pick(unpacked);
}

function likesItem({ likes }: Regular, item: ShelfItem): boolean {
  return likes.color === undefined ? item.good.topic === likes.topic : item.color === likes.color;
}

/** Układa dzień z towarów spakowanych rano (`packed` to numery z `packStall`). */
export function createDay(
  context: BazaarContext,
  morning: Morning,
  packed: readonly number[],
): MarketDay {
  const { config, rng } = context;
  const chosen = new Set(packed);
  const shelf = buildShelf(context, morning.offered.filter((_, index) => chosen.has(index)));
  const unpacked = morning.offered.filter((_, index) => !chosen.has(index));
  const asked: string[] = [];

  const noted = morning.notes.map(({ regular, target }): Customer => {
    const item = morning.offered[target]!;
    asked.push(item.good.id);
    return {
      regular,
      order: chosen.has(target) ? shelfOrder(context, shelf, item) : missingOrder(context, item),
    };
  });

  const invited = new Set(noted.map(({ regular }) => regular.id));
  const others = rng
    .shuffle(config.regulars.filter(({ id }) => !invited.has(id)))
    .slice(0, config.customers - noted.length)
    .map((regular, index): Customer => {
      if (index < config.missing && unpacked.length > 0) {
        return { regular, order: missingOrder(context, pickMissing(context, shelf, unpacked)) };
      }
      const fresh = shelf.filter(({ good }) => !asked.includes(good.id));
      const pool = fresh.length > 0 ? fresh : shelf;
      const liked = pool.filter((item) => likesItem(regular, item));
      const item = rng.pick(liked.length > 0 ? liked : pool);
      asked.push(item.good.id);
      return { regular, order: shelfOrder(context, shelf, item) };
    });
  return { shelf, customers: rng.shuffle([...noted, ...others]) };
}

/** Dodatkowa prośba po „Anything else?”: jedna rzecz, której klient jeszcze nie wziął. */
export function createExtraOrder(
  { rng, stars }: BazaarContext,
  shelf: readonly ShelfItem[],
  order: Order,
): Order {
  const taken = new Set(order.lines.map(({ good }) => good.id));
  const item = rng.pick(shelf.filter(({ good }) => !taken.has(good.id)));
  const line: OrderLine = { ...spokenItem(item, stars), quantity: 1 };
  const phrase = linePhrase(line);
  return {
    lines: [line],
    text: `Yes! Can I have ${phrase}, please?`,
    reminder: `${capital(phrase)}, please.`,
    available: true,
  };
}

// --- Obsługa jednego klienta ---

export interface Service {
  readonly order: Order;
  /** Od 3 gwiazdek gracz sam mówi „Here you are.”, bo liczy się liczba sztuk. */
  readonly confirm: boolean;
  /** Ile sztuk każdej pozycji leży na ladzie. */
  readonly given: readonly number[];
  readonly mistakes: number;
  /** Id słówek, które sprawiły kłopot. */
  readonly trouble: readonly string[];
  /** Co klient mówi po pomyłce. */
  readonly complaint: string | null;
  /** Towar podany przez pomyłkę, przygaszony do końca prośby. */
  readonly refused: readonly ShelfItem[];
  readonly done: boolean;
}

export function startService(order: Order, confirm: boolean): Service {
  return {
    order,
    confirm,
    given: order.lines.map(() => 0),
    mistakes: 0,
    trouble: [],
    complaint: null,
    refused: [],
    done: false,
  };
}

function fits(line: OrderLine, item: ShelfItem): boolean {
  return line.good.id === item.good.id && (line.color === null || line.color === item.color);
}

function mistake(service: Service, complaint: string, trouble: readonly string[]): Service {
  return {
    ...service,
    mistakes: service.mistakes + 1,
    complaint,
    trouble: [...new Set([...service.trouble, ...trouble])],
  };
}

/** Słówka pozycji, których jeszcze nie ma na ladzie. */
function pendingWords({ order, given }: Service): string[] {
  return order.lines.filter((_, index) => given[index] === 0).map(({ good }) => good.word);
}

/** Najwyżej tyle sztuk jednej rzeczy da się położyć. */
export const MAX_GIVEN = 6;

export function giveItem(service: Service, item: ShelfItem): Service {
  if (service.done) return service;
  const { order, given } = service;
  const index = order.available ? order.lines.findIndex((line) => fits(line, item)) : -1;
  if (index < 0) {
    const wrongColor = order.lines.find(({ good }) => good.id === item.good.id)?.color ?? null;
    const failed = mistake(
      service,
      `No, not the ${itemName(item)}. ${order.reminder}`,
      wrongColor === null ? pendingWords(service) : [wrongColor],
    );
    return { ...failed, refused: [...failed.refused, item] };
  }
  if (given[index]! >= MAX_GIVEN) return service;
  const next = given.map((count, at) => (at === index ? count + 1 : count));
  return { ...service, given: next, complaint: null, done: !service.confirm };
}

/** Zdejmuje jedną sztukę z lady. */
export function takeBack(service: Service, index: number): Service {
  if (service.done || (service.given[index] ?? 0) === 0) return service;
  return {
    ...service,
    given: service.given.map((count, at) => (at === index ? count - 1 : count)),
  };
}

/** „Here you are.”: klient sprawdza, czy dostał wszystko i w dobrej liczbie. */
export function handOver(service: Service): Service {
  const { order, given } = service;
  if (service.done || given.every((count) => count === 0)) return service;
  const missing = order.lines.findIndex((_, index) => given[index] === 0);
  if (missing >= 0) {
    const line = order.lines[missing]!;
    return mistake(service, `And ${linePhrase(line)}, please.`, [line.good.word]);
  }
  const wrong = order.lines.findIndex((line, index) => given[index] !== line.quantity);
  if (wrong < 0) return { ...service, complaint: null, done: true };
  const line = order.lines[wrong]!;
  const failed = mistake(
    service,
    `Not ${numberWords(given[wrong]!)}. ${capital(linePhrase(line))}, please.`,
    [numberWords(line.quantity)],
  );
  return { ...failed, given: given.map((count, index) => (index === wrong ? 0 : count)) };
}

/** „Sorry, I haven't.”: dobra odpowiedź tylko wtedy, gdy towaru naprawdę nie ma. */
export function sayHaveNot(service: Service): Service {
  if (service.done) return service;
  if (!service.order.available) return { ...service, complaint: null, done: true };
  return mistake(service, `Look again! ${service.order.reminder}`, pendingWords(service));
}

/** Czy tę rzecz trzeba podświetlić po kilku pomyłkach. */
export function isHinted(service: Service, item: ShelfItem, config: BazaarConfig): boolean {
  if (!service.order.available || service.mistakes < config.mistakesToHint) return false;
  return service.order.lines.some(
    (line, index) => service.given[index]! < line.quantity && fits(line, item),
  );
}

export interface PracticedWords {
  readonly right: readonly string[];
  readonly wrong: readonly string[];
}

/** Które słówka prośba przećwiczyła dobrze, a które wymagają powtórki. */
export function practicedWords({ order, trouble, mistakes }: Service): PracticedWords {
  const asked = order.lines.flatMap(({ good, color, quantity }) => [
    good.word,
    ...(color === null ? [] : [color]),
    ...(quantity > 1 ? [numberWords(quantity)] : []),
  ]);
  const wrong = [...new Set(asked)].filter((id) => trouble.includes(id));
  return { right: mistakes === 0 ? [...new Set(asked)] : [], wrong };
}

// --- Cena ---

export interface PriceRound {
  readonly total: number;
  /** „How much is it?” albo „How much are they?”. */
  readonly question: string;
  readonly options: readonly string[];
  readonly correct: number;
}

/** Kwota, którą łatwo pomylić: thirteen i thirty, twenty-five i fifty-two. */
function confusableNumbers(total: number): number[] {
  const tens = Math.floor(total / 10);
  const ones = total % 10;
  return [
    ...(total > 12 && total < 20 ? [ones * 10, ones] : []),
    ...(total >= 30 && total < 100 && ones === 0 ? [tens + 10, tens] : []),
    ...(total > 20 && ones > 0 ? [ones * 10 + tens, tens * 10] : []),
    ...(total < 10 ? [total + 10] : []),
  ].filter((value) => value >= 1 && value <= MAX_PRICE && value !== total);
}

export function createPrice(rng: Rng, order: Order): PriceRound {
  const total = order.lines.reduce((sum, { good, quantity }) => sum + good.price * quantity, 0);
  const many =
    order.lines.length > 1 || order.lines[0]!.quantity > 1 || order.lines[0]!.good.kind === 'pair';
  const wrong = [...new Set(confusableNumbers(total))].slice(0, 2);
  while (wrong.length < 2) {
    const near = total + rng.pick([-3, -2, -1, 1, 2, 3, 10]);
    if (near >= 1 && near <= MAX_PRICE && near !== total && !wrong.includes(near)) wrong.push(near);
  }
  const answer = (value: number): string =>
    `${many ? "They're" : "It's"} ${numberWords(value)} ${value === 1 ? 'pound' : 'pounds'}.`;
  const values = rng.shuffle([total, ...wrong]);
  return {
    total,
    question: many ? 'Great! How much are they?' : 'Great! How much is it?',
    options: values.map(answer),
    correct: values.indexOf(total),
  };
}

// --- Zapłata ---

export interface Payment {
  readonly pay: number;
  readonly tip: number;
}

/** `patience` od 0 do 1; bez sprzedaży zostaje sam napiwek za uprzejmość. */
export function payment(
  config: BazaarConfig,
  stars: number,
  patience: number,
  tipPercent: number,
  sold: boolean,
): Payment {
  const left = Math.min(1, Math.max(0, patience));
  return {
    pay: sold ? config.basePay + config.starPay * (stars - 1) : 0,
    tip: Math.round(Math.round(config.maxTip * left) * (1 + tipPercent / 100)),
  };
}

export function patienceSeconds(config: BazaarConfig, awningPercent: number): number {
  return config.patienceSeconds * (1 + awningPercent / 100);
}

/** Wynik dnia: kto obsłużony bez pomyłki, seria, monety i najlepszy napiwek. */
export interface DayTally {
  readonly results: readonly boolean[];
  readonly streak: number;
  readonly bestStreak: number;
  readonly coins: number;
  readonly bestTip: number;
}

export function createTally(): DayTally {
  return { results: [], streak: 0, bestStreak: 0, coins: 0, bestTip: 0 };
}

export function addService(tally: DayTally, clean: boolean, { pay, tip }: Payment): DayTally {
  const streak = clean ? tally.streak + 1 : 0;
  return {
    results: [...tally.results, clean],
    streak,
    bestStreak: Math.max(tally.bestStreak, streak),
    coins: tally.coins + pay + tip,
    bestTip: Math.max(tally.bestTip, tip),
  };
}
