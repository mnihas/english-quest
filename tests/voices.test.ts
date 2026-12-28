import { beforeEach, describe, expect, it } from 'vitest';
import rawEnemies from '../src/data/enemies.json';
import rawManifest from '../public/assets/voices/voices.json';
import { parseEnemies, stripAudioTags } from '../src/systems/enemies';
import {
  POTATO_CARDS,
  POTATO_DATA,
  cardVoiceFile,
  potatoVoiceFile,
  type PotatoLineGroup,
} from '../src/systems/potatoes';
import { createRng } from '../src/systems/rng';
import { resetSettings, setEnemyCryLang, setEnemyLineLang } from '../src/systems/settings';
import { VISITOR_DATA, VISITOR_LINE_PLACES, visitorVoiceFile } from '../src/systems/visitor';
import type { EnemiesData } from '../src/systems/types';
import type { EnemyVoiceLine } from '../src/systems/voices';
import {
  buildEnemyCryLines,
  buildEnemyHitLines,
  buildEnemyTauntLines,
  buildEnemyVoiceLines,
  createEnemyVoiceMemory,
  emptyVoiceManifest,
  loadVoiceManifest,
  parseVoiceManifest,
  pickEnemyTauntLine,
  pickEnemyVoiceLine,
  pickVoiceLine,
  voiceFileFor,
} from '../src/systems/voices';

const enemies = parseEnemies(rawEnemies as unknown as EnemiesData);
const manifest = parseVoiceManifest(rawManifest as unknown);

beforeEach(() => {
  resetSettings();
});

