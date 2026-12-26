import type {
  DayTally,
  MarketDay,
  Morning,
  MorningPicks,
  Payment,
  PriceRound,
  Service,
  ShelfItem,
} from '../systems/bazaar';
import { isHinted, isPicked, sameItem } from '../systems/bazaar';
import type { Regular } from '../systems/bazaarData';
import {
  BUBBLE,
  HAVE_NOT_BUTTON,
  HERE_YOU_ARE_BUTTON,
  PATIENCE_BAR,
  TEA_BUTTON,
  givenPlaces,
  offerPlaces,
  pricePlaces,
  shelfPlaces,
} from '../systems/bazaarLayout';
import {
  heartsOf,
  regularsProgress,
  visitsToNextHeart,
  type BazaarSave,
} from '../systems/bazaarSave';
import { BAZAAR_DATA } from '../systems/gameData';
import type { GameFrame } from '../systems/gameFrame';
import { text } from '../systems/texts';
import { drawGift, drawGood, drawPerson, drawTeaCup } from './bazaarTextures';
import { paintArrowIcon, paintMutedIcon, paintSpeakerIcon } from './icons';
import type { Sketch } from './sketch';

const PANEL = 0x14121f;
const TILE = 0x2b2338;
const EDGE = 0x3f2631;
const CREAM = 0xfff6e4;
const ACCENT = 0xffd166;
const GOLD = '#ffd166';
const GOOD = '#8ef0b0';
const NOTE = '#c9c1f0';
const INK = '#2a1a24';
const HEART = 0xf0506a;
const EMPTY = 0x4a4270;

const STAR_ROWS = ['....X....', '...XXX...', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '.XXX.XXX.', '.X.....X.'] as const;
const HEART_ROWS = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'] as const;

function drawIcon(
  sketch: Sketch,
  rows: readonly string[],
  x: number,
  y: number,
  size: number,
  color: number,
): void {
  const pixel = size / rows[0]!.length;
  const g = sketch.paint().fillStyle(color, 1);
  rows.forEach((row, line) => {
    [...row].forEach((cell, column) => {
      if (cell === 'X') g.fillRect(x + column * pixel, y + line * pixel, pixel + 0.3, pixel + 0.3);
    });
  });
}

export function drawHearts(
  sketch: Sketch,
  x: number,
  y: number,
  count: number,
  all: number,
  size: number,
): void {
  for (let index = 0; index < all; index += 1) {
    drawIcon(sketch, HEART_ROWS, x + index * (size + 4), y, size, index < count ? HEART : EMPTY);
  }
}

function drawStars(sketch: Sketch, x: number, y: number, count: number, size: number): void {
  for (let index = 0; index < BAZAAR_DATA.maxStars; index += 1) {
    drawIcon(sketch, STAR_ROWS, x + index * (size + 4), y, size, index < count ? ACCENT : EMPTY);
  }
}

function drawCoins(sketch: Sketch, x: number, y: number, coins: number, size = 28): void {
  sketch.box(x, y, 26, 26, { fill: ACCENT, stroke: 0xc8962e, strokeWidth: 4, radius: 13 });
  sketch.text(x + 34, y - 6, 100, 38, String(coins), { size, color: GOLD });
}

function drawBubble(sketch: Sketch, frame: GameFrame, label: string, onListen: () => void): void {
  const { x, y, width, height } = BUBBLE;
  const left = frame.x + x;
  const top = frame.y + y;
  sketch.paint().fillStyle(EDGE, 1).fillTriangle(left + 2, top + 66, left + 2, top + 92, left - 18, top + 98);
  sketch.box(left, top, width, height, { fill: CREAM, stroke: EDGE, strokeWidth: 4, radius: 10 });
  // Długa zagadka mieści się w trzech mniejszych liniach.
  const size = label.length <= 64 ? 32 : 26;
  sketch
    .text(left + 14, top, width - 84, height, label, { size, color: INK, align: 'center', wrap: true })
    .setLineSpacing(-4);
  sketch.button(left + width - 68, top + 22, 56, 56, '', onListen, { icon: paintSpeakerIcon });
}

