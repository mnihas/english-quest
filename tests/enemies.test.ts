import { describe, expect, it } from 'vitest';
import rawEnemies from '../src/data/enemies.json';
import {
  AUDIO_TAGS,
  MAX_ENEMY_HP,
  MAX_HIT_LINE_LENGTH,
  MAX_TAUNT_LINE_LENGTH,
  MIN_ENEMY_HP,
  TAUNT_LINE_COUNT,
  parseEnemies,
  pickEnemyCry,
  pickEnemyHitLine,
  stripAudioTags,
} from '../src/systems/enemies';
import { createRng } from '../src/systems/rng';
import type { EnemiesData, Enemy } from '../src/systems/types';

const enemiesData = rawEnemies as unknown as EnemiesData;
const enemies = parseEnemies(enemiesData);

/** Osiem poprawnych przechwałek do minimalnego wroga w testach. */
const TAUNT_LINES_PL = [
  '[confident] Ha! Jestem mistrzem!',
  '[happy] Udało się!',
  '[excited] Ale mi wyszło!',
  '[laughing] Ha, ha, trafiłem!',
  '[confident] Jestem najlepszy!',
  '[happy] Kolejny cios w cel!',
  '[excited] To dopiero początek!',
  '[laughing] Nikt mnie nie dogoni!',
];

/** Osiem angielskich przechwałek do minimalnego wroga w testach (te same tagi co PL). */
const TAUNT_LINES_EN = [
  '[confident] Ha! I am the best!',
  '[happy] I did it!',
  '[excited] What a great shot!',
  '[laughing] Ha, ha, I got you!',
  '[confident] I am the greatest!',
  '[happy] Another hit on target!',
  '[excited] This is just the beginning!',
  '[laughing] Nobody can catch me!',
];

/** Angielska wersja pojedynczej kwestii PL do testów. */
const HIT_LINES_EN = ['[sad] Ouch!'];

/** Minimalny poprawny wróg do testów sprawdzania danych. */
function rawEnemy(id: string, hp: number, name = id): Enemy {
  return {
    id,
    name,
    sprite: 'kenney-tiny-dungeon/Tiles/tile_0108.png',
    hp,
    voiceId: 'multi_male_test_v3_uranus_bigtts',
    voicePitch: 1,
    voiceRate: 1,
    cries: ['[happy] Ugh!'],
    criesPl: ['Ugh!'],
    voice: 'female' as const,
    hitLinesPl: ['[sad] Auć!'],
    hitLinesEn: HIT_LINES_EN,
    tauntLinesPl: TAUNT_LINES_PL,
    tauntLinesEn: TAUNT_LINES_EN,
    actions: [{ type: 'attack' as const, value: 1 }],
  };
}