/** Wszystkie MP3 z katalogu nagrań — import `?url` wywali się, gdy pliku brak. */
const audioFiles = import.meta.glob('../public/assets/voices/**/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Manifest z jednym okrzykiem i jedną kwestią po polsku. */
function sampleManifest(): unknown {
  return {
    version: 1,
    lines: {
      'slime/cry-1': {
        enemy: 'slime',
        file: 'slime/cry-1.mp3',
        lang: 'en',
        text: '[excited] Squish!',
      },
      'slime/hit-1': {
        enemy: 'slime',
        file: 'slime/hit-1.mp3',
        lang: 'pl',
        text: '[sad] Auć!',
      },
    },
  };
}

describe('manifest voices.json', () => {
  it('ma wpis i plik dla każdej dotychczasowej kwestii (okrzyk EN, kwestia PL, przechwałka PL)', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      const legacyLines = [
        ...buildEnemyCryLines(enemy, 'en'),
        ...buildEnemyHitLines(enemy, 'pl'),
        ...buildEnemyTauntLines(enemy, 'pl'),
      ];
      for (const line of legacyLines) {
        const file = voiceFileFor(manifest, line);
        if (file === null) {
          problems.push(`${line.key}: brak wpisu w manifeście`);
          continue;
        }
        if (audioFiles[`../public/assets/voices/${file}`] === undefined) {
          problems.push(`${line.key}: brak pliku ${file}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('ma wpis i plik także dla nowych wersji językowych (okrzyk PL, kwestia EN, przechwałka EN) (W-79)', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      const newLines = [
        ...buildEnemyCryLines(enemy, 'pl'),
        ...buildEnemyHitLines(enemy, 'en'),
        ...buildEnemyTauntLines(enemy, 'en'),
      ];
      for (const line of newLines) {
        const file = voiceFileFor(manifest, line);
        if (file === null) {
          problems.push(`${line.key}: brak wpisu w manifeście`);
          continue;
        }
        if (audioFiles[`../public/assets/voices/${file}`] === undefined) {
          problems.push(`${line.key}: brak pliku ${file}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('ma nagranie każdego zdania Czekusia po angielsku i polsku (W-170)', () => {
    const missing: string[] = [];
    for (const place of VISITOR_LINE_PLACES) {
      for (const line of VISITOR_DATA.lines[place]) {
        for (const lang of ['en', 'pl'] as const) {
          const file = visitorVoiceFile(place, line, lang);
          const key = file.replace(/\.mp3$/, '');
          const recorded = (rawManifest.lines as Record<string, { text: string }>)[key]?.text;
          if (
            voiceFileFor(manifest, { key, lang }) !== file ||
            audioFiles[`../public/assets/voices/${file}`] === undefined ||
            recorded !== line[lang]
          ) {
            missing.push(key);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('ma nagranie każdej kwestii magicznych ziemniaków (W-205)', () => {
    const { potatoes, won, again, replies } = POTATO_DATA;
    const wanted = (['en', 'pl'] as const).flatMap((lang) => [
      ...potatoes.map(({ id, hello }) => [potatoVoiceFile(id, lang), hello[lang]] as const),
      ...Object.entries({ won, again, replies }).flatMap(([group, lines]) =>
        lines.map((line, index) => [potatoVoiceFile(group as PotatoLineGroup, lang, index), line[lang]] as const),
      ),
    ]);
    const cards = POTATO_CARDS.map(({ id, card }) => [cardVoiceFile(id), card.en] as const);
    const lines = rawManifest.lines as Record<string, { text: string }>;
    const missing = [...wanted, ...cards].filter(
      ([file, line]) =>
        lines[file.replace(/\.mp3$/, '')]?.text !== line ||
        audioFiles[`../public/assets/voices/${file}`] === undefined,
    );
    expect(missing).toEqual([]);
  });

  it('wpisy manifestu znają tylko istniejące postacie i właściwy język', () => {
    const ids = new Set([...enemies.map((enemy) => enemy.id), 'visitor', 'potato']);
    const problems: string[] = [];
    for (const [key, entry] of manifest.entries) {
      if (!ids.has(entry.enemy)) problems.push(`${key}: nieznany wróg "${entry.enemy}"`);
      if (!key.startsWith(`${entry.enemy}/`)) problems.push(`${key}: klucz nie pasuje do wroga`);
      if (entry.lang !== 'en' && entry.lang !== 'pl') problems.push(`${key}: zły język`);
      if (!/\.mp3$/.test(entry.file)) problems.push(`${key}: plik nie jest MP3`);
    }
    expect(problems).toEqual([]);
  });
});

describe('parseVoiceManifest', () => {
  it('czyta wpisy nagrań', () => {
    const parsed = parseVoiceManifest(sampleManifest());
    expect(parsed.entries.size).toBe(2);
    expect(parsed.entries.get('slime/cry-1')).toEqual({
      enemy: 'slime',
      file: 'slime/cry-1.mp3',
      lang: 'en',
    });
  });

  it('odrzuca manifest bez listy nagrań', () => {
    expect(() => parseVoiceManifest(null)).toThrow(/nie obiekt/);
    expect(() => parseVoiceManifest({ version: 1 })).toThrow(/lines/);
  });

  it('odrzuca wpis bez pliku albo z nieznanym językiem', () => {
    expect(() =>
      parseVoiceManifest({ lines: { 'x/cry-1': { enemy: 'x', lang: 'en' } } }),
    ).toThrow(/file/);
    expect(() =>
      parseVoiceManifest({
        lines: { 'x/cry-1': { enemy: 'x', file: 'x/cry-1.mp3', lang: 'de' } },
      }),
    ).toThrow(/język/);
  });

  it('emptyVoiceManifest nie ma żadnych wpisów', () => {
    expect(emptyVoiceManifest().entries.size).toBe(0);
  });
});

describe('loadVoiceManifest', () => {
  it('zwraca pusty manifest, gdy odpowiedź jest błędem', async () => {
    const fetcher = (() =>
      Promise.resolve({ ok: false, json: () => Promise.resolve({}) })) as unknown as typeof fetch;
    expect((await loadVoiceManifest('voices.json', fetcher)).entries.size).toBe(0);
  });

  it('zwraca pusty manifest, gdy sieć zawiedzie', async () => {
    const fetcher = (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    expect((await loadVoiceManifest('voices.json', fetcher)).entries.size).toBe(0);
  });

  it('czyta poprawny manifest z odpowiedzi', async () => {
    const fetcher = (() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve(sampleManifest()),
      })) as unknown as typeof fetch;
    const parsed = await loadVoiceManifest('voices.json', fetcher);
    expect(parsed.entries.get('slime/hit-1')?.file).toBe('slime/hit-1.mp3');
  });
});

describe('buildEnemyVoiceLines', () => {
  const slime = enemies.find((enemy) => enemy.id === 'slime')!;

  it('domyślnie (polski) łączy polskie okrzyki i polskie kwestie po trafieniu, bez tagów', () => {
    resetSettings();
    const lines = buildEnemyVoiceLines(slime);
    expect(lines).toHaveLength(slime.cries.pl!.length + slime.hitLines.pl!.length);

    const cry = lines[0]!;
    expect(cry.key).toBe('slime/cry-pl-1');
    expect(cry.kind).toBe('cry');
    expect(cry.lang).toBe('pl');
    expect(cry.text).toBe('Plask!');
    expect(cry.translation).toBeNull();

    const hit = lines.find((line) => line.key === 'slime/hit-1')!;
    expect(hit.kind).toBe('hit');
    expect(hit.lang).toBe('pl');
    expect(hit.text).toBe('Pękłem ze zdziwienia! Auć, mój kształt!');
    expect(hit.translation).toBeNull();
  });

  it('po angielsku bierze angielskie okrzyki (z polskim tłumaczeniem) i angielskie kwestie', () => {
    const lines = buildEnemyVoiceLines(slime, 'en', 'en');

    const cry = lines[0]!;
    expect(cry.key).toBe('slime/cry-1');
    expect(cry.lang).toBe('en');
    expect(cry.text).toBe('Squish!');
    expect(cry.translation).toBe('Plask!');

    const hit = lines.find((line) => line.key === 'slime/hit-en-1')!;
    expect(hit.kind).toBe('hit');
    expect(hit.lang).toBe('en');
    expect(hit.text).toBe(stripAudioTags(slime.hitLines.en![0]!));
    expect(hit.translation).toBe(stripAudioTags(slime.hitLines.pl![0]!));
  });

  it('każda kwestia ma unikalny klucz', () => {
    for (const enemy of enemies) {
      for (const cryLang of ['pl', 'en'] as const) {
        for (const lineLang of ['pl', 'en'] as const) {
          const keys = buildEnemyVoiceLines(enemy, cryLang, lineLang).map((line) => line.key);
          expect(new Set(keys).size).toBe(keys.length);
        }
      }
    }
  });
});

describe('buildEnemyTauntLines', () => {
  it('każdy wróg ma 8 polskich przechwałek z kluczami taunt-1…taunt-8, bez tagów', () => {
    for (const enemy of enemies) {
      const lines = buildEnemyTauntLines(enemy, 'pl');
      expect(lines).toHaveLength(8);
      expect(lines.map((line) => line.key)).toEqual(
        Array.from({ length: 8 }, (_, index) => `${enemy.id}/taunt-${String(index + 1)}`),
      );
      for (const line of lines) {
        expect(line.kind).toBe('taunt');
        expect(line.lang).toBe('pl');
        expect(line.translation).toBeNull();
        expect(line.text.startsWith('[')).toBe(false);
        expect(line.text.length).toBeGreaterThan(0);
      }
    }
  });

  it('każdy wróg ma 8 angielskich przechwałek z kluczami taunt-en-1…taunt-en-8 i polskim tłumaczeniem', () => {
    for (const enemy of enemies) {
      const lines = buildEnemyTauntLines(enemy, 'en');
      expect(lines).toHaveLength(8);
      expect(lines.map((line) => line.key)).toEqual(
        Array.from({ length: 8 }, (_, index) => `${enemy.id}/taunt-en-${String(index + 1)}`),
      );
      for (const line of lines) {
        expect(line.kind).toBe('taunt');
        expect(line.lang).toBe('en');
        expect(line.translation).not.toBeNull();
        expect(line.translation!.length).toBeGreaterThan(0);
        expect(line.text.startsWith('[')).toBe(false);
      }
    }
  });

  it('losowanie przechwałki nie powtarza poprzedniej i jest powtarzalne z ziarnem', () => {
    const slime = enemies.find((enemy) => enemy.id === 'slime')!;
    const lines = buildEnemyTauntLines(slime, 'pl');
    for (let seed = 1; seed <= 50; seed += 1) {
      const picked = pickVoiceLine(createRng(seed), lines, 'slime/taunt-3');
      expect(picked.key).not.toBe('slime/taunt-3');
      expect(picked.kind).toBe('taunt');
    }
    expect(pickVoiceLine(createRng(42), lines)).toEqual(pickVoiceLine(createRng(42), lines));
  });
});

describe('voiceFileFor', () => {
  const slime = enemies.find((enemy) => enemy.id === 'slime')!;
  const lines = buildEnemyVoiceLines(slime, 'en', 'pl');

  it('zwraca plik z manifestu', () => {
    const cry = lines[0]!;
    expect(voiceFileFor(manifest, cry)).toBe('slime/cry-1.mp3');
  });

  it('bez wpisu w manifeście zwraca null (fallback do mowy)', () => {
    expect(voiceFileFor(emptyVoiceManifest(), lines[0]!)).toBeNull();
  });

  it('nie podstawia pliku w innym języku niż kwestia', () => {
    const cry = lines[0]!;
    const wrongLang = parseVoiceManifest({
      lines: { 'slime/cry-1': { enemy: 'slime', file: 'slime/cry-1.mp3', lang: 'pl' } },
    });
    expect(voiceFileFor(wrongLang, cry)).toBeNull();
  });
});

describe('pamięć kwestii wroga (W-77)', () => {
  it('ta sama przechwałka nie pada dwa razy z rzędu, także od pudła do tury wroga', () => {
    for (const enemy of enemies) {
      const taunts = buildEnemyTauntLines(enemy);
      for (let seed = 1; seed <= 50; seed += 1) {
        const memory = createEnemyVoiceMemory();
        const rng = createRng(seed);
        // Najpierw pudło przy karcie, potem tura wroga — wspólna pamięć.
        const afterWrong = pickEnemyTauntLine(memory, rng, enemy);
        const inEnemyTurn = pickEnemyTauntLine(memory, rng, enemy);
        expect(taunts.map((taunt) => taunt.key)).toContain(afterWrong.key);
        expect(taunts.map((taunt) => taunt.key)).toContain(inEnemyTurn.key);
        expect(afterWrong.kind).toBe('taunt');
        expect(inEnemyTurn.key).not.toBe(afterWrong.key);
        expect(memory.lastKey).toBe(inEnemyTurn.key);
      }
    }
  });
});

describe('język wrogów w ustawieniach (W-79)', () => {
  const langPairs = [
    ['pl', 'pl'],
    ['pl', 'en'],
    ['en', 'pl'],
    ['en', 'en'],
  ] as const;

  for (const [cryLang, lineLang] of langPairs) {
    it(`okrzyki „${cryLang}” i kwestie „${lineLang}” — żaden wróg nie mówi w innym języku`, () => {
      setEnemyCryLang(cryLang);
      setEnemyLineLang(lineLang);

      const problems: string[] = [];
      for (const enemy of enemies) {
        for (let seed = 1; seed <= 30; seed += 1) {
          const memory = createEnemyVoiceMemory();
          const rng = createRng(seed);

          const afterHit = pickEnemyVoiceLine(memory, rng, enemy);
          const expectedLang = afterHit.kind === 'cry' ? cryLang : lineLang;
          if (afterHit.lang !== expectedLang) {
            problems.push(`${enemy.id}: ${afterHit.kind} po trafieniu ma język ${afterHit.lang} zamiast ${expectedLang}`);
          }
          if (afterHit.text.startsWith('[') || afterHit.text.includes('[')) {
            problems.push(`${enemy.id}: kwestia z tagiem emocji „${afterHit.text}”`);
          }
          if (afterHit.lang === 'pl' && afterHit.translation !== null) {
            problems.push(`${enemy.id}: polska kwestia ma tłumaczenie`);
          }
          if (afterHit.lang === 'en' && (afterHit.translation === null || afterHit.translation.trim() === '')) {
            problems.push(`${enemy.id}: angielska kwestia bez polskiego tłumaczenia`);
          }
          const expectedTexts =
            afterHit.kind === 'cry'
              ? afterHit.lang === 'pl'
                ? enemy.cries.pl!
                : enemy.cries.en!.map(stripAudioTags)
              : afterHit.lang === 'pl'
                ? enemy.hitLines.pl!.map(stripAudioTags)
                : enemy.hitLines.en!.map(stripAudioTags);
          if (!expectedTexts.includes(afterHit.text)) {
            problems.push(`${enemy.id}: ${afterHit.kind} „${afterHit.text}” nie należy do danych w języku ${afterHit.lang}`);
          }
          if (afterHit.key !== `${enemy.id}/${expectedKey(afterHit)}`) {
            problems.push(`${enemy.id}: zły klucz ${afterHit.key} dla ${afterHit.kind}/${afterHit.lang}`);
          }

          const taunt = pickEnemyTauntLine(memory, rng, enemy);
          if (taunt.kind !== 'taunt' || taunt.lang !== lineLang) {
            problems.push(`${enemy.id}: przechwałka ma ${taunt.lang} zamiast ${lineLang}`);
          }
          if (taunt.lang === 'pl' && taunt.translation !== null) {
            problems.push(`${enemy.id}: polska przechwałka ma tłumaczenie`);
          }
          if (taunt.lang === 'en' && (taunt.translation === null || taunt.translation.trim() === '')) {
            problems.push(`${enemy.id}: angielska przechwałka bez polskiego tłumaczenia`);
          }
          const tauntTexts = lineLang === 'pl'
            ? enemy.tauntLines.pl!.map(stripAudioTags)
            : enemy.tauntLines.en!.map(stripAudioTags);
          if (!tauntTexts.includes(taunt.text)) {
            problems.push(`${enemy.id}: przechwałka „${taunt.text}” nie należy do danych w języku ${taunt.lang}`);
          }
        }
      }
      expect(problems).toEqual([]);
    });
  }
});

/** Początek klucza nagrania zgodny z rodzajem i językiem kwestii. */
function expectedKey(line: EnemyVoiceLine): string {
  if (line.kind === 'cry') return line.lang === 'pl' ? `cry-pl-${keyNumber(line.key)}` : `cry-${keyNumber(line.key)}`;
  if (line.kind === 'hit') return line.lang === 'pl' ? `hit-${keyNumber(line.key)}` : `hit-en-${keyNumber(line.key)}`;
  return line.lang === 'pl' ? `taunt-${keyNumber(line.key)}` : `taunt-en-${keyNumber(line.key)}`;
}

function keyNumber(key: string): string {
  const match = /(\d+)$/.exec(key);
  return match?.[1] ?? '?';
}

describe('pickVoiceLine', () => {
  const lines: EnemyVoiceLine[] = [
    { key: 'a', kind: 'cry', lang: 'en', text: 'One!', translation: 'Raz!' },
    { key: 'b', kind: 'cry', lang: 'en', text: 'Two!', translation: 'Dwa!' },
    { key: 'c', kind: 'hit', lang: 'pl', text: 'Trzy!', translation: null },
  ];

  it('losuje kwestię z listy', () => {
    expect(lines).toContain(pickVoiceLine(createRng(7), lines));
  });

  it('nie powtarza kwestii dwa razy z rzędu', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      expect(pickVoiceLine(createRng(seed), lines, 'b').key).not.toBe('b');
    }
  });

  it('przy jednej kwestii zwraca ją, choćby była powtórką', () => {
    expect(pickVoiceLine(createRng(1), [lines[0]!], 'a').key).toBe('a');
  });

  it('przy tym samym ziarnie daje tę samą kwestię', () => {
    expect(pickVoiceLine(createRng(42), lines)).toBe(pickVoiceLine(createRng(42), lines));
  });

  it('bez kwestii rzuca czytelny błąd', () => {
    expect(() => pickVoiceLine(createRng(1), [])).toThrow(RangeError);
  });
});