export interface TopBar {
  readonly number: number;
  readonly tally: DayTally;
  readonly stars: number;
  readonly coins: number;
  readonly muted: boolean;
}

export interface TopBarHandlers {
  onExit: () => void;
  onMute: () => void;
  onHelp: () => void;
}

/** Pasek dnia: który klient, wyniki, gwiazdki i monety. */
export function drawTopBar(
  sketch: Sketch,
  frame: GameFrame,
  { number, tally, stars, coins, muted }: TopBar,
  handlers: TopBarHandlers,
): void {
  const { left, right, top } = frame;
  sketch.button(left + 12, top + 10, 56, 56, '', handlers.onExit, { icon: paintArrowIcon(-1) });
  sketch.box(left + 80, top + 10, 296, 56, { fill: PANEL, alpha: 0.88, radius: 10 });
  const all = BAZAAR_DATA.customers;
  sketch.text(left + 92, top + 10, 160, 30, text('bazaar.customer', { n: number, all }), { size: 24 });
  drawStars(sketch, left + 260, top + 17, stars, 18);
  for (let index = 0; index < all; index += 1) {
    const result = tally.results[index];
    sketch.box(left + 92 + index * 34, top + 42, 28, 14, {
      fill: result === undefined ? 0x3a3358 : result ? 0x8ef0b0 : 0x6a7488,
      ...(index === number - 1 ? { stroke: ACCENT } : {}),
    });
  }
  sketch.box(right - 256, top + 10, 124, 56, { fill: PANEL, alpha: 0.88, radius: 10 });
  drawCoins(sketch, right - 246, top + 25, coins);
  sketch.button(right - 128, top + 10, 56, 56, '', handlers.onMute, {
    icon: muted ? paintMutedIcon : paintSpeakerIcon,
  });
  sketch.button(right - 68, top + 10, 56, 56, '?', handlers.onHelp, { size: 28 });
}

export interface ServeState {
  readonly customer: Regular;
  readonly speech: string;
  readonly shelf: MarketDay['shelf'];
  readonly service: Service;
  /** Przy dodatkowej prośbie nie ma paska ani herbaty: liczy się tylko trafienie. */
  readonly extra: boolean;
  readonly teaLeft: number;
  readonly teaAll: number;
}

export interface ServeHandlers {
  onListen: () => void;
  onGive: (item: ShelfItem) => void;
  onTakeBack: (index: number) => void;
  onHandOver: () => void;
  onHaveNot: () => void;
  onTea: () => void;
}

function drawName(sketch: Sketch, frame: GameFrame, { name }: { readonly name: string }): void {
  sketch.box(frame.x + 206, frame.y + 190, 128, 26, { fill: PANEL, alpha: 0.88, radius: 6 });
  sketch.text(frame.x + 210, frame.y + 190, 120, 24, name, { size: 22, align: 'center' });
}

/** Pasek cierpliwości; zwraca funkcję, która go odświeża w każdej klatce. */
function drawPatience(sketch: Sketch, frame: GameFrame): (patience: number) => void {
  const { x, y, width, height } = PATIENCE_BAR;
  const left = frame.x + x;
  const top = frame.y + y;
  sketch.box(left, top, width, height, { fill: PANEL, stroke: EDGE });
  sketch.box(left + width + 8, top - 2, 130, 26, { fill: PANEL, alpha: 0.88, radius: 6 });
  sketch.text(left + width + 12, top - 2, 122, 24, text('bazaar.patience'), { size: 22, align: 'center' });
  const bar = sketch.add(sketch.scene.add.graphics());
  return (patience) => {
    const color = patience > 0.5 ? 0x5ecb6b : patience > 0.2 ? 0xffb03d : 0xe2443c;
    bar.clear().fillStyle(color, 1).fillRect(left + 3, top + 3, (width - 6) * patience, height - 6);
  };
}

