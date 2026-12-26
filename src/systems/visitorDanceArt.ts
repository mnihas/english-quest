/** Rysunek tańczącego Czekusia (W-175): ten sam stwór, ale z ruszającymi się łapkami. */

import { PixelBuffer } from './pixelBuffer';
import { VISITOR_ART_SIZE, VISITOR_PALETTE, paintVisitor, type VisitorHat } from './visitorArt';
import type { DancePose } from './visitorDance';

export const DANCE_ART_WIDTH = 38;
export const DANCE_ART_HEIGHT = 30;
const BODY_X = (DANCE_ART_WIDTH - VISITOR_ART_SIZE) / 2;
const BODY_Y = 2;

/** Brzuch bez splecionych łapek: wiersze 13–21 zwykłego rysunku. */
const BELLY_TOP = 13;
const BELLY: readonly string[] = [
  '....ollbbllllllllbbsso....',
  '....ollbllllllllllbsso....',
  '....ollbllllllllllbsso....',
  '...ollbbllllllllllbbsso...',
  '..ollbbbllllllllllbbbsso..',
  '..ollbbbllllllllllbbbsso..',
  '..ollbbbbllllllllbbbbsso..',
  '..ollbbbbbllllllbbbbbsso..',
  '..obbbbbbbbbbbbbbbbbbsso..',
];

type Point = readonly [number, number];
/** Łapka od barku do dłoni, dla lewej strony; prawa to odbicie. */
const ARM_UP: readonly Point[] = [[10, 17], [8, 15], [6, 13], [4, 11], [3, 9], [3, 7]];
const ARM_DOWN: readonly Point[] = [[10, 17], [8, 18], [6, 19], [4, 20], [3, 21]];

export function paintDancer(hat: VisitorHat, pose: DancePose): PixelBuffer {
  const buffer = new PixelBuffer(DANCE_ART_WIDTH, DANCE_ART_HEIGHT);
  const { o: outline, b: skin, l: light, s: shade } = VISITOR_PALETTE;
  const arm = (points: readonly Point[], mirror: boolean): void => {
    const x = (value: number): number => (mirror ? DANCE_ART_WIDTH - 1 - value : value);
    for (const [px, py] of points) {
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (Math.abs(dx) + Math.abs(dy) < 4) buffer.set(x(px + dx), py + dy, outline!);
        }
      }
    }
    for (const [px, py] of points) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) buffer.set(x(px + dx), py + dy, dy === 1 ? shade! : skin!);
      }
    }
    const [handX, handY] = points.at(-1)!;
    buffer.set(x(handX), handY, light!);
    buffer.set(x(handX), handY - 1, light!);
  };
  arm(pose === 'left' || pose === 'up' ? ARM_UP : ARM_DOWN, false);
  arm(pose === 'right' || pose === 'up' ? ARM_UP : ARM_DOWN, true);

  const body = paintVisitor(pose === 'up' ? 'closed' : 'open', hat);
  BELLY.forEach((row, index) => {
    [...row].forEach((pixel, x) => {
      const color = VISITOR_PALETTE[pixel];
      if (color !== undefined) body.set(x, BELLY_TOP + index, color);
    });
  });
  for (let y = 0; y < VISITOR_ART_SIZE; y += 1) {
    for (let x = 0; x < VISITOR_ART_SIZE; x += 1) {
      const at = (y * VISITOR_ART_SIZE + x) * 4;
      const [red, green, blue, alpha] = body.data.subarray(at, at + 4);
      if (alpha !== 0) buffer.set(BODY_X + x, BODY_Y + y, (red! << 16) | (green! << 8) | blue!);
    }
  }

  // Stopy: podniesiona jest ta po stronie ręki w górze, w podskoku obie wiszą.
  const foot = (x: number, raised: boolean): void => {
    const y = BODY_Y + 24 - (raised ? 1 : 0);
    buffer.rect(x, y, 6, 4, outline!);
    buffer.rect(x + 1, y, 4, 3, skin!);
    buffer.rect(x + 1, y + 2, 4, 1, shade!);
  };
  foot(BODY_X + 5, pose === 'left');
  foot(BODY_X + 15, pose === 'right');
  return buffer;
}
