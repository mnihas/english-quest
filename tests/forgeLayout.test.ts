import { describe, expect, it } from 'vitest';
import { createForgeRound } from '../src/systems/forge';
import { sentenceWords } from '../src/systems/forgeData';
import {
  TILE_HEIGHT,
  layoutForgeFrame,
  layoutForgeTiles,
  layoutIron,
} from '../src/systems/forgeLayout';
import { FORGE_DATA, FORGE_SENTENCES } from '../src/systems/gameData';
import { createRng } from '../src/systems/rng';

const SCREENS = [
  { width: 960, insets: { top: 0, right: 0, bottom: 0, left: 0 } },
  { width: 1168.6, insets: { top: 0, right: 47, bottom: 21, left: 47 } },
  { width: 1280, insets: { top: 0, right: 0, bottom: 0, left: 0 } },
];

describe('układ kuźni (UI.md 5.7)', () => {
  it.each(SCREENS)('płytki każdego zdania mieszczą się na ekranie $width', ({ width, insets }) => {
    const frame = layoutForgeFrame(width, 540, insets);
    const problems: string[] = [];
    for (const sentence of FORGE_SENTENCES) {
      const round = createForgeRound(sentence, FORGE_DATA.qualities[2]!, 0, createRng(7));
      const labels = round.tiles.map((tile) => tile.label);
      const { tiles } = layoutForgeTiles(labels, frame.centerX, frame.top);
      tiles.forEach((tile, index) => {
        const inside =
          tile.x >= frame.left &&
          tile.x + tile.width <= frame.right &&
          tile.y + tile.height <= 540 - insets.bottom + 21;
        if (!inside) problems.push(`${sentence.id}: „${labels[index]!}” poza ekranem`);
        if (tile.width < 44 || tile.height < 44) problems.push(`${sentence.id}: za mała płytka`);
        for (const other of tiles.slice(index + 1)) {
          const apart =
            tile.x + tile.width <= other.x ||
            other.x + other.width <= tile.x ||
            tile.y + TILE_HEIGHT <= other.y ||
            other.y + TILE_HEIGHT <= tile.y;
          if (!apart) problems.push(`${sentence.id}: płytki na siebie nachodzą`);
        }
      });
    }
    expect(problems).toEqual([]);
  });

  it('całe zdanie i kreski mieszczą się na żelazie, litery mają co najmniej 20 px', () => {
    const problems: string[] = [];
    for (const sentence of FORGE_SENTENCES) {
      const words = sentenceWords(sentence.en);
      for (let done = 0; done <= words.length; done += 1) {
        const layout = layoutIron(words.slice(0, done), words.length, 480);
        const last = [...layout.words, ...layout.slots].at(-1)!;
        if (last.x + last.width > 480 + 270) problems.push(`${sentence.id}: ${String(done)} słów`);
        if (layout.fontSize < 20) problems.push(`${sentence.id}: za małe litery`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('na wysokim ekranie album i wynik są na środku, a kucie zostaje przy tle', () => {
    const frame = layoutForgeFrame(960, 720, { top: 0, right: 0, bottom: 0, left: 0 });
    expect(frame.middleTop).toBe(90);
    expect(frame.top).toBe(0);
  });
});