function drawGiven(
  sketch: Sketch,
  frame: GameFrame,
  service: Service,
  shelf: readonly ShelfItem[],
  onTakeBack: ((index: number) => void) | null,
): void {
  const { lines } = service.order;
  givenPlaces(lines.length).forEach((place, index) => {
    const count = service.given[index]!;
    if (count === 0) return;
    const line = lines[index]!;
    // Prośba bez koloru: na ladzie leży ten towar, który jest na straganie.
    const item = shelf.find((entry) => entry.good.id === line.good.id && (line.color ?? entry.color) === entry.color);
    drawGood(sketch, item ?? line, frame.x + place.x + 33, frame.y + place.y + 36, 4);
    if (service.confirm) {
      sketch.box(frame.x + place.x + 70, frame.y + place.y + 18, 54, 36, { fill: PANEL, alpha: 0.9, radius: 8 });
      sketch.text(frame.x + place.x + 72, frame.y + place.y + 18, 50, 34, `×${String(count)}`, {
        size: 28,
        color: GOLD,
        align: 'center',
      });
    }
    if (onTakeBack === null) return;
    sketch.tap(frame.x + place.x, frame.y + place.y, place.width, place.height, () => onTakeBack(index));
  });
}

/** Stragan: prośba klienta, towary na ladzie i odpowiedzi. */
export function drawServe(
  sketch: Sketch,
  frame: GameFrame,
  state: ServeState,
  handlers: ServeHandlers,
): (patience: number) => void {
  const { service, shelf, extra } = state;
  const { x, y } = frame;
  drawName(sketch, frame, state.customer);
  drawBubble(sketch, frame, state.speech, handlers.onListen);
  const animate = extra ? () => undefined : drawPatience(sketch, frame);
  drawGiven(sketch, frame, service, shelf, handlers.onTakeBack);

  const places = shelfPlaces(shelf.length);
  shelf.forEach((item, index) => {
    const place = places[index]!;
    const left = x + place.x;
    const top = y + place.y;
    const refused = service.refused.some((entry) => sameItem(entry, item));
    const hinted = isHinted(service, item, BAZAAR_DATA);
    sketch.box(left, top, place.width, place.height, {
      fill: hinted ? 0x4a3a2c : TILE,
      stroke: hinted ? ACCENT : EDGE,
      strokeWidth: 4,
      radius: 8,
    });
    drawGood(sketch, item, left + place.width / 2, top + 44, 4).setAlpha(refused ? 0.3 : 1);
    sketch.box(left + 10, top + 84, place.width - 20, 28, { fill: CREAM, radius: 4 });
    sketch.text(left + 10, top + 84, place.width - 20, 26, `£${String(item.good.price)}`, {
      size: 26,
      color: '#3f2631',
      align: 'center',
    });
    if (!refused) sketch.tap(left, top, place.width, place.height, () => handlers.onGive(item));
  });

  const sorry = HAVE_NOT_BUTTON;
  const hintSorry = !service.order.available && service.mistakes >= BAZAAR_DATA.mistakesToHint;
  if (hintSorry) {
    sketch.box(x + sorry.x - 5, y + sorry.y - 5, sorry.width + 10, sorry.height + 10, { fill: ACCENT });
  }
  sketch.button(x + sorry.x, y + sorry.y, sorry.width, sorry.height, "Sorry,\nI haven't.", handlers.onHaveNot, {
    size: 24,
  });
  if (!extra) drawTea(sketch, frame, state, handlers.onTea);
  if (service.confirm) {
    const { x: bx, y: by, width, height } = HERE_YOU_ARE_BUTTON;
    if (service.given.some((count) => count > 0)) {
      sketch.gold(x + bx, y + by, width, height, 'Here you are.', handlers.onHandOver);
    }
  }
  return animate;
}

function drawTea(
  sketch: Sketch,
  { x, y }: GameFrame,
  { teaLeft, teaAll }: ServeState,
  onTea: () => void,
): void {
  const { x: left, y: top, width, height } = TEA_BUTTON;
  const button = sketch.button(x + left, y + top, width, height, '', onTea);
  button.setEnabled(teaLeft > 0);
  drawTeaCup(sketch, x + left + 30, y + top + 26, 2.5);
  sketch.text(x + left + 54, y + top + 4, width - 60, height - 10, text('bazaar.tea', { n: teaLeft, all: teaAll }), {
    size: 22,
    align: 'center',
    wrap: true,
    color: teaLeft > 0 ? '#f2eeff' : NOTE,
  });
}

