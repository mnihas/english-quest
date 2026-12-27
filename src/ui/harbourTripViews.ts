import { bottleSpeech, type BottleRound, type HarbourRound, type HarbourTrip, type ReelState } from '../systems/harbour';
import { HARBOUR_ZONES, type FishSpecies, type HarbourZone } from '../systems/harbourData';
import { FISH_SWAY, fishPlaces } from '../systems/harbourLayout';
import type { CatchNews } from '../systems/harbourSave';
import { FISH_HEIGHT, FISH_WIDTH } from '../systems/harbourArt';
import { HARBOUR_DATA } from '../systems/gameData';
import type { GameFrame } from '../systems/gameFrame';
import { text } from '../systems/texts';
import { FISH_SHADOW, fishTexture } from './harbourTextures';
import { paintArrowIcon, paintMutedIcon, paintSpeakerIcon } from './icons';
import { Sketch } from './sketch';
import { BODY_CHAR_WIDTH } from './textStyles';

const PANEL = 0x14121f;
const EDGE = 0x8b7fd0;
const WATER = 0x205c88;
const GOLD = '#ffd166';
const GOOD = '#8ef0b0';
const BAD = '#ffb3c0';
const WHITE = '#ffffff';

export const ZONE_COLORS: Readonly<Record<HarbourZone, string>> = {
  shallow: GOOD,
  bay: '#7cc8ff',
  deep: '#c5a3ff',
};
/** Cień na karcie odległości: mały, średni i duży. */
const ZONE_SHADOWS: Readonly<Record<HarbourZone, readonly [string, number]>> = {
  shallow: ['perch', 2],
  bay: ['salmon', 3],
  deep: ['shark', 4],
};

/** Rysuje rybę ze środkiem w podanym miejscu. */
export function drawFishImage(
  sketch: Sketch,
  id: string,
  centerX: number,
  centerY: number,
  scale: number,
  silhouette: number | null = null,
): ReturnType<Sketch['image']> {
  const key = fishTexture(sketch.scene, id, silhouette);
  return sketch
    .image(key, centerX, centerY, scale)
    .setOrigin(0.5, 0.5)
    .setDisplaySize(FISH_WIDTH * scale, FISH_HEIGHT * scale);
}

export interface TripHeader {
  readonly trip: HarbourTrip;
  readonly basket: number;
  readonly coins: number;
  readonly muted: boolean;
}

export interface TripHandlers {
  onExit: () => void;
  onHelp: () => void;
  onMute: () => void;
}

/** Pasek górny wyprawy: rzuty, kosz, monety, dźwięk i pomoc. */
export function drawTripHeader(
  sketch: Sketch,
  frame: GameFrame,
  { trip, basket, coins, muted }: TripHeader,
  handlers: TripHandlers,
): void {
  const { left, right, top } = frame;
  sketch.box(0, 0, frame.width, top + 60, { fill: PANEL, alpha: 0.86 });
  sketch.button(left + 12, top + 6, 48, 48, '', handlers.onExit, { icon: paintArrowIcon(-1) });
  const cast = Math.min(trip.casts, trip.results.length + 1);
  sketch.text(left + 74, top + 6, 132, 48, text('harbour.cast', { n: cast, all: trip.casts }), {
    size: 26,
  });
  for (let index = 0; index < trip.casts; index += 1) {
    const result = trip.results[index];
    const current = index === trip.results.length;
    const fill = result === true ? 0x8ef0b0 : result === false ? 0x6a7488 : 0x3a3358;
    sketch.box(left + 212 + index * 22, top + 21, 18, 18, {
      fill,
      stroke: current ? 0xffd166 : PANEL,
    });
  }
  sketch.text(right - 380, top + 6, 100, 48, text('harbour.basket', { n: basket }), {
    size: 26,
    color: GOLD,
    align: 'right',
  });
  sketch.text(right - 272, top + 6, 142, 48, text('harbour.coins', { n: coins }), {
    size: 26,
    color: GOLD,
    align: 'right',
  });
  sketch.button(right - 116, top + 6, 48, 48, '', handlers.onMute, {
    icon: muted ? paintMutedIcon : paintSpeakerIcon,
  });
  sketch.button(right - 60, top + 6, 48, 48, '?', handlers.onHelp, { size: 28 });
}

