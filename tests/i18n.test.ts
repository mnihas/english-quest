import { beforeEach, describe, expect, it } from 'vitest';
import rawDeck from '../src/data/deck.json';
import rawEffects from '../src/data/effects.json';
import rawEnemies from '../src/data/enemies.json';
import rawTexts from '../src/data/texts.json';
import { cardName, cardText, enemyName, factionInstanceName } from '../src/systems/cardText';
import {
  DEFAULT_LANG,
  SUPPORTED_LANGS,
  isSupportedLang,
  localizedList,
  localizedText,
  nextLang,
} from '../src/systems/i18n';
import {
  resetSettings,
  setCardLang,
  setUiLang,
} from '../src/systems/settings';
import { hasText, text } from '../src/systems/texts';
import type { DeckData, EffectsData, EnemiesData, TextsData } from '../src/systems/types';

const textsData = rawTexts as unknown as TextsData;
const deckData = rawDeck as unknown as DeckData;
const enemiesData = rawEnemies as unknown as EnemiesData;
const effectsData = rawEffects as unknown as EffectsData;

const TEXTS = textsData.texts;
const LANGS = SUPPORTED_LANGS;

/** Wszystkie języki, w których musi istnieć tłumaczenie (W-92). */
function missingLangs(map: unknown): string[] {
  if (typeof map !== 'object' || map === null) return [...LANGS];
  const record = map as Record<string, unknown>;
  return LANGS.filter((lang) => {
    const value = record[lang];
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.length === 0;
    return true;
  });
}

describe('lista języków (W-92)', () => {
  it('ma polski i angielski, domyślny jest polski', () => {
    expect(LANGS).toContain('pl');
    expect(LANGS).toContain('en');
    expect(DEFAULT_LANG).toBe('pl');
  });

  it('rozpoznaje tylko obsługiwane kody języków', () => {
    for (const lang of LANGS) expect(isSupportedLang(lang)).toBe(true);
    expect(isSupportedLang('de')).toBe(false);
    expect(isSupportedLang(null)).toBe(false);
  });

  it('nextLang przechodzi przez wszystkie języki z listy i wraca na początek', () => {
    let current = DEFAULT_LANG;
    const seen = new Set<string>();
    for (let i = 0; i < LANGS.length; i += 1) {
      seen.add(current);
      current = nextLang(current);
    }
    expect([...seen].sort()).toEqual([...LANGS].sort());
    expect(current).toBe(DEFAULT_LANG);
  });
});