export interface PriceState {
  readonly customer: Regular;
  readonly speech: string;
  readonly price: PriceRound;
  readonly service: Service;
  readonly shelf: readonly ShelfItem[];
  /** Kwoty wybrane przez pomyłkę. */
  readonly wrong: readonly number[];
}

/** „How much is it?”: kwota z metki słowami. */
export function drawPrice(
  sketch: Sketch,
  frame: GameFrame,
  { customer, speech, price, service, shelf, wrong }: PriceState,
  handlers: { onListen: () => void; onPick: (index: number) => void },
): (patience: number) => void {
  const { x, y } = frame;
  drawName(sketch, frame, customer);
  drawBubble(sketch, frame, speech, handlers.onListen);
  const animate = drawPatience(sketch, frame);
  drawGiven(sketch, frame, service, shelf, null);
  sketch.box(x + 736, y + 280, 120, 50, { fill: CREAM, stroke: EDGE, strokeWidth: 4, radius: 6 });
  sketch.text(x + 740, y + 280, 112, 48, `£${String(price.total)}`, { size: 40, color: '#3f2631', align: 'center' });
  drawAnswerBackground(sketch, frame);
  pricePlaces(price.options.length).forEach((place, index) => {
    const used = wrong.includes(index);
    const button = sketch.button(
      x + place.x,
      y + place.y,
      place.width,
      place.height,
      price.options[index]!,
      () => handlers.onPick(index),
      { size: 30 },
    );
    button.setEnabled(!used);
    if (used) button.root.setAlpha(0.4);
  });
  return animate;
}

function drawAnswerBackground(sketch: Sketch, { y, width, height }: GameFrame): void {
  sketch.box(0, y + 384, width, height - y - 384, { fill: PANEL, alpha: 0.82 });
}

export interface PaidState {
  readonly customer: Regular;
  readonly speech: string;
  /** Napis o zapłacie; null = klient niczego nie zostawił. */
  readonly earned: string | null;
  /** Czy gracz może zapytać „Anything else?”. */
  readonly offer: boolean;
}

export function earnedLabel({ pay, tip }: Payment): string | null {
  if (pay > 0) return text('bazaar.earned', { pay, tip });
  return tip > 0 ? text('bazaar.tipOnly', { tip }) : null;
}

/** Zapłata i wybór: jeszcze jedna prośba albo następny klient. */
export function drawPaid(
  sketch: Sketch,
  frame: GameFrame,
  { customer, speech, earned, offer }: PaidState,
  handlers: { onListen: () => void; onExtra: () => void; onBye: () => void },
): void {
  const { x, y } = frame;
  drawName(sketch, frame, customer);
  drawBubble(sketch, frame, speech, handlers.onListen);
  if (earned !== null) {
    sketch.box(x + 400, y + 256, 400, 56, { fill: PANEL, alpha: 0.9, radius: 10 });
    sketch.box(x + 414, y + 271, 26, 26, { fill: ACCENT, stroke: 0xc8962e, strokeWidth: 4, radius: 13 });
    sketch.text(x + 450, y + 256, 340, 54, earned, { size: 30, color: GOLD });
  }
  drawAnswerBackground(sketch, frame);
  if (!offer) return;
  sketch.box(x + 70, y + 398, 390, 84, { fill: ACCENT, radius: 10 });
  sketch.box(x + 70, y + 476, 390, 6, { fill: 0xc8962e, radius: 3 });
  sketch.text(x + 80, y + 402, 370, 40, 'Anything else?', { size: 32, color: '#241a2c', align: 'center' });
  sketch.text(x + 80, y + 440, 370, 30, text('bazaar.extraNote'), { size: 22, color: '#241a2c', align: 'center' });
  sketch.tap(x + 70, y + 398, 390, 84, handlers.onExtra);
  sketch.box(x + 500, y + 398, 390, 84, { fill: 0x2a2545, stroke: 0x8b7fd0 });
  sketch.text(x + 510, y + 402, 370, 40, 'Goodbye!', { size: 32, align: 'center' });
  sketch.text(x + 510, y + 440, 370, 30, text('bazaar.byeNote'), { size: 22, color: NOTE, align: 'center' });
  sketch.tap(x + 500, y + 398, 390, 84, handlers.onBye);
  sketch.text(x + 70, y + 486, 820, 28, text('bazaar.extraRisk'), { size: 22, color: NOTE, align: 'center' });
}