/** Wybór odległości: im dalej, tym trudniej i drożej. */
export function drawChoose(
  sketch: Sketch,
  frame: GameFrame,
  state: { readonly trip: HarbourTrip; readonly silent: boolean },
  onCast: (zone: HarbourZone) => void,
): void {
  const { x, y } = frame;
  sketch.box(x + 296, y + 74, 632, 84, { fill: PANEL, alpha: 0.88, radius: 10 });
  sketch.text(x + 306, y + 82, 612, 36, text('harbour.choose'), {
    size: 24,
    color: GOLD,
    align: 'center',
    title: true,
  });
  const note = state.silent ? 'harbour.soundOff' : `harbour.time.${state.trip.time}`;
  sketch.text(x + 306, y + 120, 612, 32, text(note), { size: 24, align: 'center' });

  HARBOUR_ZONES.forEach((zone, index) => {
    const left = x + 258 + index * 230;
    const top = y + 216;
    const color = ZONE_COLORS[zone];
    const coins = HARBOUR_DATA.fish.filter((fish) => fish.zone === zone).map((fish) => fish.coins);
    sketch.box(left, top, 216, 284, { fill: PANEL, alpha: 0.9, stroke: EDGE, radius: 12 });
    sketch.text(left + 8, top + 10, 200, 36, text(`harbour.zone.${zone}`), {
      size: 32,
      color,
      align: 'center',
    });
    sketch.box(left + 10, top + 52, 196, 90, { fill: 0x2a78a8, radius: 8 });
    const [fish, scale] = ZONE_SHADOWS[zone];
    drawFishImage(sketch, fish, left + 108, top + 97, scale, FISH_SHADOW);
    sketch.text(left + 8, top + 148, 200, 28, text(`harbour.zoneNote.${zone}`), {
      size: 24,
      align: 'center',
    });
    sketch.text(
      left + 8,
      top + 176,
      200,
      28,
      text('harbour.zoneCoins', { from: Math.min(...coins), to: Math.max(...coins) }),
      { size: 24, color: GOLD, align: 'center' },
    );
    sketch.gold(left + 28, top + 214, 160, 56, text('harbour.throw'), () => onCast(zone));
    // Cała karta działa jak przycisk.
    sketch.tap(left, top, 216, 210, () => onCast(zone));
  });
}

export interface ListenState {
  readonly round: HarbourRound;
  /** Gatunek ryby przy każdej odpowiedzi. */
  readonly shoal: ReadonlyArray<Pick<FishSpecies, 'id'>>;
  /** Bez głosu gra pokazuje napis zamiast go czytać. */
  readonly written: boolean;
}

export interface ListenHandlers {
  onListen: (slow: boolean) => void;
  onPick: (index: number) => void;
}

/** Słuchanie: ryby pływają z napisami, a jedna z nich „mówi” dobrze. */
export function drawListen(
  sketch: Sketch,
  frame: GameFrame,
  { round, shoal, written }: ListenState,
  handlers: ListenHandlers,
): (timeMs: number) => void {
  const { x, y } = frame;
  // W Zatoce ryby mają napisy po angielsku, więc napisane jest polskie znaczenie.
  const shown = round.zone === 'bay' ? round.meaning : round.spoken;
  sketch.button(x + 330, y + 70, 200, 54, text('harbour.listen'), () => handlers.onListen(false), {
    size: 30,
  });
  sketch.button(x + 546, y + 70, 160, 54, text('harbour.slow'), () => handlers.onListen(true), {
    size: 30,
  });
  sketch.box(x + 296, y + 132, 444, 44, { fill: PANEL, alpha: 0.88, radius: 8 });
  sketch.text(x + 306, y + 132, 424, 42, written ? shown : text('harbour.which'), {
    size: written ? 30 : 26,
    color: written ? GOLD : '#e8e3ff',
    align: 'center',
  });

  const swimmers = fishPlaces(round.zone, round.options.length).map((place, index) => {
    const root = sketch.scene.add.container(x + place.x, y + place.y);
    sketch.add(root);
    const inner = new Sketch(sketch.scene, root);
    const label = round.options[index]!;
    const { id } = shoal[index]!;
    let shadow: ReturnType<Sketch['image']>;
    if (round.zone === 'deep') {
      inner.box(0, 4, place.width, 70, { fill: 0x0f2c4a, alpha: 0.9, stroke: 0x5aa9e6, radius: 30 });
      shadow = drawFishImage(inner, id, 62, 39, 2.6, FISH_SHADOW);
      inner.text(116, 6, place.width - 140, 66, label, { size: 28, color: WHITE });
    } else {
      shadow = drawFishImage(inner, id, place.width / 2, 40, 4, FISH_SHADOW);
      const width = Math.min(place.width, Math.max(130, label.length * 30 * BODY_CHAR_WIDTH + 36));
      const left = (place.width - width) / 2;
      inner.box(left, 82, width, 44, { fill: PANEL, alpha: 0.92, stroke: 0x5aa9e6, radius: 10 });
      inner.text(left + 8, 82, width - 16, 42, label, { size: 30, color: WHITE, align: 'center' });
    }
    inner.tap(0, 0, place.width, place.height, () => handlers.onPick(index));
    return { root, shadow, left: x + place.x, index };
  });

  return (timeMs) => {
    for (const { root, shadow, left, index } of swimmers) {
      const angle = timeMs / 1250 + index * 2;
      root.x = Math.round(left + Math.sin(angle) * FISH_SWAY);
      shadow.setFlipX(Math.cos(angle) < 0);
    }
  };
}

