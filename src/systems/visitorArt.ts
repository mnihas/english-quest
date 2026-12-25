/**
 * Rysunek Czekusia (W-167): własna postać gry, 26×26 pikseli. Czysty TypeScript bez Phasera;
 * teksturę robi z niego `ui/visitor.ts`.
 */

import { PixelBuffer } from './pixelBuffer';

export const VISITOR_ART_SIZE = 26;

const PALETTE: Readonly<Record<string, number>> = {
  o: 0x3f2631, // obrys
  w: 0xfff6e4, // biel
  r: 0xe2443c, // czapka
  d: 0xa52a35, // cień czapki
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

/** Wiersze z oczami, gdy postać mruga albo drzemie. */
const CLOSED_EYES: Readonly<Record<number, string>> = {
  6: '.......ollbbbbbbsso.......',
};

export function paintVisitor(eyesClosed: boolean): PixelBuffer {
  const buffer = new PixelBuffer(VISITOR_ART_SIZE, VISITOR_ART_SIZE);
  ROWS.forEach((open, y) => {
    const row = eyesClosed ? (CLOSED_EYES[y] ?? open) : open;
    [...row].forEach((pixel, x) => {
      const color = PALETTE[pixel];
      if (color !== undefined) buffer.set(x, y, color);
    });
  });
  return buffer;
}
