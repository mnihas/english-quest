/**
 * Nagrania głosów wrogów i Czekusia (manifest `public/assets/voices/voices.json`).
 *
 * Manifest tworzy `scripts/generate-voices.mjs`. Klucz wpisu to
 * `<wróg>/cry-<numer>` / `<wróg>/cry-pl-<numer>` (okrzyk EN / PL),
 * `<wróg>/hit-<numer>` / `<wróg>/hit-en-<numer>` (kwestia PL / EN)
 * albo `<wróg>/taunt-<numer>` / `<wróg>/taunt-en-<numer>` (przechwałka PL / EN);
 * wartość podaje plik MP3 i język. Kluczami Czekusia zajmuje się `visitorVoiceFile`.
 *
 * Moduł jest czysty (bez Phasera): sprawdza manifest, składa listę kwestii
 * wroga razem z tłumaczeniem i losuje następną. Scena walki tylko odtwarza
 * wybrany plik albo — gdy wpisu brak — czyta kwestię przez Web Speech API.
 */

import { stripAudioTags } from './enemies';
import { DEFAULT_LANG, SUPPORTED_LANGS, localizedList, type Lang } from './i18n';
import type { Rng } from './rng';
import { getSettings } from './settings';
import type { Enemy } from './types';

/** Rodzaje kwestii: okrzyk po angielsku, kwestia po trafieniu i przechwałka po udanym ciosie. */
export type VoiceLineKind = 'cry' | 'hit' | 'taunt';

/** Języki nagrań w manifeście (kody z `SUPPORTED_LANGS`). */
export type VoiceLineLang = Lang;

/** Jeden wpis manifestu — jeden plik MP3. */
export interface VoiceManifestEntry {
  readonly enemy: string;
  readonly file: string;
  readonly lang: VoiceLineLang;
}

/** Sprawdzony manifest: klucz (`slime/cry-1`) → wpis. */
export interface VoiceManifest {
  readonly entries: ReadonlyMap<string, VoiceManifestEntry>;
}

/**
 * Jedna kwestia wroga gotowa do pokazania i odtworzenia.
 * `translation` jest wypełnione tylko dla angielskich okrzyków.
 */
export interface EnemyVoiceLine {
  readonly key: string;
  readonly kind: VoiceLineKind;
  readonly lang: VoiceLineLang;
  /** Tekst dla dziecka — już bez tagów emocji. */
  readonly text: string;
  /** Polskie tłumaczenie okrzyku albo `null` (kwestie PL go nie potrzebują). */
  readonly translation: string | null;
}

/** Dozwolone języki wpisu manifestu. */
const LANGS: readonly VoiceLineLang[] = SUPPORTED_LANGS;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Sprawdza manifest z `voices.json`.
 * Rzuca `RangeError` z czytelnym komunikatem przy złym formacie — gra łapie
 * błąd przy pobieraniu i po prostu wraca do mowy przeglądarki.
 */
export function parseVoiceManifest(raw: unknown): VoiceManifest {
  if (!isRecord(raw)) {
    throw new RangeError('voices: manifest to nie obiekt');
  }
  if (!isRecord(raw.lines)) {
    throw new RangeError('voices: manifest nie ma listy nagrań (lines)');
  }

  const entries = new Map<string, VoiceManifestEntry>();
  for (const [key, value] of Object.entries(raw.lines)) {
    if (key.trim() === '') {
      throw new RangeError('voices: pusty klucz nagrania');
    }
    if (!isRecord(value)) {
      throw new RangeError(`voices: wpis "${key}" to nie obiekt`);
    }
    const { enemy, file, lang } = value;
    if (typeof enemy !== 'string' || enemy.trim() === '') {
      throw new RangeError(`voices: wpis "${key}" nie ma wroga (enemy)`);
    }
    if (typeof file !== 'string' || file.trim() === '') {
      throw new RangeError(`voices: wpis "${key}" nie ma pliku (file)`);
    }
    if (typeof lang !== 'string' || !(LANGS as readonly string[]).includes(lang)) {
      throw new RangeError(`voices: wpis "${key}" ma zły język "${String(lang)}"`);
    }
    entries.set(key, { enemy, file, lang: lang as VoiceLineLang });
  }

  return { entries };
}

/** Pusty manifest — używany, gdy pliku nie ma albo jest nieczytelny. */
export function emptyVoiceManifest(): VoiceManifest {
  return { entries: new Map() };
}