const GAUGE = { x: 790, y: 74, width: 62, height: 420 } as const;

/** Miejsce walczącej ryby na polu 960×540; tu kończy się żyłka. */
export function reelFishPlace(reel: ReelState, timeMs: number): { x: number; y: number } {
  return {
    x: 540 + Math.sin(timeMs / 110) * 6,
    y: 330 + (reel.fish - 0.5) * 150,
  };
}

/** Hol: zielone pole goni rybę na wskaźniku, a złoty pasek pokazuje postęp. */
export function drawReel(
  sketch: Sketch,
  frame: GameFrame,
  fishId: string,
  /** Wielka ryba zestawu jest większa (W-195). */
  scale = 5,
): (reel: ReelState, timeMs: number) => void {
  const { x, y } = frame;
  const left = x + GAUGE.x;
  const top = y + GAUGE.y;
  sketch.box(left - 12, top - 8, 126, GAUGE.height + 16, {
    fill: PANEL,
    alpha: 0.92,
    stroke: EDGE,
    radius: 12,
  });
  sketch.box(left, top, GAUGE.width, GAUGE.height, { fill: 0x153f64 });
  sketch.box(left + 76, top, 24, GAUGE.height, { fill: 0x0d0b16 });
  const live = sketch.add(sketch.scene.add.graphics());
  const marker = drawFishImage(sketch, fishId, left + GAUGE.width / 2, top, 1.5);
  const shadow = drawFishImage(sketch, fishId, x + 540, y + 330, scale, FISH_SHADOW).setFlipX(true);
  const fish = drawFishImage(sketch, fishId, x + 540, y + 330, scale).setFlipX(true);
  sketch.box(x + 270, y + 462, 460, 48, { fill: PANEL, alpha: 0.9, radius: 10 });
  const hint = sketch.text(x + 280, y + 462, 440, 46, text('harbour.hold'), {
    size: 26,
    align: 'center',
  });
  const bite = sketch.text(x + 380, y + 216, 320, 50, text('harbour.bite'), {
    size: 24,
    color: GOLD,
    align: 'center',
    title: true,
  });

  return (reel, timeMs) => {
    const biting = reel.seconds < HARBOUR_DATA.reel.biteSeconds;
    bite.setVisible(biting);
    hint.setAlpha(biting ? 0.6 : 1);
    const place = reelFishPlace(reel, timeMs);
    // Kolory ryby widać dopiero tuż przy pomoście.
    const near = reel.progress > 0.7;
    shadow.setPosition(x + place.x, y + place.y).setVisible(!near);
    fish.setPosition(x + place.x, y + place.y).setVisible(near);
    marker.y = top + reel.fish * GAUGE.height;

    live.clear();
    const zoneHeight = reel.zone * GAUGE.height;
    const zoneTop = top + (reel.field - reel.zone / 2) * GAUGE.height;
    live.fillStyle(reel.inside ? 0x8ef0b0 : 0x4f9a70);
    live.fillRoundedRect(left + 2, zoneTop, GAUGE.width - 4, zoneHeight, 6);
    live.lineStyle(3, 0xe6fff0).strokeRoundedRect(left + 3, zoneTop + 1, GAUGE.width - 6, zoneHeight - 2, 6);
    const filled = reel.progress * GAUGE.height;
    live.fillStyle(reel.progress < 0.25 ? 0xff7a55 : 0xffd166);
    live.fillRect(left + 76, top + GAUGE.height - filled, 24, filled);
    live.fillStyle(0xbfe9ff, 0.5);
    for (let index = 0; index < 5; index += 1) {
      const rise = (timeMs * 0.06 + index * 20) % 70;
      live.fillRect(x + place.x - 60 + index * 26, y + place.y - 52 - rise, 6, 6);
    }
  };
}

