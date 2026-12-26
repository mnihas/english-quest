/**
 * Rysunek Czekusia (W-167): własna postać gry, 26×26 pikseli. Czysty TypeScript bez Phasera;
 * teksturę robi z niego `ui/visitor.ts`.
 */

import { PixelBuffer } from './pixelBuffer';

export const VISITOR_ART_SIZE = 26;

/** Czapki Czekusia: czerwoną ma od początku, resztę dostaje za spotkania (W-168). */
export const VISITOR_HATS = ['red', 'blue', 'green', 'purple', 'crown'] as const;
export type VisitorHat = (typeof VISITOR_HATS)[number];

/** Kolor i cień czapki; w koronie to klejnot. */
const HAT_COLORS: Readonly<Record<VisitorHat, readonly [number, number]>> = {
  red: [0xe2443c, 0xa52a35],
  blue: [0x3f8fe0, 0x2a5ba8],
  green: [0x4fb559, 0x2f7d46],
  purple: [0xa064d8, 0x6c3fa0],
  crown: [0xe2443c, 0xa52a35],
};

export const VISITOR_PALETTE: Readonly<Record<string, number>> = {
  o: 0x3f2631, // obrys
  w: 0xfff6e4, // biel
  y: 0xffd166, // złoto
  g: 0xd08a22, // cień złota
  l: 0xd4c8be, // światło
  b: 0xb2a49e, // skóra
  s: 0x88787a, // cień
  e: 0x1a1220, // oczy
};

const ROWS: readonly string[] = [
  '............oo............',
  '.........ooowwooo.........',
  '........orrrrrrrro........',
  '.......ordrrrdrrrdo.......',
  '......owwwwwwwwwwwwo......',
  '.......ollbbbbbbsso.......',
  '.......owebbbbbbweo.......',
  '.......oeebllllbeeo.......',
  '.......ossbllllbsso.......',
  '.......ollllllllsso.......',
  '.......ollbebbebsso.......',
  '......ollsbssssbssso......',
  '.....osllbbbbbbbbssso.....',
  '....olslbbbbbbbbbbsslo....',
  '....ollsbbbbbbbbbbsllo....',
  '....olllsbbbbbbbbslllo....',
  '...olslllsssssssslllsso...',
  '..ollbslllllsllllllsbsso..',
  '..ollbbslllllsllllsbbsso..',
  '..ollbbbssslslslssbbbsso..',
  '..ollbbbbbssssssbbbbbsso..',
  '..obbbbbbbbbbbbbbbbbbsso..',
  '...osssssssssssssssssso...',
  '....ossllllssssllllsso....',
  '.....oooooooooooooooo.....',
  '..........................',
];

/** Górne wiersze z koroną zamiast czapki. */
const CROWN_ROWS: readonly string[] = [
  '..........................',
  '.......oo...oo...oo.......',
  '.......oyo.oyyo.oyo.......',
  '.......oyyoyrryoyyo.......',
  '.......oggyggggyggo.......',
];

/** Oczy: zwykłe, zamknięte (mruga albo śpi) i patrzące w górę (W-179). */
export type VisitorEyes = 'open' | 'closed' | 'up';

/** Wiersze z oczami innymi niż zwykłe. */
const EYE_ROWS: Readonly<Record<VisitorEyes, Readonly<Record<number, string>>>> = {
  open: {},
  closed: { 6: '.......ollbbbbbbsso.......' },
  up: { 6: '.......oeebbbbbbeeo.......', 7: '.......owwbllllbwwo.......' },
};

export function paintVisitor(eyes: VisitorEyes, hat: VisitorHat): PixelBuffer {
  const buffer = new PixelBuffer(VISITOR_ART_SIZE, VISITOR_ART_SIZE);
  const [hatColor, hatShade] = HAT_COLORS[hat];
  const palette: Readonly<Record<string, number>> = { ...VISITOR_PALETTE, r: hatColor, d: hatShade };
  ROWS.forEach((normal, y) => {
    const open = hat === 'crown' ? (CROWN_ROWS[y] ?? normal) : normal;
    const row = EYE_ROWS[eyes][y] ?? open;
    [...row].forEach((pixel, x) => {
      const color = palette[pixel];
      if (color !== undefined) buffer.set(x, y, color);
    });
  });
  return buffer;
}