/**
 * Pobiera manifest nagrań. Błąd sieci albo zły format nie wywala gry —
 * zwracamy wtedy pusty manifest i wróg mówi głosem przeglądarki.
 */
export async function loadVoiceManifest(
  url: string,
  fetcher: typeof fetch = fetch,
): Promise<VoiceManifest> {
  try {
    const response = await fetcher(url);
    if (!response.ok) return emptyVoiceManifest();
    return parseVoiceManifest((await response.json()) as unknown);
  } catch {
    return emptyVoiceManifest();
  }
}

/** Manifest pobieramy raz na sesję — kolejne walki korzystają z tej samej odpowiedzi. */
let manifestRequest: Promise<VoiceManifest> | null = null;

export function getVoiceManifest(url: string): Promise<VoiceManifest> {
  manifestRequest ??= loadVoiceManifest(url);
  return manifestRequest;
}

/** Czyści zapamiętany manifest (testy; gra pobiera go tylko raz). */
export function resetVoiceManifestCache(): void {
  manifestRequest = null;
}

/**
 * Klucz nagrania w manifeście. Stare nazwy plików zostają (W-92, W-93):
 * okrzyk PL = `cry-pl-N`, okrzyk EN = `cry-N`, kwestia PL = `hit-N`,
 * kwestia EN = `hit-en-N`, przechwałka PL = `taunt-N`, EN = `taunt-en-N`.
 */
function legacyKeyPrefix(kind: VoiceLineKind, lang: VoiceLineLang): string {
  if (kind === 'cry') {
    if (lang === 'pl') return 'cry-pl';
    if (lang === 'en') return 'cry';
    return `cry-${lang}`;
  }
  if (kind === 'hit') {
    if (lang === 'pl') return 'hit';
    if (lang === 'en') return 'hit-en';
    return `hit-${lang}`;
  }
  if (lang === 'pl') return 'taunt';
  if (lang === 'en') return 'taunt-en';
  return `taunt-${lang}`;
}

/** Polskie (domyślne) tłumaczenie kwestii o tym samym numerze, bez tagów. */
function translationFor(enemy: Enemy, field: 'cries' | 'hitLines' | 'tauntLines', index: number): string | null {
  const lines = localizedList(enemy[field], DEFAULT_LANG);
  const line = lines[index];
  return line === undefined ? null : stripAudioTags(line);
}

/**
 * Spisuje okrzyki wroga w wybranym języku (W-79, W-92).
 *
 * Angielskie okrzyki mają stare klucze `cry-1`… (nagrania już istnieją),
 * polskie — `cry-pl-1`… Tłumaczenie (w dymku) jest tylko przy tekście
 * w języku innym niż domyślny: wtedy w `translation` ląduje polski okrzyk
 * o tym samym numerze.
 */
export function buildEnemyCryLines(
  enemy: Enemy,
  lang: VoiceLineLang = getSettings().enemyCryLang,
): EnemyVoiceLine[] {
  const lines = localizedList(enemy.cries, lang);
  const prefix = legacyKeyPrefix('cry', lang);
  return lines.map((line, index) => ({
    key: `${enemy.id}/${prefix}-${String(index + 1)}`,
    kind: 'cry',
    lang,
    text: lang === DEFAULT_LANG ? line.trim() : stripAudioTags(line),
    translation: lang === DEFAULT_LANG ? null : translationFor(enemy, 'cries', index),
  }));
}

/**
 * Spisuje kwestie wroga po trafieniu w wybranym języku (W-79, W-92).
 *
 * Polskie mają stare klucze `hit-1`…, angielskie — `hit-en-1`…
 * Przy kwestii w innym języku niż domyślny w `translation` jest polska wersja
 * o tym samym numerze.
 */
export function buildEnemyHitLines(
  enemy: Enemy,
  lang: VoiceLineLang = getSettings().enemyLineLang,
): EnemyVoiceLine[] {
  const lines = localizedList(enemy.hitLines, lang);
  const prefix = legacyKeyPrefix('hit', lang);
  return lines.map((line, index) => ({
    key: `${enemy.id}/${prefix}-${String(index + 1)}`,
    kind: 'hit',
    lang,
    text: stripAudioTags(line),
    translation: lang === DEFAULT_LANG ? null : translationFor(enemy, 'hitLines', index),
  }));
}

