import { chapterName } from '../systems/chapterText';
import { FISH_HEIGHT } from '../systems/harbourArt';
import { SEA_LEVEL } from '../systems/harbourLayout';
import { HERO_TEXTURE } from '../systems/assets';
import type { GameFrame } from '../systems/gameFrame';
import type { LegendFish, LegendLine, LegendProgress } from '../systems/legends';
import { text } from '../systems/texts';
import type { VisitorHat } from '../systems/visitorArt';
import { DANCE_STEP_MS, danceStep } from '../systems/visitorDance';
import { drawFishImage } from './harbourTripViews';
import { FISH_SHADOW } from './harbourTextures';
import type { Sketch } from './sketch';
import { dancerTexture, visitorTexture } from './visitorArtTextures';

const GOLD = '#ffd166';
const GOOD = '#8ef0b0';
const INK = '#3f2631';
const DEEP_WATER = 0x1a4d76;

type Animate = (timeMs: number) => void;

function fishName({ pl, en }: LegendFish): string {
  return `${pl} = ${en}`;
}

export interface LegendBannerHandlers {
  onHunt: () => void;
  onPostcard: () => void;
}

/** Pas wody na pomoście: cień wielkiej ryby i to, ile do niej brakuje (W-194). */
export function drawLegendBanner(
  sketch: Sketch,
  x: number,
  y: number,
  { fish, progress }: { readonly fish: LegendFish; readonly progress: LegendProgress },
  handlers: LegendBannerHandlers,
): Animate {
  const { state, lessons, words } = progress;
  const caught = state === 'caught';
  sketch.box(x, y, 760, 54, {
    fill: DEEP_WATER,
    stroke: state === 'growing' ? 0x4a7ea8 : 0xffd166,
    radius: 10,
  });
  const picture = drawFishImage(sketch, fish.id, x + 64, y + 27, 2, caught ? null : FISH_SHADOW);
  const title = caught ? fishName(fish) : text(`harbour.legend.${state}`);
  const button = state === 'growing' ? 0 : 226;
  sketch.text(x + 124, y + 2, 626 - button, 28, title, { size: 26, color: GOLD });
  const note = caught
    ? text('harbour.legend.caughtNote', { name: chapterName(fish.unit) })
    : state === 'ready'
      ? text('harbour.legend.readyNote')
      : text('harbour.legend.missing', {
          l: lessons.n,
          lessons: lessons.total,
          w: words.n,
          words: words.total,
        });
  sketch.text(x + 124, y + 27, 626 - button, 24, note, { size: 22, color: '#ffffff' });
  if (state === 'ready') {
    sketch.gold(x + 540, y + 4, 214, 46, text('harbour.legend.hunt'), handlers.onHunt);
  } else if (caught) {
    sketch.button(x + 540, y + 4, 214, 46, text('harbour.legend.postcard'), handlers.onPostcard, {
      size: 26,
    });
  }
  return (timeMs) => {
    const angle = timeMs / 1100;
    picture.setX(x + 64 + Math.sin(angle) * 12).setFlipX(Math.cos(angle) < 0);
  };
}

/** Czekuś z podbierakiem czeka przy szopie przez cały wielki połów. */
export function drawNetHelper(sketch: Sketch, frame: GameFrame, hat: VisitorHat): void {
  const centerX = frame.x + 40;
  const bottom = frame.y + SEA_LEVEL - 42;
  const image = sketch.image(visitorTexture(sketch.scene, hat), centerX, bottom, 3).setOrigin(0.5, 1);
  image.setY(bottom + 3);
  const g = sketch.paint();
  g.lineStyle(6, 0x6a4028).lineBetween(centerX + 24, bottom - 8, centerX + 58, bottom - 46);
  g.fillStyle(0xf2eeff, 0.35).fillCircle(centerX + 68, bottom - 60, 17);
  g.lineStyle(4, 0xf2eeff).strokeCircle(centerX + 68, bottom - 60, 17);
}

export interface FarewellState {
  readonly fish: LegendFish;
  readonly hat: VisitorHat;
  readonly line: LegendLine;
}