/** Wszystkie grafiki z paczki — import `?url` wywali się, gdy pliku brak. */
const sprites = import.meta.glob('../public/assets/kenney-tiny-dungeon/Tiles/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

describe('enemies.json', () => {
  it('ma 6 wrogów z unikalnym id', () => {
    expect(enemies).toHaveLength(6);
    expect(new Set(enemies.map((enemy) => enemy.id)).size).toBe(6);
  });

  it('każdy wróg ma nazwę po polsku i grafikę z paczki', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (enemy.name.trim() === '') problems.push(`${enemy.id}: pusta nazwa`);
      if (!enemy.sprite.startsWith('kenney-tiny-dungeon/Tiles/tile_')) {
        problems.push(`${enemy.id}: grafika nie z paczki Tiny Dungeon (${enemy.sprite})`);
      }
      if (sprites[`../public/assets/${enemy.sprite}`] === undefined) {
        problems.push(`${enemy.id}: brak pliku ${enemy.sprite}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('życie rośnie od 1 do 6, razem 25, i mieści się w zakresie', () => {
    const hp = enemies.map((enemy) => enemy.hp);

    expect(hp[0]).toBe(MIN_ENEMY_HP);
    expect(hp[hp.length - 1]).toBe(MAX_ENEMY_HP);
    expect(hp).toEqual([1, 3, 4, 5, 6, 6]);
    expect(hp.reduce((sum, value) => sum + value, 0)).toBe(25);
    for (let i = 1; i < hp.length; i += 1) {
      expect(hp[i]!).toBeGreaterThanOrEqual(hp[i - 1]!);
    }
    for (const value of hp) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(MIN_ENEMY_HP);
      expect(value).toBeLessThanOrEqual(MAX_ENEMY_HP);
    }
  });

  it('każdy wróg ma 5 krótkich okrzyków po angielsku', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (enemy.cries.length !== 5) {
        problems.push(`${enemy.id}: ${String(enemy.cries.length)} okrzyków zamiast 5`);
      }
      for (const cry of enemy.cries) {
        if (cry.trim() === '') problems.push(`${enemy.id}: pusty okrzyk`);
        // Litery spoza ASCII zdradzają polski tekst zamiast angielskiego.
        if (!/^[\x20-\x7e]+$/.test(cry)) {
          problems.push(`${enemy.id}: okrzyk "${cry}" nie jest po angielsku`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('każdy wróg ma polskie tłumaczenie każdego okrzyku', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (enemy.criesPl.length !== enemy.cries.length) {
        problems.push(
          `${enemy.id}: ${String(enemy.criesPl.length)} tłumaczeń na ${String(enemy.cries.length)} okrzyków`,
        );
      }
      for (const translation of enemy.criesPl) {
        if (translation.trim() === '') problems.push(`${enemy.id}: puste tłumaczenie okrzyku`);
        if (translation.includes('\n')) problems.push(`${enemy.id}: tłumaczenie w kilku liniach`);
        if (translation.trimStart().startsWith('[')) {
          problems.push(`${enemy.id}: tag w tłumaczeniu okrzyku "${translation}"`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('każdy wróg ma 8 polskich kwestii po trafieniu, krótkich i różnych', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (enemy.hitLinesPl.length !== 8) {
        problems.push(`${enemy.id}: ${String(enemy.hitLinesPl.length)} kwestii zamiast 8`);
      }
      const seen = new Set<string>();
      for (const line of enemy.hitLinesPl) {
        if (line.trim() === '') problems.push(`${enemy.id}: pusta kwestia`);
        const text = stripAudioTags(line);
        if (text.length > MAX_HIT_LINE_LENGTH) {
          problems.push(`${enemy.id}: "${text}" ma ${String(text.length)} znaków`);
        }
        if (line.includes('\n')) problems.push(`${enemy.id}: kwestia w kilku liniach`);
        if (seen.has(line)) problems.push(`${enemy.id}: powtórzona kwestia "${line}"`);
        seen.add(line);
      }
    }
    expect(problems).toEqual([]);
  });

  it('każdy wróg ma 8 polskich przechwałek, krótkich i różnych', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (enemy.tauntLinesPl.length !== TAUNT_LINE_COUNT) {
        problems.push(`${enemy.id}: ${String(enemy.tauntLinesPl.length)} przechwałek zamiast ${String(TAUNT_LINE_COUNT)}`);
      }
      const seen = new Set<string>();
      for (const line of enemy.tauntLinesPl) {
        if (line.trim() === '') problems.push(`${enemy.id}: pusta przechwałka`);
        const text = stripAudioTags(line);
        if (text.length > MAX_TAUNT_LINE_LENGTH) {
          problems.push(`${enemy.id}: "${text}" ma ${String(text.length)} znaków`);
        }
        if (line.includes('\n')) problems.push(`${enemy.id}: przechwałka w kilku liniach`);
        if (seen.has(line)) problems.push(`${enemy.id}: powtórzona przechwałka "${line}"`);
        seen.add(line);
      }
    }
    expect(problems).toEqual([]);
  });

  it('każdy wróg ma 8 angielskich kwestii i 8 angielskich przechwałek z tymi samymi tagami co polskie (W-79)', () => {
    const problems: string[] = [];
    const firstTag = (line: string): string => {
      const match = /^\[([^\]]+)\]/.exec(line);
      return match?.[1] ?? '';
    };
    for (const enemy of enemies) {
      for (const [name, enLines, plLines] of [
        ['hitLinesEn', enemy.hitLinesEn, enemy.hitLinesPl],
        ['tauntLinesEn', enemy.tauntLinesEn, enemy.tauntLinesPl],
      ] as const) {
        if (enLines.length !== plLines.length) {
          problems.push(`${enemy.id}: ${name} ma ${String(enLines.length)} zamiast ${String(plLines.length)}`);
        }
        enLines.forEach((line, index) => {
          if (!/^[\x20-\x7e]+$/.test(line)) {
            problems.push(`${enemy.id}: ${name} \"${line}\" nie jest po angielsku`);
          }
          if (firstTag(line) !== firstTag(plLines[index] ?? '')) {
            problems.push(`${enemy.id}: ${name} nr ${String(index + 1)} ma inny tag niż PL`);
          }
        });
      }
    }
    expect(problems).toEqual([]);
  });

  it('każda kwestia ma na początku tag emocji, który Seed-TTS 3.0 zna', () => {
    const known = AUDIO_TAGS as readonly string[];
    const problems: string[] = [];
    for (const enemy of enemies) {
      for (const line of [
        ...enemy.cries,
        ...enemy.hitLinesPl,
        ...enemy.hitLinesEn,
        ...enemy.tauntLinesPl,
        ...enemy.tauntLinesEn,
      ]) {
        const match = /^\[([^\]]+)\]\s*\S/.exec(line);
        if (match === null) {
          problems.push(`${enemy.id}: "${line}" bez tagu na początku`);
          continue;
        }
        const tag = match[1]!;
        if (!known.includes(tag)) problems.push(`${enemy.id}: nieznany tag "${tag}"`);
        if (stripAudioTags(line) === '') problems.push(`${enemy.id}: "${line}" bez tekstu`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('stripAudioTags zostawia tylko tekst do pokazania dziecku', () => {
    expect(stripAudioTags('[sad] Auć!')).toBe('Auć!');
    expect(stripAudioTags('[sad] [quiet] Auć!')).toBe('Auć!');
    expect(stripAudioTags('Auć!')).toBe('Auć!');
  });

  it('każdy wróg ma własny głos Seed-TTS (voiceId)', () => {
    const problems: string[] = [];
    const voices = new Set<string>();
    for (const enemy of enemies) {
      if (!enemy.voiceId.startsWith('multi_')) {
        problems.push(`${enemy.id}: "${enemy.voiceId}" nie jest głosem wielojęzycznym (multi_*)`);
      }
      if (voices.has(enemy.voiceId)) {
        problems.push(`${enemy.id}: głos "${enemy.voiceId}" już zajęty przez innego wroga`);
      }
      voices.add(enemy.voiceId);
    }
    expect(problems).toEqual([]);
    expect(voices.size).toBe(enemies.length);
  });

  it('każdy wróg ma głos męski albo żeński, oba są w użyciu', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (enemy.voice !== 'male' && enemy.voice !== 'female') {
        problems.push(`${enemy.id}: zły głos "${String(enemy.voice)}"`);
      }
    }
    expect(problems).toEqual([]);
    expect(enemies.some((enemy) => enemy.voice === 'male')).toBe(true);
    expect(enemies.some((enemy) => enemy.voice === 'female')).toBe(true);
  });

  it('małe potwory mówią piskliwie i szybko, troll grubo i wolno', () => {
    const byId = (id: string) => enemies.find((enemy) => enemy.id === id)!;

    const troll = byId('troll');
    expect(troll.voicePitch).toBeLessThanOrEqual(0.5);
    expect(troll.voiceRate).toBeLessThanOrEqual(0.6);
    // Troll jest najgrubszym i najwolniejszym w całej paczce.
    for (const enemy of enemies) {
      expect(troll.voicePitch).toBeLessThanOrEqual(enemy.voicePitch);
      expect(troll.voiceRate).toBeLessThanOrEqual(enemy.voiceRate);
    }

    expect(byId('slime').voicePitch).toBeGreaterThanOrEqual(1.5);
    expect(byId('bat').voicePitch).toBeGreaterThanOrEqual(1.5);
    // Mniejsze potwory mówią szybciej niż normalnie — lokalne głosy
    // reagują na tempo, a prawie nie reagują na wysokość.
    expect(byId('slime').voiceRate).toBeGreaterThan(1);
    expect(byId('bat').voiceRate).toBeGreaterThan(byId('slime').voiceRate);
    expect(byId('slime').voiceRate).toBeLessThanOrEqual(1.35);
    expect(byId('bat').voiceRate).toBeLessThanOrEqual(1.35);
  });

  it('każdy wróg ma listę akcji z poprawnymi typami i wartościami', () => {
    const allowed = ['attack', 'block', 'strong'];
    const problems: string[] = [];
    for (const enemy of enemies) {
      if (enemy.actions.length === 0) {
        problems.push(`${enemy.id}: pusta lista akcji`);
        continue;
      }
      for (const action of enemy.actions) {
        if (!allowed.includes(action.type)) {
          problems.push(`${enemy.id}: zły typ akcji "${String(action.type)}"`);
        }
        if (!Number.isInteger(action.value) || action.value <= 0) {
          problems.push(`${enemy.id}: zła wartość akcji ${String(action.value)}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('parseEnemies', () => {
  it('odrzuca pustą listę', () => {
    expect(() => parseEnemies({ version: 1, enemies: [] })).toThrow(RangeError);
  });

  it('odrzuca powtórzone id', () => {
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [rawEnemy('slime', 1, 'Śluz'), rawEnemy('slime', 2, 'Śluz 2')],
      }),
    ).toThrow(/powtórzone id/);
  });

  it('odrzuca życie spoza 1–6', () => {
    expect(() => parseEnemies({ version: 1, enemies: [rawEnemy('x', 0)] })).toThrow(
      /złe życie/,
    );
    expect(() => parseEnemies({ version: 1, enemies: [rawEnemy('x', 7)] })).toThrow(
      /złe życie/,
    );
  });

  it('odrzuca wpis bez nazwy albo grafiki', () => {
    expect(() => parseEnemies({ version: 1, enemies: [rawEnemy('x', 1, ' ')] })).toThrow(
      /nie ma nazwy/,
    );
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...rawEnemy('x', 1), sprite: '' }],
      }),
    ).toThrow(/nie ma grafiki/);
  });

  it('odrzuca zły głos i brak okrzyków', () => {
    const base = {
      id: 'x',
      name: 'X',
      sprite: 'a.png',
      hp: 1,
      voiceId: 'multi_male_test_v3_uranus_bigtts',
      voicePitch: 1,
      voiceRate: 1,
      criesPl: ['Ugh!'],
      hitLinesPl: ['[sad] Auć!'],
      hitLinesEn: HIT_LINES_EN,
      tauntLinesPl: TAUNT_LINES_PL,
      tauntLinesEn: TAUNT_LINES_EN,
      voice: 'female' as const,
      actions: [{ type: 'attack' as const, value: 1 }],
    };

    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, voicePitch: 3, cries: ['[happy] Ugh!'] }] }),
    ).toThrow(/voicePitch/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, voiceRate: 0.1, cries: ['[happy] Ugh!'] }] }),
    ).toThrow(/voiceRate/);
    expect(() => parseEnemies({ version: 1, enemies: [{ ...base, cries: [] }] })).toThrow(/cries/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, cries: ['  '] }] }),
    ).toThrow(/zły okrzyk/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, cries: ['Ugh!'] }] }),
    ).toThrow(/brak tagu emocji/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, cries: ['[over the moon] Ugh!'] }] }),
    ).toThrow(/nieznany tag/);
  });

  it('odrzuca brak, pustą albo za długą polską kwestię', () => {
    const base = {
      id: 'x',
      name: 'X',
      sprite: 'a.png',
      hp: 1,
      voiceId: 'multi_male_test_v3_uranus_bigtts',
      voicePitch: 1,
      voiceRate: 1,
      cries: ['[happy] Ugh!'],
      criesPl: ['Ugh!'],
      voice: 'female' as const,
      actions: [{ type: 'attack' as const, value: 1 }],
    };

    expect(() => parseEnemies({ version: 1, enemies: [{ ...base } as unknown as Enemy] })).toThrow(
      /hitLinesPl/,
    );
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, hitLinesPl: [' '], tauntLinesPl: TAUNT_LINES_PL } as unknown as Enemy],
      }),
    ).toThrow(/złą kwestię/);
    // Długość liczy się bez tagu, więc sam tag nie ratuje za długiego zdania.
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [
          { ...base, hitLinesPl: [`[sad] ${'x'.repeat(51)}`], tauntLinesPl: TAUNT_LINES_PL } as unknown as Enemy,
        ],
      }),
    ).toThrow(/za długą kwestię/);
  });

  it('odrzuca przechwałki, których nie jest dokładnie 8, albo są złe', () => {
    const base = rawEnemy('x', 1);

    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, tauntLinesPl: [] }],
      }),
    ).toThrow(/tauntLinesPl/);
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, tauntLinesPl: TAUNT_LINES_PL.slice(0, 7) }],
      }),
    ).toThrow(/tauntLinesPl/);
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, tauntLinesPl: [...TAUNT_LINES_PL, '[happy] Jeszcze jedna!'] }],
      }),
    ).toThrow(/tauntLinesPl/);
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, tauntLinesPl: ['Ha!', ...TAUNT_LINES_PL.slice(1)] }],
      }),
    ).toThrow(/brak tagu emocji/);
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, tauntLinesPl: [`[sad] ${'x'.repeat(61)}`, ...TAUNT_LINES_PL.slice(1)] }],
      }),
    ).toThrow(/za długą przechwałkę/);
  });

  it('odrzuca nieznaną płeć głosu', () => {
    const base = {
      id: 'x',
      name: 'X',
      sprite: 'a.png',
      hp: 1,
      voiceId: 'multi_male_test_v3_uranus_bigtts',
      voicePitch: 1,
      voiceRate: 1,
      cries: ['[happy] Ugh!'],
      criesPl: ['Ugh!'],
      hitLinesPl: ['[sad] Auć!'],
      hitLinesEn: HIT_LINES_EN,
      tauntLinesPl: TAUNT_LINES_PL,
      tauntLinesEn: TAUNT_LINES_EN,
      actions: [{ type: 'attack' as const, value: 1 }],
    };

    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, voice: 'robot' as unknown as 'male' }],
      }),
    ).toThrow(/zły głos/);
  });

  it('odrzuca tłumaczenia okrzyków niezgodne z cries', () => {
    const base = {
      id: 'x',
      name: 'X',
      sprite: 'a.png',
      hp: 1,
      voiceId: 'multi_male_test_v3_uranus_bigtts',
      voicePitch: 1,
      voiceRate: 1,
      cries: ['[happy] Ugh!'],
      hitLinesPl: ['[sad] Auć!'],
      hitLinesEn: HIT_LINES_EN,
      tauntLinesPl: TAUNT_LINES_PL,
      tauntLinesEn: TAUNT_LINES_EN,
      voice: 'female' as const,
      actions: [{ type: 'attack' as const, value: 1 }],
    };

    expect(() => parseEnemies({ version: 1, enemies: [{ ...base } as unknown as Enemy] })).toThrow(
      /criesPl/,
    );
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, criesPl: ['Raz!', 'Dwa!'] }],
      }),
    ).toThrow(/criesPl/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, criesPl: [' '] }] }),
    ).toThrow(/puste tłumaczenie/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, criesPl: ['[sad] Ugh!'] }] }),
    ).toThrow(/tag w tłumaczeniu/);
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, criesPl: ['x'.repeat(61)] }],
      }),
    ).toThrow(/za długie tłumaczenie/);
  });

  it('odrzuca angielskie kwestie, kiedy nie zgadzają się z polskimi (W-79)', () => {
    const base = rawEnemy('x', 1);

    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, hitLinesEn: HIT_LINES_EN.slice(0, 0) }] }),
    ).toThrow(/hitLinesEn/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, hitLinesEn: ['[happy] Wrong tag!'] }] }),
    ).toThrow(/tagi emocji/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, hitLinesEn: [`[sad] ${'x'.repeat(51)}`] }] }),
    ).toThrow(/za długą angielską kwestię/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...base, tauntLinesEn: TAUNT_LINES_EN.slice(1) }] }),
    ).toThrow(/tauntLinesEn/);
    expect(() =>
      parseEnemies({
        version: 1,
        enemies: [{ ...base, tauntLinesEn: ['[happy] Zły tag!', ...TAUNT_LINES_EN.slice(1)] }],
      }),
    ).toThrow(/tagi emocji/);
  });

  it('odrzuca wroga bez akcji albo z niepoprawną akcją', () => {
    const badType = [{ type: 'dance', value: 1 }] as unknown as Enemy['actions'];
    const badValue = [{ type: 'attack', value: 0 }] as unknown as Enemy['actions'];

    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...rawEnemy('x', 1), actions: [] }] }),
    ).toThrow(/nie ma listy akcji/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...rawEnemy('x', 1), actions: badType }] }),
    ).toThrow(/typ akcji/);
    expect(() =>
      parseEnemies({ version: 1, enemies: [{ ...rawEnemy('x', 1), actions: badValue }] }),
    ).toThrow(/wartość akcji/);
  });
});

describe('pickEnemyCry', () => {
  it('losuje okrzyk z listy wroga i powtarza go przy tym samym ziarnie', () => {
    const enemy = {
      id: 'x',
      name: 'X',
      sprite: 'a.png',
      hp: 1,
      voiceId: 'multi_male_test_v3_uranus_bigtts',
      voicePitch: 1,
      voiceRate: 1,
      cries: ['One!', 'Two!', 'Three!'],
      criesPl: ['Raz!', 'Dwa!', 'Trzy!'],
      hitLinesPl: ['Raz!'],
      hitLinesEn: ['[sad] One!'],
      tauntLinesPl: TAUNT_LINES_PL,
      tauntLinesEn: TAUNT_LINES_EN,
      voice: 'female' as const,
      actions: [{ type: 'attack' as const, value: 1 }],
    };
    const first = pickEnemyCry(createRng(42), enemy);
    const second = pickEnemyCry(createRng(42), enemy);

    expect(enemy.cries).toContain(first);
    expect(first).toBe(second);
  });
});

describe('pickEnemyHitLine', () => {
  const enemy: Enemy = {
    id: 'x',
    name: 'X',
    sprite: 'a.png',
    hp: 1,
    voiceId: 'multi_male_test_v3_uranus_bigtts',
    voicePitch: 1,
    voiceRate: 1,
    cries: ['Ugh!'],
    criesPl: ['Ugh!'],
    hitLinesPl: ['Raz!', 'Dwa!', 'Trzy!'],
    hitLinesEn: ['[sad] One!', '[sad] Two!', '[sad] Three!'],
    tauntLinesPl: TAUNT_LINES_PL,
    tauntLinesEn: TAUNT_LINES_EN,
    voice: 'male' as const,
    actions: [{ type: 'attack' as const, value: 1 }],
  };

  it('losuje kwestię z listy wroga', () => {
    expect(enemy.hitLinesPl).toContain(pickEnemyHitLine(createRng(7), enemy));
  });

  it('nie powtarza kwestii podanej jako ostatnia', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      expect(pickEnemyHitLine(createRng(seed), enemy, 'Dwa!')).not.toBe('Dwa!');
    }
  });

  it('przy jednej kwestii zwraca ją, choćby była powtórką', () => {
    const single = { ...enemy, hitLinesPl: ['Auć!'] };
    expect(pickEnemyHitLine(createRng(1), single, 'Auć!')).toBe('Auć!');
  });

  it('przy tym samym ziarnie daje tę samą kwestię', () => {
    const first = pickEnemyHitLine(createRng(42), enemy);
    const second = pickEnemyHitLine(createRng(42), enemy);
    expect(first).toBe(second);
  });
});
