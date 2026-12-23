import { describe, expect, it } from 'vitest';
import { fallingStoneX } from '../src/systems/mineLayout';
import { createRng } from '../src/systems/rng';

describe('fallingStoneX (zawalenie stropu, W-94)', () => {
  it.each([960, 1168.6153846153845, 1169.3, 1280, 720.5])(
    'działa dla szerokości ekranu %s, także ułamkowej',
    (width) => {
      const rng = createRng(1);
      for (let index = 0; index < 200; index += 1) {
        const x = fallingStoneX(rng, width);
        expect(Number.isInteger(x)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(16);
        expect(x).toBeLessThanOrEqual(width - 16);
      }
    },
  );
});