/** Czekuś w kolejce (W-177): gracz pyta, a on tylko czeka. */
export function drawGuest(
  sketch: Sketch,
  frame: GameFrame,
  { name, speech }: { readonly name: string; readonly speech: string | null },
  handlers: { onListen: () => void; onAsk: () => void; onBye: () => void },
): void {
  const { x, y } = frame;
  drawName(sketch, frame, { name });
  if (speech !== null) drawBubble(sketch, frame, speech, handlers.onListen);
  drawAnswerBackground(sketch, frame);
  const asked = speech !== null;
  const [label, about, onTap] = asked
    ? (['Goodbye!', 'bazaar.guestBye', handlers.onBye] as const)
    : (['Can I help you?', 'bazaar.guestAsk', handlers.onAsk] as const);
  sketch.box(x + 285, y + 398, 390, 84, { fill: ACCENT, radius: 10 });
  sketch.box(x + 285, y + 476, 390, 6, { fill: 0xc8962e, radius: 3 });
  sketch.text(x + 295, y + 402, 370, 40, label, { size: 32, color: '#241a2c', align: 'center' });
  sketch.text(x + 295, y + 440, 370, 30, text(about), { size: 22, color: '#241a2c', align: 'center' });
  sketch.tap(x + 285, y + 398, 390, 84, onTap);
}

// --- Poranek ---

export interface MorningState {
  readonly morning: Morning;
  readonly picks: MorningPicks;
  /** Karteczka, dla której gracz teraz wybiera. */
  readonly note: number;
  readonly bazaar: BazaarSave;
  readonly coins: number;
}

export interface MorningHandlers {
  onExit: () => void;
  onHelp: () => void;
  onRegulars: () => void;
  onShop: () => void;
  onPick: (index: number) => void;
  onNote: (index: number) => void;
  onOpen: () => void;
}

function drawTitle(sketch: Sketch, frame: GameFrame, title: string, onBack: () => void): void {
  const { left, top } = frame;
  sketch.box(0, 0, frame.width, frame.height, { fill: 0x0d0a18, alpha: 0.74 });
  sketch.button(left + 12, top + 10, 56, 56, '', onBack, { icon: paintArrowIcon(-1) });
  sketch.text(left + 84, top + 10, 330, 56, title, { size: 24, color: GOLD, title: true });
}

