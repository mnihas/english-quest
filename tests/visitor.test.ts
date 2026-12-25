import { describe, expect, it } from 'vitest';
import { createRng } from '../src/systems/rng';
import { SAVE_KEY, createEmptySave, loadSave } from '../src/systems/save';
import {
  VISITOR_DATA,
  VISITOR_PLACES,
  isVisitorHere,
  pickVisitorLine,
  takeVisitorGift,
} from '../src/systems/visitor';
import { VISITOR_ART_SIZE, paintVisitor } from '../src/systems/visitorArt';

describe('Czekuś (W-167)', () => {
  it('pojawia się mniej więcej raz na sześć wejść', () => {
    const rng = createRng(7);
    let visits = 0;
    for (let i = 0; i < 6000; i += 1) if (isVisitorHere(rng)) visits += 1;
    expect(visits).toBeGreaterThan(850);
    expect(visits).toBeLessThan(1150);
  });

  it('w każdym miejscu ma zdania po polsku i angielsku i nie powtarza ich od razu', () => {
    const rng = createRng(1);
    for (const place of VISITOR_PLACES) {
      const lines = VISITOR_DATA.lines[place];
      expect(lines.length).toBeGreaterThan(1);
      for (const line of lines) {
        expect(line.en.trim()).not.toBe('');
        expect(line.pl.trim()).not.toBe('');
        for (let i = 0; i < 20; i += 1) expect(pickVisitorLine(place, line, rng)).not.toBe(line);
      }
    }
  });

  it('daje rudę raz dziennie', () => {
    const first = takeVisitorGift(createEmptySave(), '2026-12-25');
    expect(first.ore).toBe(5);
    expect(first.save.mine.ore).toBe(5);
    const again = takeVisitorGift(first.save, '2026-12-25');
    expect(again.ore).toBe(0);
    expect(again.save).toBe(first.save);
    expect(takeVisitorGift(first.save, '2026-12-26').save.mine.ore).toBe(10);
  });

  it('stary zapis bez Czekusia i zła data wczytują się bez utraty postępu', () => {
    const load = (visitor: unknown): ReturnType<typeof loadSave> => {
      const raw = JSON.stringify({ ...createEmptySave(), coins: 12, visitor });
      return loadSave({ getItem: (key) => (key === SAVE_KEY ? raw : null), setItem: () => undefined });
    };
    expect(load(undefined)).toMatchObject({ coins: 12, visitor: { lastGift: null } });
    expect(load({ lastGift: 'wczoraj' }).visitor.lastGift).toBeNull();
    expect(load({ lastGift: '2026-12-25' }).visitor.lastGift).toBe('2026-12-25');
  });

  it('rysunek mieści się w ramce, a zamknięte oczy zmieniają obrazek', () => {
    const open = paintVisitor(false);
    expect([open.width, open.height]).toEqual([VISITOR_ART_SIZE, VISITOR_ART_SIZE]);
    expect(open.alphaAt(0, 0)).toBe(0);
    expect(open.alphaAt(13, 13)).toBe(255);
    expect(paintVisitor(true).data).not.toEqual(open.data);
  });
});
