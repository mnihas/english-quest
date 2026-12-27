import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/systems/gameData';
import { GAME_SCENES, placeOfScene } from '../src/systems/gameScenes';
import {
  AGAIN_MS,
  IDLE_MS,
  PLAY_LOG_DAYS,
  PlayLog,
  SESSION_GAP_MS,
  emptyCounts,
  parsePlayLog,
} from '../src/systems/playLog';
import { lastDays, reportText, summarize } from '../src/systems/playReport';
import { resetProgress } from '../src/systems/save';

const TODAY = '2026-12-27';

function setup() {
  const stored = new Map<string, string>();
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  };
  const clock = { now: new Date(2026, 11, 27, 16, 0).getTime() };
  const open = (): PlayLog => new PlayLog(() => storage, () => clock.now);
  const log = open();
  /** Gra przez tyle sekund, tyknięcie co sekundę. */
  const play = (place: string | null, seconds: number): void => {
    for (let index = 0; index < seconds; index += 1) {
      clock.now += 1000;
      log.tick(place);
    }
  };
  const counts = (place: string) => log.days()[TODAY]?.[place] ?? emptyCounts();
  return { stored, storage, clock, log, open, play, counts };
}

describe('licznik gry (W-192)', () => {
  it('liczy czas tylko w minutę po dotknięciu i tylko w grze', () => {
    const { log, play, counts } = setup();
    log.tick('mine');
    play('mine', 5);
    expect(counts('mine').ms).toBe(0);
    log.touch();
    play('mine', 200);
    expect(counts('mine').ms).toBe(IDLE_MS);
    log.touch();
    play(null, 10);
    play('arena', 10);
    expect(counts('arena').ms).toBe(10_000);
    expect(counts('mine').ms).toBe(IDLE_MS);
  });

  it('nie dolicza czasu, w którym telefon spał', () => {
    const { clock, log, counts } = setup();
    log.tick('mine');
    log.touch();
    clock.now += 40_000;
    log.tick('mine');
    expect(counts('mine').ms).toBe(0);
  });

  it('pierwszy wybór: raz po włączeniu i znów po długiej przerwie', () => {
    const { clock, log, counts } = setup();
    log.touch();
    log.chosen('forge');
    log.touch();
    log.chosen('mine');
    expect([counts('forge').first, counts('mine').first]).toEqual([1, 0]);
    clock.now += SESSION_GAP_MS + 1;
    log.touch();
    log.chosen('mine');
    expect(counts('mine').first).toBe(1);
  });

  it('kłódka się liczy, a lekcja z kłódki nie jest pierwszym wyborem', () => {
    const { log, counts } = setup();
    log.lockTapped('bazaar');
    log.sentToLesson();
    log.chosen('school');
    expect(counts('bazaar').locked).toBe(1);
    expect(counts('school').first).toBe(0);
  });

  it('„jeszcze raz” tylko w tej samej grze, wkrótce po skończonej rozgrywce', () => {
    const { clock, log, counts } = setup();
    log.started('mine');
    log.started('mine');
    expect(counts('mine')).toMatchObject({ starts: 2, ends: 0, again: 0 });
    log.ended('mine');
    log.ended('mine');
    log.started('mine');
    expect(counts('mine')).toMatchObject({ starts: 3, ends: 1, again: 1 });
    log.ended('mine');
    log.started('arena');
    log.started('mine');
    expect(counts('mine').again).toBe(1);
    log.ended('mine');
    clock.now += AGAIN_MS + 1;
    log.started('mine');
    expect(counts('mine').again).toBe(1);
  });

  it('otwarte miejsce liczy się raz dziennie', () => {
    const { log, counts } = setup();
    log.opened(['arena', 'school']);
    log.opened(['arena', 'mine']);
    expect(['arena', 'school', 'mine'].map((place) => counts(place).open)).toEqual([1, 1, 1]);
  });

  it('zostaje po ponownym włączeniu i po „Zacznij od nowa”', () => {
    const { storage, log, open } = setup();
    log.started('mine');
    resetProgress(storage);
    expect(open().days()[TODAY]?.mine?.starts).toBe(1);
  });

  it('pomija uszkodzony zapis i trzyma najwyżej 60 dni', () => {
    for (const raw of [null, 'x', '[]', '{"version":9,"days":{}}', '{"version":1,"days":[]}']) {
      expect(parsePlayLog(raw)).toEqual({});
    }
    const days = Object.fromEntries(
      lastDays(PLAY_LOG_DAYS + 5, new Date(2026, 11, 27)).map((date) => [date, { mine: { ms: 5 } }]),
    );
    const raw = JSON.stringify({
      version: 1,
      days: { ...days, zle: {}, [TODAY]: { mine: { ms: -1, first: 'a', starts: 2 }, obca: { ms: 1 } } },
    });
    const parsed = parsePlayLog(raw);
    expect(Object.keys(parsed)).toHaveLength(PLAY_LOG_DAYS);
    expect(parsed[TODAY]).toEqual({ mine: { ...emptyCounts(), starts: 2 } });
  });

  it('działa bez magazynu i z pełnym magazynem', () => {
    const full = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    for (const storage of [null, full]) {
      const log = new PlayLog(() => storage);
      expect(() => log.started('mine')).not.toThrow();
    }
  });

  it('każda gra z mapy ma scenę, a mapa i „Postępy” nie są grą', () => {
    for (const { id } of GAMES) expect(placeOfScene(GAME_SCENES[id]!)).toBe(id);
    expect([placeOfScene('Menu'), placeOfScene('Stats')]).toEqual([null, null]);
  });
});

describe('raport (W-193)', () => {
  const days = {
    '2026-12-01': { arena: { ...emptyCounts(), ms: 600_000 } },
    '2026-12-20': { arena: { ...emptyCounts(), ms: 60_000 } },
    '2026-12-21': { mine: { ...emptyCounts(), ms: 120_000, starts: 3, ends: 1 } },
    [TODAY]: { mine: { ...emptyCounts(), ms: 180_000, starts: 1, ends: 2 } },
  };
  const now = new Date(2026, 11, 27, 20);

  it('sumuje dni razem z dzisiejszym, najdłużej grane na górze', () => {
    const week = summarize(days, lastDays(7, now));
    expect(week).toHaveLength(GAMES.length);
    expect(week[0]).toMatchObject({ place: 'mine', ms: 300_000, starts: 4, dropped: 1 });
    expect(week.find(({ place }) => place === 'arena')?.ms).toBe(0);
    expect(summarize(days, lastDays(30, now))[0]).toMatchObject({ place: 'arena', ms: 660_000 });
  });

  it('tekst do skopiowania ma obie tabele i minuty dzień po dniu', () => {
    const report = reportText(days, now);
    expect(report).toContain('Kopalnia | 5 | 0 | 4 | 0 | 1 | 0 | 0');
    expect(report).toContain('Arena | 11 |');
    expect(report).toContain('2026-12-21: Kopalnia 2');
    expect(report).not.toContain('{n}');
  });
});