/** Poranek (W-145, W-159): trzy karteczki i po jednym towarze dla każdej. */
export function drawMorning(
  sketch: Sketch,
  frame: GameFrame,
  { morning, picks, note: active, bazaar, coins }: MorningState,
  handlers: MorningHandlers,
): void {
  const { x, y, left, right, top } = frame;
  drawTitle(sketch, frame, text('bazaar.title'), handlers.onExit);
  drawStars(sketch, left + 216, top + 28, bazaar.stars, 20);
  drawCoins(sketch, right - 550, top + 25, coins);
  sketch.button(right - 440, top + 10, 190, 56, text('bazaar.regulars'), handlers.onRegulars, { size: 26 });
  sketch.button(right - 240, top + 10, 162, 56, text('bazaar.upgrade'), handlers.onShop, { size: 26 });
  sketch.button(right - 68, top + 10, 56, 56, '?', handlers.onHelp, { size: 30 });

  sketch.box(x + 20, y + 78, 356, 436, { fill: 0x8a5236, stroke: EDGE, strokeWidth: 6, radius: 6 });
  sketch.text(x + 30, y + 84, 336, 36, text('bazaar.notes'), { size: 28, color: '#fff6e4', align: 'center' });
  morning.notes.forEach(({ regular, text: note }, index) => {
    const at = y + 124 + index * 128;
    const pick = picks[index] ?? null;
    const current = index === active;
    sketch.box(x + 34, at, 328, 120, {
      fill: CREAM,
      stroke: current ? ACCENT : EDGE,
      strokeWidth: current ? 6 : 3,
    });
    drawPerson(sketch, regular, x + 76, at + 46, 4);
    sketch.text(x + 38, at + 84, 80, 28, regular.name, { size: 21, color: INK, align: 'center' });
    sketch
      .text(x + 120, at + 4, 162, 112, note, { size: 24, color: INK, wrap: true })
      .setLineSpacing(-5);
    // Okienko na towar: widać, że każdy klient dostaje jedną rzecz.
    sketch.box(x + 286, at + 26, 68, 68, {
      fill: pick === null ? 0xe8d6b8 : 0x3b3050,
      stroke: current || pick !== null ? 0xc8962e : 0xa98f6a,
      strokeWidth: 4,
      radius: 8,
    });
    if (pick === null) {
      sketch.text(x + 290, at + 28, 60, 62, '?', { size: 40, color: '#8a6a44', align: 'center' });
    } else {
      drawGood(sketch, morning.offered[pick]!, x + 320, at + 60, 3.5);
    }
    sketch.tap(x + 34, at, 328, 120, () => handlers.onNote(index));
  });

  sketch.text(x + 396, y + 76, 400, 32, text('bazaar.pack', { name: morning.notes[active]!.regular.name }), { size: 28 });
  sketch.text(x + 806, y + 76, 130, 32, text('bazaar.packed', { n: picks.filter((pick) => pick !== null).length, all: picks.length }), {
    size: 28,
    color: GOLD,
    align: 'right',
  });
  const places = offerPlaces(morning.offered.length);
  morning.offered.forEach((item, index) => {
    const place = places[index]!;
    const chosen = picks.includes(index);
    sketch.box(x + place.x, y + place.y, place.width, place.height, {
      fill: chosen ? 0x3b3050 : 0x1c1830,
      stroke: chosen ? ACCENT : EMPTY,
      strokeWidth: 4,
      radius: 12,
    });
    drawGood(sketch, item, x + place.x + 51, y + place.y + 54, 5);
    // Kwadracik z „ptaszkiem”, żeby wybór było widać nie tylko po kolorze.
    const boxLeft = x + place.x + 39;
    const boxTop = y + place.y + 104;
    sketch.box(boxLeft, boxTop, 24, 24, { fill: chosen ? ACCENT : 0x14121f, stroke: chosen ? ACCENT : 0x8b7fd0 });
    if (chosen) {
      sketch
        .paint()
        .lineStyle(4, 0x241a2c, 1)
        .lineBetween(boxLeft + 5, boxTop + 12, boxLeft + 10, boxTop + 18)
        .lineBetween(boxLeft + 10, boxTop + 18, boxLeft + 19, boxTop + 6);
    }
    sketch.tap(x + place.x, y + place.y, place.width, place.height, () => handlers.onPick(index));
  });

  sketch.text(x + 396, y + 430, 220, 84, text('bazaar.packHint'), { size: 22, color: NOTE, wrap: true });
  if (isPicked(picks)) {
    sketch.gold(x + 636, y + 438, 300, 72, text('bazaar.open'), handlers.onOpen);
  } else {
    sketch.box(x + 636, y + 438, 300, 72, { fill: 0x2a2545, stroke: EMPTY, radius: 10 });
    sketch.text(x + 646, y + 438, 280, 70, text('bazaar.open'), { size: 30, color: NOTE, align: 'center' });
  }
}

// --- Koniec dnia ---

export interface EveningState {
  readonly tally: DayTally;
  readonly guests: readonly Regular[];
  readonly bazaar: BazaarSave;
  readonly newStar: boolean;
  readonly newRecord: boolean;
  /** Kto dziś został stałym klientem. */
  readonly newRegulars: readonly Regular[];
  readonly fishCoins: number;
}

