import { describe, expect, it } from 'vitest';
import { layoutAchievements } from '../src/systems/achievementsLayout';
import { createRng } from '../src/systems/rng';
import { createEmptySave, loadSave, SAVE_KEY } from '../src/systems/save';
import { hasText } from '../src/systems/texts';
import { VISITOR_DATA, VISITOR_PLACES, createEmptyVisitorSave, meetVisitor } from '../src/systems/visitor';
import {
  DANCE_IDS,
  DANCE_MS,
  DANCE_POSES,
  isDanceTime,
  pickDance,
} from '../src/systems/visitorDance';
import { DANCE_ART_HEIGHT, DANCE_ART_WIDTH, paintDancer } from '../src/systems/visitorDanceArt';
import { paintFind, paintSouvenir, silhouette } from '../src/systems/visitorTrophyArt';
import { FIND_IDS } from '../src/systems/visitorFinds';
import {
  TROPHY_KINDS,
  VISITOR_TROPHIES,
  countTrophies,
  withDance,
} from '../src/systems/visitorTrophies';

describe('zdobycze Czekusia (W-174)', () => {
  it('na początku nie ma żadnej, a wszystkie da się zebrać', () => {
    expect(countTrophies(createEmptyVisitorSave())).toEqual({ n: 0, all: 21 });
    let save = createEmptySave();
    for (let day = 1; day <= 3; day += 1) {
      for (const place of VISITOR_PLACES) {
        const meeting = meetVisitor(save, place, `2027-01-0${String(day)}`);
        // Pamiątka jest tylko za pierwsze spotkanie w tym miejscu.
        expect(meeting.souvenir).toBe(day === 1);
        save = meeting.save;
      }
    }
    expect(countTrophies(save.visitor).n).toBe(11);
    const visitor = DANCE_IDS.reduce(withDance, save.visitor);
    expect(countTrophies(visitor)).toEqual({ n: 14, all: 21 });
    expect(countTrophies({ ...visitor, finds: FIND_IDS })).toEqual({ n: 21, all: 21 });
    expect(withDance(visitor, 'wave')).toBe(visitor);
  });

  it('spotkania sprzed tej funkcji też dają pamiątki, a złe tańce są pomijane', () => {
    const visitor = { lastGift: null, meetings: 1, met: { arena: '2026-12-25' }, dances: ['spin', 'x', 'spin'] };
    const raw = JSON.stringify({ ...createEmptySave(), visitor });
    const save = loadSave({ getItem: (key) => (key === SAVE_KEY ? raw : null), setItem: () => undefined });
    expect(save.visitor.dances).toEqual(['spin']);
    expect(countTrophies(save.visitor).n).toBe(2);
  });

  it('każda zdobycz ma nazwę i opis', () => {
    for (const { kind, id } of VISITOR_TROPHIES) {
      expect(hasText(`trophies.${kind}.${id}.name`)).toBe(true);
      if (kind !== 'hat') expect(hasText(`trophies.${kind}.${id}.about`)).toBe(true);
      if (kind === 'souvenir') expect(hasText(`trophies.${kind}.${id}.how`)).toBe(true);
    }
  });

  it('pamiątki i zguby różnią się od siebie, a niezdobyte są jednym kolorem', () => {
    const looks = [...VISITOR_PLACES.map(paintSouvenir), ...FIND_IDS.map(paintFind)].map((art) =>
      art.data.join(),
    );
    expect(new Set(looks).size).toBe(VISITOR_PLACES.length + FIND_IDS.length);
    const shape = silhouette(paintSouvenir('mine'), 0x112233);
    const at = (8 * shape.width + 8) * 4;
    expect([...shape.data.subarray(at, at + 4)]).toEqual([0x11, 0x22, 0x33, 255]);
    expect(shape.alphaAt(0, 0)).toBe(0);
  });

  it.each([
    [960, { top: 0, right: 0, bottom: 0, left: 0 }],
    [960, { top: 0, right: 47, bottom: 21, left: 47 }],
    [1168, { top: 0, right: 47, bottom: 21, left: 47 }],
  ])('%i px: pola mieszczą się na ekranie i dają się dotknąć', (width, insets) => {
    const l = layoutAchievements(width, 540, insets, { rows: TROPHY_KINDS.length, columns: 7 });
    expect(l.tiles.map((row) => row.length)).toEqual([7, 7, 7, 7]);
    const last = l.tiles[3]![6]!;
    expect(last.x + last.width).toBeLessThanOrEqual(width - insets.right);
    expect(last.y + last.height).toBeLessThan(l.detail.y);
    expect(last.width).toBeGreaterThanOrEqual(80);
  });
});

describe('taniec Czekusia (W-175)', () => {
  it('trwa 4 sekundy i zdarza się tak często, jak mówią dane', () => {
    expect(DANCE_MS).toBe(4000);
    const rng = createRng(5);
    let dances = 0;
    for (let i = 0; i < 6000; i += 1) if (isDanceTime(rng, VISITOR_DATA.danceOneIn)) dances += 1;
    const expected = 6000 / VISITOR_DATA.danceOneIn;
    expect(Math.abs(dances - expected)).toBeLessThan(expected * 0.1);
  });

  it('najpierw pokazuje tańce, których gracz nie widział', () => {
    const rng = createRng(2);
    for (let i = 0; i < 20; i += 1) expect(pickDance(['wave', 'spin'], rng)).toBe('jump');
    const later = new Set(Array.from({ length: 60 }, () => pickDance(DANCE_IDS, rng)));
    expect(later.size).toBe(DANCE_IDS.length);
  });

  it('każda poza wygląda inaczej i mieści się w ramce', () => {
    const looks = DANCE_POSES.map((pose) => paintDancer('red', pose));
    expect(new Set(looks.map((art) => art.data.join())).size).toBe(DANCE_POSES.length);
    for (const art of looks) {
      expect([art.width, art.height]).toEqual([DANCE_ART_WIDTH, DANCE_ART_HEIGHT]);
      expect(art.alphaAt(0, 0)).toBe(0);
    }
  });
});