describe('kompletność tłumaczeń (W-92)', () => {
  it('każdy napis interfejsu ma wersję w każdym języku', () => {
    const problems: string[] = [];
    for (const [key, value] of Object.entries(TEXTS)) {
      for (const lang of missingLangs(value)) {
        problems.push(`${key}: brak języka ${lang}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('wszystkie wersje tego samego napisu mają te same miejsca {…}', () => {
    const placeholders = (value: string): string[] =>
      [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]!).sort();
    const problems: string[] = [];
    for (const [key, value] of Object.entries(TEXTS)) {
      const texts = LANGS.map((lang) => value[lang]);
      if (texts.some((entry) => entry === undefined)) continue;
      const expected = placeholders(texts[0]!);
      for (const lang of LANGS) {
        const actual = placeholders(value[lang]!);
        if (actual.join(',') !== expected.join(',')) {
          problems.push(`${key}.${lang}: miejsca ${actual.join(',')} zamiast ${expected.join(',')}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('każda karta ma nazwę w każdym języku', () => {
    const problems: string[] = [];
    for (const card of deckData.cards) {
      for (const lang of missingLangs(card.name)) {
        problems.push(`${card.id}: brak nazwy ${lang}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('każdy wróg ma nazwę i wszystkie listy kwestii w każdym języku', () => {
    const problems: string[] = [];
    for (const enemy of enemiesData.enemies) {
      for (const lang of missingLangs(enemy.name)) {
        problems.push(`${enemy.id}: brak nazwy ${lang}`);
      }
      for (const [field, value] of [
        ['cries', enemy.cries],
        ['hitLines', enemy.hitLines],
        ['tauntLines', enemy.tauntLines],
      ] as const) {
        for (const lang of missingLangs(value)) {
          problems.push(`${enemy.id}: brak ${field}.${lang}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('napisy efektów (dymki komiksowe) mają wersję w każdym języku', () => {
    const problems: string[] = [];
    for (const lang of missingLangs(effectsData.comicWords)) {
      problems.push(`comicWords: brak języka ${lang}`);
    }
    expect(problems).toEqual([]);
  });

  it('dane nie mają już starych pól z końcówką języka', () => {
    const problems: string[] = [];
    const check = (label: string, record: object): void => {
      for (const key of Object.keys(record)) {
        if (/Pl$|En$|\.en$/.test(key)) problems.push(`${label}: stare pole ${key}`);
      }
    };
    for (const [key, value] of Object.entries(TEXTS)) {
      // `lang.en` to nazwa języka (nowy klucz), a nie stara wersja `…​.en`.
      if (key.endsWith('.en') && key.slice(0, -3) in TEXTS) {
        problems.push(`texts.json: stary klucz ${key}`);
      }
      check(`texts.${key}`, value);
    }
    for (const card of deckData.cards) check(`karta ${card.id}`, card);
    for (const enemy of enemiesData.enemies) check(`wróg ${enemy.id}`, enemy);
    expect(problems).toEqual([]);
  });
});

describe('brak tłumaczenia pokazuje polski tekst (W-92)', () => {
  beforeEach(() => {
    resetSettings(null);
  });

  it('localizedText i localizedList wracają do polskiego', () => {
    expect(localizedText({ pl: 'Polski' }, 'en')).toBe('Polski');
    expect(localizedText({ pl: 'Polski', en: 'English' }, 'en')).toBe('English');
    expect(localizedList({ pl: ['Raz'], en: [] }, 'en')).toEqual([]);
    expect(localizedList({ pl: ['Raz'] }, 'en')).toEqual(['Raz']);
  });

  it('nazwa karty i wroga bez wersji EN zostaje po polsku', () => {
    setCardLang('en');
    expect(cardName({ name: { pl: 'Nazwa' } })).toBe('Nazwa');
    expect(enemyName({ name: { pl: 'Śluz' } })).toBe('Śluz');
  });

  it('text() bez wersji EN zwraca polski tekst, nieznany klucz zostaje kluczem', () => {
    setUiLang('en');
    expect(text('battle.won')).toBe('You win!');
    expect(text('nie.ma.takiego')).toBe('nie.ma.takiego');
    expect(hasText('app.title')).toBe(true);
    expect(hasText('boot.tap')).toBe(false);
  });
});

describe('język gry i język kart osobno (W-93)', () => {
  beforeEach(() => {
    resetSettings(null);
  });

  it('domyślnie cały interfejs jest po polsku', () => {
    expect(text('menu.play')).toBe('Graj');
    expect(text('battle.won')).toBe('Wygrana!');
    expect(text('settings.title')).toBe('Ustawienia');
  });

  it('po zmianie uiLang na en interfejs jest po angielsku', () => {
    setUiLang('en');
    expect(text('menu.play')).toBe('Play');
    expect(text('battle.won')).toBe('You win!');
    expect(text('settings.title')).toBe('Settings');
    expect(text('battle.enemiesLeft', { n: 3 })).toBe('To defeat: 3');
    expect(text('tutorial.card')).toBe('Tap a card to see the word');
  });

  it('cardLang zostaje osobno: polskie karty przy angielskim interfejsie', () => {
    setUiLang('en');
    setCardLang('pl');
    expect(text('battle.won')).toBe('You win!');
    expect(cardText('faction.kowale')).toBe('Kowale');
    expect(factionInstanceName('kowale')).toBe('Kowalem');

    setCardLang('en');
    expect(cardText('faction.kowale')).toBe('Smiths');
    expect(factionInstanceName('kowale')).toBe('Smiths');
  });
});

describe('długość angielskich napisów (W-93)', () => {
  it('najdłuższe napisy EN mieszczą się w miejscach na 960×540', () => {
    // Krótkie napisy na przyciskach i paskach nie mogą się rozciągnąć ponad ekran.
    const maxLength: Record<string, number> = {
      'battle.exitTitle': 40,
      'battle.exitBody': 30,
      'battle.reward': 40,
      'battle.rewardHint': 32,
      'battle.enemiesLeft': 20,
      'settings.title': 20,
      'settings.uiLang': 20,
      'settings.bubbles': 20,
      'settings.cryLang': 20,
      'settings.lineLang': 20,
      'settings.cardLang': 24,
    };
    for (const [key, limit] of Object.entries(maxLength)) {
      const value = TEXTS[key]?.en ?? '';
      expect(value.length, `${key}: "${value}"`).toBeLessThanOrEqual(limit);
    }
    // Żaden pojedynczy wiersz EN nie jest dłuższy niż 80 znaków (szerokość 960 px).
    // Strony samouczka kopalni mają 30 px w polu 680 px i są sprawdzane osobno
    // w tests/mineTutorial.test.ts (najwyżej 2 linie po zawinięciu do 56 znaków).
    for (const [key, value] of Object.entries(TEXTS)) {
      if (/^mine\.tutorial\.page\d+$/.test(key)) continue;
      const en = value.en ?? '';
      for (const line of en.split('\n')) {
        expect(line.length, `${key}: "${line}"`).toBeLessThanOrEqual(80);
      }
    }
  });
});
