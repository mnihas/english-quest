/**
 * Wprowadzenie do gry (W-199): Czekuś oprowadza nowego gracza po mapie.
 * Kroki i układ, czysty TypeScript bez Phasera; pokazuje je `ui/introTour.ts`.
 */

import rawIntro from '../data/intro.json';
import { GAMES } from './gameData';
import { rect, type Rect } from './layout';
import type { MenuLayout } from './menuLayout';
import { VISITOR_DATA, type VisitorLine } from './visitor';

export type IntroPose = 'wave' | 'point';

export interface IntroStep {
  /** `chapter` (wybór zestawu), numer pola gry w `games.json` albo nic. */
  readonly target: 'chapter' | number | null;
  readonly pose: IntroPose;
  /** Zdanie z `visitor.json`, więc ma też nagranie (W-170). */
  readonly line: VisitorLine;
}

/** Sprawdza przy starcie, czy kroki pokazują istniejące miejsca. */
export const INTRO_STEPS: readonly IntroStep[] = rawIntro.steps.map(({ target, pose }, index) => {
  const line = VISITOR_DATA.lines.intro[index];
  const game = GAMES.findIndex((entry) => entry.id === target);
  if (
    line === undefined ||
    (pose !== 'wave' && pose !== 'point') ||
    (target !== null && target !== 'chapter' && game < 0)
  ) {
    throw new Error(`intro.json: zły krok ${String(target)}, ${pose}`);
  }
  return { target: target === null || target === 'chapter' ? target : game, pose, line };
});

/** Rysunek Czekusia 38×30 w skali 5. */
export const INTRO_DANCER = { width: 190, height: 150 } as const;
const BUBBLE_WIDTH = 370;
const BUBBLE_HEIGHT = 156;
const BUTTON_HEIGHT = 56;
const SKIP_WIDTH = 130;
const GAP = 16;
const RING = 6;

export interface IntroLayout {
  /** Jasne miejsce, które Czekuś pokazuje. */
  readonly hole: Rect | null;
  readonly dancer: Rect;
  readonly bubble: Rect;
  readonly skip: Rect;
  readonly next: Rect;
  /** Czekuś pokazuje w prawo; wtedy stoi po prawej stronie dymka. */
  readonly facesRight: boolean;
}

/** Przesunięcie mapy, przy którym obok pokazywanego pola jest miejsce na Czekusia. */
export function introScroll(step: IntroStep, menu: MenuLayout): number {
  if (typeof step.target !== 'number') return 0;
  return Math.min(menu.scrollMax, menu.cards[step.target]!.x - menu.cards[0]!.x);
}

export function layoutIntro(step: IntroStep, menu: MenuLayout, scroll: number): IntroLayout {
  const { target } = step;
  let hole: Rect | null = null;
  let left = menu.safeLeft;
  let right = menu.safeRight;
  let facesRight = target === 'chapter';
  if (target !== null) {
    const place = target === 'chapter' ? menu.chapter : menu.cards[target]!;
    const x = target === 'chapter' ? place.x : place.x - scroll;
    hole = rect(x - RING, place.y - RING, place.width + 2 * RING, place.height + 2 * RING);
    if (target !== 'chapter') {
      facesRight = x + place.width / 2 > (left + right) / 2;
      if (facesRight) right = hole.x - GAP;
      else left = hole.x + hole.width + GAP;
    }
  }
  const width = INTRO_DANCER.width + GAP + BUBBLE_WIDTH;
  const height = BUBBLE_HEIGHT + GAP + BUTTON_HEIGHT;
  const x = Math.round((left + right - width) / 2);
  const card = menu.cards[0]!;
  const y = Math.round(card.y + (card.height - height) / 2);
  const dancerX = facesRight ? x + BUBBLE_WIDTH + GAP : x;
  const bubbleX = facesRight ? x : x + INTRO_DANCER.width + GAP;
  const buttonsY = y + BUBBLE_HEIGHT + GAP;
  const nextX = bubbleX + SKIP_WIDTH + GAP;
  return {
    hole,
    dancer: rect(dancerX, y + height - INTRO_DANCER.height, INTRO_DANCER.width, INTRO_DANCER.height),
    bubble: rect(bubbleX, y, BUBBLE_WIDTH, BUBBLE_HEIGHT),
    skip: rect(bubbleX, buttonsY, SKIP_WIDTH, BUTTON_HEIGHT),
    next: rect(nextX, buttonsY, bubbleX + BUBBLE_WIDTH - nextX, BUTTON_HEIGHT),
    facesRight,
  };
}