/** Zwykła ryba w koszu. */
export interface CaughtResult {
  readonly outcome: 'caught';
  readonly round: HarbourRound;
  readonly fish: FishSpecies;
  readonly cm: number;
  readonly news: CatchNews;
}

/**
 * Skończony rzut: ryba w koszu albo to, co było słychać. `tired` = wielka ryba
 * przegrała jedną część połowu i słabnie (W-195).
 */
export type CastResult =
  | CaughtResult
  | {
      readonly outcome: 'missed' | 'escaped' | 'tired';
      readonly round: HarbourRound;
      /** Napis zamiast zwykłego „Uciekła…” albo „Ta ryba mówiła co innego”. */
      readonly title?: string;
    };

export interface ResultHandlers {
  onListen: () => void;
  onNext: () => void;
}

function drawHeard(sketch: Sketch, x: number, y: number, width: number, round: HarbourRound): void {
  const long = round.sentence;
  sketch.box(x, y, width, long ? 72 : 52, { fill: PANEL, radius: 8 });
  if (long) {
    sketch.text(x + 10, y + 4, width - 20, 32, round.spoken, { size: 28, color: GOOD, align: 'center' });
    sketch.text(x + 10, y + 36, width - 20, 32, round.meaning, { size: 26, align: 'center' });
  } else {
    sketch.text(x + 10, y, width - 20, 50, `${round.spoken} = ${round.meaning}`, {
      size: 32,
      color: GOOD,
      align: 'center',
    });
  }
}

export function drawCastResult(
  sketch: Sketch,
  frame: GameFrame,
  result: CastResult,
  ready: boolean,
  handlers: ResultHandlers,
): void {
  const { x, y } = frame;
  const { round } = result;
  if (result.outcome === 'caught') {
    const { fish, news } = result;
    sketch.box(x + 240, y + 72, 480, 440, { fill: 0x1c1830, alpha: 0.96, stroke: 0xffd166, radius: 14 });
    sketch.text(x + 250, y + 84, 460, 36, text(news === 'species' ? 'harbour.newSpecies' : 'harbour.caught'), {
      size: 24,
      color: GOOD,
      align: 'center',
      title: true,
    });
    sketch.box(x + 280, y + 128, 400, 140, { fill: WATER, radius: 10 });
    drawFishImage(sketch, fish.id, x + 480, y + 198, 6);
    sketch.text(x + 260, y + 276, 440, 36, `${fish.pl} = ${fish.en}`, {
      size: 32,
      color: GOLD,
      align: 'center',
    });
    const size = news === 'record' ? 'harbour.sizeRecord' : 'harbour.size';
    sketch.text(x + 260, y + 312, 440, 32, text(size, { n: result.cm }), { size: 28, align: 'center' });
    drawHeard(sketch, x + 256, y + 354, 448, round);
    if (ready) sketch.gold(x + 370, y + 440, 220, 56, text('harbour.next'), handlers.onNext);
    return;
  }

  sketch.box(x + 210, y + 130, 540, 300, { fill: 0x1c1830, alpha: 0.96, stroke: 0xffd166, radius: 14 });
  sketch.text(
    x + 226,
    y + 148,
    508,
    40,
    result.title ?? text(result.outcome === 'missed' ? 'harbour.missed' : 'harbour.escaped'),
    { size: 32, color: result.outcome === 'tired' ? GOOD : BAD, align: 'center' },
  );
  sketch.text(x + 226, y + 196, 508, 30, text('harbour.itWas'), { size: 26, align: 'center' });
  drawHeard(sketch, x + 236, y + 236, 488, round);
  if (!ready) return;
  sketch.button(x + 246, y + 344, 210, 60, text('harbour.listen'), handlers.onListen, { size: 30 });
  sketch.gold(x + 504, y + 344, 210, 60, text('harbour.next'), handlers.onNext);
}

/** Środek Czekusia na haczyku, w polu 960×540. */
const HOOKED = { x: 470, y: 300 } as const;
const HOOKED_SCALE = 6;
/** Czubek czapki, w którym trzyma go żyłka. */
export function hookedLineEnd(timeMs: number): { x: number; y: number } {
  return { x: HOOKED.x, y: HOOKED.y - 76 + hookedBob(timeMs) };
}

function hookedBob(timeMs: number): number {
  return Math.round(Math.sin(timeMs / 450) * 8);
}