export interface EveningHandlers {
  onSellFish: () => void;
  onNextDay: () => void;
  onBack: () => void;
}

/** Podsumowanie dnia (W-147): zarobek, seria, serca i prezenty. */
export function drawEvening(
  sketch: Sketch,
  frame: GameFrame,
  { tally, guests, bazaar, newStar, newRecord, newRegulars, fishCoins }: EveningState,
  handlers: EveningHandlers,
): void {
  const { x, y } = frame;
  sketch.box(0, 0, frame.width, frame.height, { fill: 0x0d0a18, alpha: 0.74 });
  sketch.panel(x + 60, y + 16, 840, 498);
  sketch.text(x + 88, y + 30, 340, 40, text('bazaar.evening'), { size: 24, color: GOLD, title: true });
  sketch.text(x + 680, y + 30, 190, 40, `+${String(tally.coins)}`, { size: 34, color: GOLD, align: 'right' });
  sketch.box(x + 822 - String(tally.coins).length * 14, y + 37, 26, 26, {
    fill: ACCENT,
    stroke: 0xc8962e,
    strokeWidth: 4,
    radius: 13,
  });
  const clean = tally.results.filter(Boolean).length;
  const rows: ReadonlyArray<readonly [string, string, string]> = [
    [text('bazaar.clean'), text('bazaar.cleanValue', { n: clean, all: tally.results.length }), ''],
    [text('bazaar.streak'), String(tally.bestStreak), newRecord ? text('bazaar.record') : ''],
    [text('bazaar.bestTip'), String(tally.bestTip), ''],
  ];
  rows.forEach(([name, value, extra], index) => {
    const at = y + 78 + index * 32;
    sketch.text(x + 88, at, 290, 30, name, { size: 26, color: NOTE });
    sketch.text(x + 384, at, 90, 30, value, { size: 26, color: GOLD });
    sketch.text(x + 480, at, 200, 30, extra, { size: 26, color: GOOD });
  });
  const allStars = bazaar.stars >= BAZAAR_DATA.maxStars && !newStar;
  const goal = newStar
    ? text('bazaar.newStar')
    : allStars
      ? text('bazaar.allStars')
      : text('bazaar.starGoal', { n: BAZAAR_DATA.starGoal });
  drawStars(sketch, x + 88, y + 184, bazaar.stars, 22);
  sketch.text(x + 230, y + 178, 640, 32, goal, { size: 24, color: newStar ? GOOD : NOTE });

  guests.forEach((guest, index) => {
    const at = x + 84 + index * 100;
    const fresh = newRegulars.some(({ id }) => id === guest.id);
    sketch.box(at, y + 220, 92, 124, {
      fill: 0x2a2545,
      radius: 8,
      ...(fresh ? { stroke: ACCENT } : {}),
    });
    drawPerson(sketch, guest, at + 46, y + 256, 4);
    sketch.text(at + 4, y + 290, 84, 24, guest.name, { size: 21, align: 'center' });
    drawHearts(sketch, at + 15, y + 318, heartsOf(bazaar, BAZAAR_DATA, guest.id), 3, 18);
  });
  newRegulars.slice(0, 2).forEach((regular, index) => {
    const at = y + 350 + index * 34;
    drawGift(sketch, regular.gift, x + 104, at + 16, 2);
    const label = text('bazaar.newRegular', {
      name: regular.name,
      gift: text(`bazaar.gift.${regular.gift.kind}`),
    });
    sketch.text(x + 130, at, 740, 32, label, { size: 24, color: GOOD });
  });

  sketch.button(x + 88, y + 428, 180, 68, text('bazaar.back'), handlers.onBack, { size: 28 });
  if (fishCoins > 0) {
    sketch.button(x + 284, y + 428, 290, 68, text('bazaar.sellFish', { n: fishCoins }), handlers.onSellFish, {
      size: 26,
    });
  }
  sketch.gold(x + 590, y + 428, 282, 68, text('bazaar.nextDay'), handlers.onNextDay);
}