/** Zestaw zakończony: Czekuś tańczy obok ryby i żegna się (W-195). */
export function drawFarewell(
  sketch: Sketch,
  frame: GameFrame,
  { fish, hat, line }: FarewellState,
  onNext: () => void,
): Animate {
  const { x, y } = frame;
  sketch.box(0, 0, frame.width, frame.height, { fill: 0x0d0b16, alpha: 0.9 });
  sketch.text(x + 40, y + 20, 880, 40, text('harbour.legend.won'), {
    size: 24,
    color: GOLD,
    align: 'center',
    title: true,
  });
  sketch.text(x + 40, y + 62, 880, 40, fishName(fish), { size: 34, color: GOOD, align: 'center' });
  sketch.box(x + 470, y + 210, 420, 220, { fill: 0x205c88, stroke: 0xffd166, radius: 14 });
  const picture = drawFishImage(sketch, fish.id, x + 680, y + 320, 10);

  const floorY = y + 440;
  sketch.box(x + 90, floorY - 8, 320, 16, { fill: 0xc98a4e, radius: 4 });
  const dancer = sketch
    .image(dancerTexture(sketch.scene, hat, 'down'), x + 250, floorY - 6, 6)
    .setOrigin(0.5, 1);
  sketch.paint().fillStyle(0xfff6e4, 1).fillTriangle(x + 230, y + 196, x + 270, y + 196, x + 250, y + 220);
  sketch.box(x + 90, y + 112, 780, 86, { fill: 0xfff6e4, stroke: 0x3f2631, radius: 10 });
  sketch.text(x + 104, y + 116, 752, 42, line.en, { size: 34, color: INK, align: 'center' });
  sketch.text(x + 104, y + 156, 752, 34, line.pl, { size: 26, color: '#5a4a8a', align: 'center' });
  sketch.gold(x + 350, y + 466, 260, 60, text('harbour.next'), onNext);

  return (timeMs) => {
    const step = danceStep('wave', Math.floor(timeMs / DANCE_STEP_MS));
    dancer
      .setTexture(dancerTexture(sketch.scene, hat, step.pose))
      .setAngle(step.angle)
      .setPosition(x + 250 + step.shift * 6, floorY - 6 - step.lift * 6);
    picture.setY(y + 320 + Math.round(Math.sin(timeMs / 450) * 6));
  };
}

export interface PostcardState {
  readonly fish: LegendFish;
  readonly hat: VisitorHat;
  /** Zestaw, do którego zaprasza Czekuś; null = żaden już nie został. */
  readonly next: number | null;
}

export interface PostcardHandlers {
  onNext: (chapter: number) => void;
  onBack: () => void;
}

/** Pocztówka z bohaterem, Czekusiem i rybą, a pod nią droga do następnego zestawu. */
export function drawPostcard(
  sketch: Sketch,
  frame: GameFrame,
  { fish, hat, next }: PostcardState,
  handlers: PostcardHandlers,
): void {
  const { x, y } = frame;
  const left = x + 170;
  const top = y + 24;
  sketch.box(0, 0, frame.width, frame.height, { fill: 0x14121f });
  sketch.box(left, top, 620, 400, { fill: 0xfff6e4, radius: 6 });
  const inner = { x: left + 16, y: top + 16, width: 588, height: 296 };
  sketch.box(inner.x, inner.y, inner.width, inner.height, { fill: 0xa5d6f2 });
  sketch.box(inner.x + 470, inner.y + 22, 54, 54, { fill: 0xfff3c4 });
  sketch.box(inner.x, inner.y + 150, inner.width, 146, { fill: 0x2a78a8 });
  sketch.box(inner.x, inner.y + 150, inner.width, 6, { fill: 0x9fdcf0 });
  sketch.box(inner.x, inner.y + 232, 250, 18, { fill: 0xc98a4e });
  sketch.box(inner.x, inner.y + 250, 250, 6, { fill: 0x6a4028 });
  sketch.image(HERO_TEXTURE, inner.x + 34, inner.y + 235, 5).setOrigin(0, 1);
  sketch.image(visitorTexture(sketch.scene, hat), inner.x + 184, inner.y + 238, 5).setOrigin(0.5, 1);
  drawFishImage(sketch, fish.id, inner.x + 420, inner.y + 130 + FISH_HEIGHT, 8);
  sketch.text(inner.x + 10, inner.y + 8, 450, 40, text('harbour.legend.greetings'), {
    size: 24,
    color: INK,
    title: true,
  });
  sketch.text(left + 20, top + 316, 580, 40, chapterName(fish.unit), {
    size: 34,
    color: INK,
    align: 'center',
  });
  sketch.text(left + 20, top + 354, 580, 34, fishName(fish), {
    size: 26,
    color: '#5a4a8a',
    align: 'center',
  });

  if (next === null) {
    sketch.gold(x + 350, y + 446, 260, 62, text('harbour.legend.back'), handlers.onBack);
    return;
  }
  sketch.button(x + 170, y + 446, 200, 62, text('harbour.legend.back'), handlers.onBack, { size: 28 });
  const label = text('harbour.legend.nextSet', { name: chapterName(next) });
  sketch.gold(x + 390, y + 446, 400, 62, label, () => handlers.onNext(next));
}