/**
 * Spisuje wszystkie kwestie po trafieniu: okrzyki (język `enemyCryLang`)
 * i kwestie z `hitLines` (język `enemyLineLang`). Plik nagrania sprawdzamy
 * osobno (`voiceFileFor`), bo manifest pobiera się w tle i może go jeszcze nie być.
 */
export function buildEnemyVoiceLines(
  enemy: Enemy,
  cryLang: VoiceLineLang = getSettings().enemyCryLang,
  lineLang: VoiceLineLang = getSettings().enemyLineLang,
): EnemyVoiceLine[] {
  return [...buildEnemyCryLines(enemy, cryLang), ...buildEnemyHitLines(enemy, lineLang)];
}

/**
 * Spisuje przechwałki wroga (`tauntLines`) w wybranym języku (W-79, W-92).
 * Polskie mają stare klucze `taunt-1`…`taunt-8`, angielskie — `taunt-en-1`…`taunt-en-8`.
 */
export function buildEnemyTauntLines(
  enemy: Enemy,
  lang: VoiceLineLang = getSettings().enemyLineLang,
): EnemyVoiceLine[] {
  const lines = localizedList(enemy.tauntLines, lang);
  const prefix = legacyKeyPrefix('taunt', lang);
  return lines.map((line, index) => ({
    key: `${enemy.id}/${prefix}-${String(index + 1)}`,
    kind: 'taunt',
    lang,
    text: stripAudioTags(line),
    translation: lang === DEFAULT_LANG ? null : translationFor(enemy, 'tauntLines', index),
  }));
}

/** Plik MP3 dla kwestii albo `null`, gdy manifest go nie zna. */
export function voiceFileFor(
  manifest: VoiceManifest,
  line: Pick<EnemyVoiceLine, 'key' | 'lang'>,
): string | null {
  const entry = manifest.entries.get(line.key);
  if (entry === undefined) return null;
  // Język musi się zgadzać — inaczej puścilibyśmy angielski plik przy polskiej kwestii.
  return entry.lang === line.lang ? entry.file : null;
}

/**
 * Losuje kwestię wroga. Nigdy nie powtarza kwestii podanej jako `lastKey`
 * (tej sprzed chwili), chyba że wróg ma tylko jedną.
 */
export function pickVoiceLine(
  rng: Rng,
  lines: readonly EnemyVoiceLine[],
  lastKey: string | null = null,
): EnemyVoiceLine {
  if (lines.length === 0) {
    throw new RangeError('voices: brak kwestii do losowania');
  }
  const fresh = lastKey === null ? lines : lines.filter((line) => line.key !== lastKey);
  return rng.pick(fresh.length > 0 ? fresh : lines);
}

/**
 * Wspólna pamięć ostatniej kwestii wroga. Jedna dla okrzyków, trafień,
 * przechwałek przy pudle i w turze wroga — dzięki temu ta sama kwestia
 * nie powtarza się nawet na przełomie pudła i tury wroga (W-77).
 */
export interface EnemyVoiceMemory {
  lastKey: string | null;
}

/** Nowa, pusta pamięć kwestii wroga. */
export function createEnemyVoiceMemory(): EnemyVoiceMemory {
  return { lastKey: null };
}

/** Losuje kwestię wroga z listy i zapamiętuje ją jako ostatnią. */
function pickAndRemember(
  memory: EnemyVoiceMemory,
  rng: Rng,
  lines: readonly EnemyVoiceLine[],
): EnemyVoiceLine {
  const line = pickVoiceLine(rng, lines, memory.lastKey);
  memory.lastKey = line.key;
  return line;
}

/** Losuje kwestię po trafieniu (okrzyk albo kwestię, w języku z ustawień) i zapamiętuje ją. */
export function pickEnemyVoiceLine(
  memory: EnemyVoiceMemory,
  rng: Rng,
  enemy: Enemy,
  cryLang: VoiceLineLang = getSettings().enemyCryLang,
  lineLang: VoiceLineLang = getSettings().enemyLineLang,
): EnemyVoiceLine {
  return pickAndRemember(memory, rng, buildEnemyVoiceLines(enemy, cryLang, lineLang));
}

/** Losuje przechwałkę (w języku z ustawień) i zapamiętuje ją wspólnie z resztą kwestii. */
export function pickEnemyTauntLine(
  memory: EnemyVoiceMemory,
  rng: Rng,
  enemy: Enemy,
  lang: VoiceLineLang = getSettings().enemyLineLang,
): EnemyVoiceLine {
  return pickAndRemember(memory, rng, buildEnemyTauntLines(enemy, lang));
}