/** Zamiast ryby wisi Czekuś (W-176); złowiona ryba i tak zostaje. */
export function drawHooked(
  sketch: Sketch,
  frame: GameFrame,
  { texture, speech }: { readonly texture: string; readonly speech: string },
  onNext: () => void,
): (timeMs: number) => void {
  const { x, y } = frame;
  const visitor = sketch
    .image(texture, x + HOOKED.x, y + HOOKED.y, HOOKED_SCALE)
    .setOrigin(0.5, 0.5);
  sketch.paint().fillStyle(0x3f2631, 1).fillTriangle(x + 584, y + 250, x + 584, y + 278, x + 560, y + 286);
  sketch.box(x + 580, y + 216, 330, 92, { fill: 0xfff6e4, stroke: 0x3f2631, radius: 10 });
  sketch.text(x + 592, y + 216, 306, 90, speech, {
    size: 30,
    color: '#3f2631',
    align: 'center',
    wrap: true,
  });
  sketch.box(x + 230, y + 70, 500, 90, { fill: PANEL, alpha: 0.92, stroke: 0xffd166, radius: 12 });
  sketch.text(x + 240, y + 78, 480, 40, text('harbour.hooked'), {
    size: 24,
    color: GOLD,
    align: 'center',
    title: true,
  });
  sketch.text(x + 240, y + 118, 480, 32, text('harbour.hookedNote'), { size: 26, align: 'center' });
  sketch.gold(x + 370, y + 446, 220, 60, text('harbour.next'), onNext);
  return (timeMs) => {
    visitor.setY(y + HOOKED.y + hookedBob(timeMs)).setAngle(Math.sin(timeMs / 700) * 6);
  };
}

export interface BottleHandlers {
  onListen: (slow: boolean) => void;
  onPick: (index: number) => void;
  onNext: () => void;
}

/** List w butelce: trzy słowa ze słuchu we właściwej kolejności. */
export function drawBottle(
  sketch: Sketch,
  frame: GameFrame,
  state: { readonly bottle: BottleRound; readonly written: boolean },
  handlers: BottleHandlers,
): void {
  const { x, y } = frame;
  const { bottle } = state;
  sketch.box(x + 130, y + 70, 700, 442, { fill: 0x1c1830, alpha: 0.96, stroke: 0xffd166, radius: 14 });
  sketch.text(x + 150, y + 82, 660, 34, text('harbour.bottle.title'), {
    size: 24,
    color: GOLD,
    align: 'center',
    title: true,
  });
  sketch.text(x + 150, y + 118, 660, 32, text('harbour.bottle.goal'), { size: 26, align: 'center' });
  sketch.button(x + 260, y + 158, 210, 54, text('harbour.listen'), () => handlers.onListen(false), {
    size: 30,
  });
  sketch.button(x + 490, y + 158, 210, 54, text('harbour.slow'), () => handlers.onListen(true), {
    size: 30,
  });
  if (state.written && bottle.result === 'open') {
    sketch.text(x + 150, y + 216, 660, 34, bottleSpeech(bottle), {
      size: 30,
      color: GOLD,
      align: 'center',
    });
  }
  bottle.options.forEach((word, index) => {
    const firstRow = index < 3;
    const left = x + (firstRow ? 160 + index * 217 : 268 + (index - 3) * 217);
    const top = y + (firstRow ? 256 : 330);
    const position = bottle.sequence.indexOf(word);
    const found = position >= 0 && position < bottle.found;
    sketch.box(left, top, 206, 64, {
      fill: found ? 0x1f6b3d : 0x2a2545,
      stroke: found ? 0x9cf7c0 : EDGE,
      radius: 8,
    });
    sketch.text(left + 8, top, 190, 62, found ? `${String(position + 1)}. ${word.pl}` : word.pl, {
      size: 28,
      color: WHITE,
      align: 'center',
    });
    sketch.tap(left, top, 206, 64, () => handlers.onPick(index));
  });
  if (bottle.result === 'open') return;
  const won = bottle.result === 'won';
  const words = bottle.sequence.map((word) => `${word.en} = ${word.pl}`).join(', ');
  sketch
    .text(
      x + 150,
      y + 408,
      420,
      92,
      won
        ? text('harbour.bottle.won', { n: HARBOUR_DATA.bottle.coins })
        : text('harbour.bottle.lost', { words }),
      { size: won ? 32 : 26, color: won ? GOOD : BAD, align: 'center', wrap: true },
    )
    .setLineSpacing(-2);
  sketch.gold(x + 590, y + 426, 210, 58, text('harbour.next'), handlers.onNext);
}
