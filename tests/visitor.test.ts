import { describe, expect, it } from 'vitest';
import { createRng } from '../src/systems/rng';
import { SAVE_KEY, createEmptySave, loadSave } from '../src/systems/save';
import {
  VISITOR_DATA,
  VISITOR_JOKES,
  VISITOR_LINE_PLACES,
  PEEK_PLACES,
  isJokeTime,
  isPeekTime,
  isVisitorHere,
  pickVisitorLine,
  meetVisitor,
  meetingsToPrize,
  visitorHat,
} from '../src/systems/visitor';
import { VISITOR_ART_SIZE, VISITOR_HATS, paintVisitor } from '../src/systems/visitorArt';

describe('Czekuś (W-167)', () => {
  it('pojawia się mniej więcej raz na dwa wejścia (W-171)', () => {
    const rng = createRng(7);
    let visits = 0;
    for (let i = 0; i < 6000; i += 1) if (isVisitorHere(rng)) visits += 1;
    expect(visits).toBeGreaterThan(2850);
    expect(visits).toBeLessThan(3150);
  });

  it('w minigrze wygląda tak często, jak mówią dane (W-169)', () => {
    const rng = createRng(3);
    for (const place of PEEK_PLACES) {
      let peeks = 0;
      for (let i = 0; i < 6000; i += 1) if (isPeekTime(rng, place)) peeks += 1;
      const expected = 6000 / VISITOR_DATA.peekOneIn[place];
      expect(Math.abs(peeks - expected)).toBeLessThan(expected * 0.15);
    }
  });

  it('żarty zdarzają się tak często, jak mówią dane (W-176, W-177, W-179–W-182)', () => {
    const rng = createRng(11);
    for (const joke of VISITOR_JOKES) {
      let jokes = 0;
      for (let i = 0; i < 6000; i += 1) if (isJokeTime(rng, joke)) jokes += 1;
      const expected = 6000 / VISITOR_DATA.jokeOneIn[joke];
      expect(Math.abs(jokes - expected)).toBeLessThan(expected * 0.15);
    }
  });

  it('w każdym miejscu ma zdania po polsku i angielsku i nie powtarza ich od razu', () => {
    const rng = createRng(1);
    for (const place of VISITOR_LINE_PLACES) {
      const lines = VISITOR_DATA.lines[place];
      expect(lines.length).toBeGreaterThan(1);
      for (const line of lines) {
        expect(line.en.trim()).not.toBe('');
        expect(line.pl.trim()).not.toBe('');
        for (let i = 0; i < 20; i += 1) expect(pickVisitorLine(place, line, rng)).not.toBe(line);
      }
    }
  });

  it('daje rudę raz dziennie, a spotkanie liczy raz dziennie w każdym miejscu', () => {
    const first = meetVisitor(createEmptySave(), 'map', '2026-12-25');
    expect(first.ore).toBe(5);
    expect(first.save.visitor.meetings).toBe(1);
    const again = meetVisitor(first.save, 'map', '2026-12-25');
    expect(again).toEqual({ save: first.save, ore: 0, coins: 0, prize: null, souvenir: false });
    const arena = meetVisitor(first.save, 'arena', '2026-12-25');
    expect(arena.ore).toBe(0);
    expect(arena.save.visitor.meetings).toBe(2);
    const next = meetVisitor(arena.save, 'map', '2026-12-26');
    expect(next.save.visitor.meetings).toBe(3);
  });

  it('za kolejne spotkania daje każdą nagrodę raz i zmienia czapkę (W-168)', () => {
    let save = createEmptySave();
    expect(visitorHat(save.visitor)).toBe('red');
    expect(meetingsToPrize(save.visitor)).toBe(3);
    const hats: string[] = [];
    for (let day = 1; day <= 25; day += 1) {
      const meeting = meetVisitor(save, 'map', `2027-01-${String(day).padStart(2, '0')}`);
      save = meeting.save;
      if (meeting.prize !== null) {
        hats.push(meeting.prize.hat);
        expect(visitorHat(save.visitor)).toBe(meeting.prize.hat);
      }
    }
    expect(hats).toEqual(['blue', 'green', 'purple', 'crown']);
    expect(meetingsToPrize(save.visitor)).toBeNull();
    const sum = (key: 'ore' | 'coins'): number =>
      VISITOR_DATA.prizes.reduce((total, prize) => total + prize[key], 0);
    expect(save.mine.ore).toBe(25 * VISITOR_DATA.giftOre + sum('ore'));
    expect(save.coins).toBe(sum('coins'));
  });

  it('stary zapis bez Czekusia i zła data wczytują się bez utraty postępu', () => {
    const load = (visitor: unknown): ReturnType<typeof loadSave> => {
      const raw = JSON.stringify({ ...createEmptySave(), coins: 12, visitor });
      return loadSave({ getItem: (key) => (key === SAVE_KEY ? raw : null), setItem: () => undefined });
    };
    expect(load(undefined)).toMatchObject({ coins: 12, visitor: { lastGift: null, meetings: 0, met: {} } });
    expect(load({ meetings: -2, met: { map: 'x', arena: '2026-12-25', inne: '2026-12-25' } }).visitor).toEqual({
      lastGift: null,
      meetings: 0,
      met: { arena: '2026-12-25' },
      dances: [],
      finds: [],
      dug: 0,
      meal: { day: null, bites: 0, wish: null, eaten: [] },
    });
    expect(load({ lastGift: 'wczoraj' }).visitor.lastGift).toBeNull();
    expect(load({ lastGift: '2026-12-25' }).visitor.lastGift).toBe('2026-12-25');
  });

  it('rysunek mieści się w ramce, a każde oczy wyglądają inaczej', () => {
    const open = paintVisitor('open', 'red');
    expect([open.width, open.height]).toEqual([VISITOR_ART_SIZE, VISITOR_ART_SIZE]);
    expect(open.alphaAt(0, 0)).toBe(0);
    expect(open.alphaAt(13, 13)).toBe(255);
    const looks = (['open', 'closed', 'up'] as const).map((eyes) => paintVisitor(eyes, 'red').data.join());
    expect(new Set(looks).size).toBe(3);
  });

  it('każda czapka wygląda inaczej', () => {
    const looks = VISITOR_HATS.map((hat) => paintVisitor('open', hat).data.join());
    expect(new Set(looks).size).toBe(VISITOR_HATS.length);
  });
});