// --- Stali klienci ---

function nextMedalLabel(n: number): string {
  const { bronze, silver, gold, goldWords } = BAZAAR_DATA.medals;
  if (n < bronze) return text('bazaar.nextMedal.bronze', { n: bronze });
  if (n < silver) return text('bazaar.nextMedal.silver', { n: silver });
  return text('bazaar.nextMedal.gold', { n: gold, words: goldWords });
}

/** Album 12 klientów z sercami, upodobaniem i prezentem (W-147). */
export function drawRegulars(
  sketch: Sketch,
  frame: GameFrame,
  { bazaar, selectedId }: { readonly bazaar: BazaarSave; readonly selectedId: string },
  handlers: { onBack: () => void; onSelect: (id: string) => void },
): void {
  const { x, y, right, top } = frame;
  drawTitle(sketch, frame, text('bazaar.regulars'), handlers.onBack);
  const progress = regularsProgress(bazaar, BAZAAR_DATA);
  sketch.text(
    right - 512,
    top + 10,
    500,
    56,
    `${text('bazaar.regularsCount', progress)}   ${nextMedalLabel(progress.n)}`,
    { size: 26, color: GOLD, align: 'right' },
  );
  BAZAAR_DATA.regulars.forEach((regular, index) => {
    const at = x + 20 + (index % 6) * 106;
    const cell = y + 82 + Math.floor(index / 6) * 218;
    const known = (bazaar.visits[regular.id] ?? 0) > 0;
    const hearts = heartsOf(bazaar, BAZAAR_DATA, regular.id);
    const full = hearts === BAZAAR_DATA.heartVisits.length;
    sketch.box(at, cell, 100, 210, { fill: 0x1c1830, stroke: full ? 0xffc53d : EMPTY, radius: 12 });
    if (regular.id === selectedId) {
      sketch.box(at - 3, cell - 3, 106, 216, { stroke: 0xffffff, radius: 14 });
    }
    drawPerson(sketch, regular, at + 50, cell + 48, 5, !known);
    sketch.text(at + 4, cell + 92, 92, 28, known ? regular.name : '?', { size: 24, align: 'center' });
    drawHearts(sketch, at + 19, cell + 126, hearts, 3, 18);
    if (full) drawGift(sketch, regular.gift, at + 50, cell + 174, 3);
    sketch.tap(at, cell, 100, 210, () => handlers.onSelect(regular.id));
  });

  const selected = BAZAAR_DATA.regulars.find(({ id }) => id === selectedId) ?? BAZAAR_DATA.regulars[0]!;
  const known = (bazaar.visits[selected.id] ?? 0) > 0;
  const missing = visitsToNextHeart(bazaar, BAZAAR_DATA, selected.id);
  sketch.panel(x + 668, y + 82, 272, 428);
  drawPerson(sketch, selected, x + 804, y + 150, 7, !known);
  sketch.text(x + 680, y + 208, 248, 36, known ? selected.name : '?', { size: 34, align: 'center' });
  drawHearts(sketch, x + 762, y + 248, heartsOf(bazaar, BAZAAR_DATA, selected.id), 3, 24);
  const { color, topic } = selected.likes;
  sketch.text(x + 686, y + 284, 240, 28, text('bazaar.likes'), { size: 24, color: NOTE });
  const likes = color === undefined ? topic! : `${color} things`;
  sketch.text(x + 686, y + 310, 240, 30, known ? likes : '?', { size: 28 });
  const status = missing === 0 ? text('bazaar.fullHearts') : text('bazaar.toHeart', { n: missing });
  sketch.text(x + 686, y + 344, 240, 80, status, { size: 24, color: missing === 0 ? GOOD : NOTE, wrap: true });
  sketch.text(x + 686, y + 440, 110, 48, text('bazaar.gift'), { size: 24, color: NOTE });
  if (missing === 0) drawGift(sketch, selected.gift, x + 850, y + 464, 4);
  else sketch.text(x + 800, y + 440, 100, 48, '?', { size: 34, align: 'center' });
}
