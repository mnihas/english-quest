/**
 * Wrogowie z enemies.json.
 *
 * Plik danych sprawdzamy raz, przy wczytaniu, żeby literówka w JSON-ie
 * (np. życie 0 albo powtórzone id) wywaliła się od razu i z czytelnym komunikatem,
 * a nie dopiero w środku walki. Czysty TypeScript bez Phasera — da się testować.
 */

import { DEFAULT_LANG, SUPPORTED_LANGS, localizedList, type LocalizedList } from './i18n';
import type { Rng } from './rng';
import type { EnemiesData, Enemy, EnemyVoice } from './types';

/** Zakres życia wroga przyjęty w danych. */
export const MIN_ENEMY_HP = 1;
export const MAX_ENEMY_HP = 6;

/** Zakres wysokości głosu (Web Speech API: 0 = grubo, 2 = piskliwie). */
export const MIN_VOICE_PITCH = 0.1;
export const MAX_VOICE_PITCH = 2;

/** Zakres tempa okrzyku (1 = normalnie, 2 = dwa razy szybciej). */
export const MIN_VOICE_RATE = 0.5;
export const MAX_VOICE_RATE = 2;

/** Ile okrzyków musi mieć wróg, żeby losowanie miało sens. */
export const MIN_ENEMY_CRIES = 1;

/** Ile polskich kwestii po trafieniu musi mieć wróg. */
export const MIN_ENEMY_HIT_LINES = 1;

/**
 * Maksymalna długość polskiej kwestii. Dłuższy tekst nie mieści się
 * w dymku nad wrogiem na iPhonie.
 */
export const MAX_HIT_LINE_LENGTH = 50;

/**
 * Maksymalna długość polskiego tłumaczenia okrzyku (bez tagów). Dłuższy tekst
 * nie mieści się razem z angielskim okrzykiem w dymku nad wrogiem.
 */
export const MAX_CRY_TRANSLATION_LENGTH = 60;

/** Ile polskich przechwałek po udanym ciosie musi mieć wróg. */
export const TAUNT_LINE_COUNT = 8;

/** Maksymalna długość przechwałki bez tagu emocji. */
export const MAX_TAUNT_LINE_LENGTH = 60;

/** Dozwolone płcie głosu wroga. */
const ENEMY_VOICES: readonly EnemyVoice[] = ['male', 'female'];

/** Dozwolone typy akcji wroga z listy `actions`. */
const ENEMY_ACTION_TYPES: readonly string[] = ['attack', 'block', 'strong'];

/**
 * Tagi, które Seed-TTS 3.0 rozumie w tekście (oficjalna lista ByteDance:
 * emocje, sposób mówienia i odgłosy). Tag zapisujemy na początku kwestii,
 * np. `"[sad] Auć!"`, i działa on aż do następnego tagu.
 * Wartości muszą być dokładnie takie jak w dokumentacji, inaczej model
 * może przeczytać tag na głos.
 */
export const AUDIO_TAGS = [
  // emocje
  'happy',
  'excited',
  'bored',
  'sad',
  'distressed',
  'angry',
  'nervous',
  'fearful',
  'panicked',
  'surprised',
  'disgusted',
  'curious',
  'puzzled',
  'confident',
  'serious',
  'commanding',
  'pleading',
  'reassuring',
  'sarcastic',
  'laughing',
  'crying',
  'disappointed',
  'hopeless',
  'desperate',
  'frustrated',
  'worried',
  'embarrassed',
  'guilty',
  'thoughtful',
  'sympathetic',
  'indifferent',
  // sposób mówienia
  'very low pitch',
  'low pitch',
  'high pitch',
  'very high pitch',
  'very slow',
  'slow',
  'fast',
  'very fast',
  'very quiet',
  'quiet',
  'loud',
  'very loud',
  'hurried',
  'stammering',
  'whispering',
  'soft',
  'shouting',
  'muttering',
  'weak',
  'tired',
  'in pain',
  'panting',
  'trembling',
  // odgłosy
  'laughs',
  'chuckles',
  'giggles',
  'whimpers',
  'cries',
  'sobs',
  'wails',
  'screams',
  'scoffs',
  'inhales',
  'inhales deeply',
  'gasps',
  'exhales',
  'exhales sharply',
  'sighs',
  'pants',
  'wheezing',
  'clears throat',
  'coughs',
  'grunts',
  'groans',
  'sniffs',
  'sneezes',
  'smacks lips',
  'clicks tongue',
  'yawns',
  'laughing hysterically',
  'swallows',
] as const;

/** Jeden tag emocji albo odgłosu dopuszczony przez Seed-TTS 3.0. */
export type AudioTag = (typeof AUDIO_TAGS)[number];

/** Tag na początku kwestii razem z otaczającymi spacjami. */
const LEADING_TAG = /^\[([^\]]+)\]\s*/;

/**
 * Rozdziela kwestię na tagi z początku i czysty tekst do pokazania dziecku.
 * Np. `"[sad] [quiet] Auć!"` → tagi `["sad", "quiet"]`, tekst `"Auć!"`.
 */
function splitLine(line: string): { tags: string[]; text: string } {
  const tags: string[] = [];
  let rest = line.trim();
  for (;;) {
    const match = LEADING_TAG.exec(rest);
    if (match === null) break;
    tags.push(match[1]!.trim());
    rest = rest.slice(match[0].length);
  }
  return { tags, text: rest };
}

/**
 * Usuwa tagi emocji z początku kwestii, żeby w dymku było tylko to,
 * co dziecko ma przeczytać. Np. `"[sad] Auć!"` → `"Auć!"`.
 */
export function stripAudioTags(line: string): string {
  return splitLine(line).text;
}

/** Sprawdza tagi i zwraca gotowy tekst kwestii (bez tagów) albo powód błędu. */
function checkLine(line: string): string | null {
  if (typeof line !== 'string' || line.trim() === '') return 'pusty tekst';
  const { tags, text } = splitLine(line);
  if (tags.length === 0) return 'brak tagu emocji na początku, np. "[sad] ..."';
  const unknown = tags.filter((tag) => !(AUDIO_TAGS as readonly string[]).includes(tag));
  if (unknown.length > 0) return `nieznany tag "${unknown.join('", "')}"`;
  if (text === '') return 'sam tag bez tekstu';
  if (text.includes('\n')) return 'kwestia w kilku liniach';
  return null;
}

/**
 * Sprawdza listę wrogów i zwraca ją jako niemodyfikowalną tablicę.
 * Rzuca `RangeError`, gdy dane są niespójne.
 */
/** Czy wartość jest mapą list (obiekt, nie tablica). */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Sprawdza listę kwestii z tagami emocji i zwraca pierwszy problem albo null. */
function checkTaggedLine(line: unknown, maxLength: number, label: string): string | null {
  if (typeof line !== 'string') return `zła kwestia (${label}) — to nie tekst`;
  const problem = checkLine(line);
  if (problem !== null) return `ma złą kwestię (${label}) "${String(line)}": ${problem}`;
  const text = stripAudioTags(line);
  if (text.length > maxLength) {
    return `ma za długą kwestię (${label}) (${String(text.length)} znaków, max ${String(maxLength)}): "${text}"`;
  }
  return null;
}

function cloneLineMap(map: LocalizedList): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [lang, lines] of Object.entries(map as Record<string, readonly string[]>)) {
    out[lang] = lines.slice();
  }
  return out;
}

/**
 * Sprawdza listę wrogów i zwraca ją jako niemodyfikowalną tablicę.
 * Rzuca `RangeError`, gdy dane są niespójne.
 */
export function parseEnemies(data: EnemiesData): readonly Enemy[] {
  if (!Array.isArray(data.enemies) || data.enemies.length === 0) {
    throw new RangeError('enemies: pusta lista wrogów');
  }

  const seen = new Set<string>();
  const enemies: Enemy[] = [];

  for (const enemy of data.enemies) {
    if (typeof enemy.id !== 'string' || enemy.id.trim() === '') {
      throw new RangeError('enemies: wróg bez id');
    }
    if (seen.has(enemy.id)) {
      throw new RangeError(`enemies: powtórzone id "${enemy.id}"`);
    }
    seen.add(enemy.id);

    if (!isRecord(enemy.name)) {
      throw new RangeError(`enemies: ${enemy.id} nie ma nazwy (name ma być mapą języków)`);
    }
    const nameDefault = enemy.name[DEFAULT_LANG];
    if (typeof nameDefault !== 'string' || nameDefault.trim() === '') {
      throw new RangeError(`enemies: ${enemy.id} nie ma nazwy`);
    }
    for (const lang of SUPPORTED_LANGS) {
      if (lang === DEFAULT_LANG) continue;
      const value = enemy.name[lang];
      if (value === undefined) continue;
      if (typeof value !== 'string' || value.trim() === '') {
        throw new RangeError(`enemies: ${enemy.id} ma złą nazwę w języku ${lang}`);
      }
    }
    if (typeof enemy.sprite !== 'string' || enemy.sprite.trim() === '') {
      throw new RangeError(`enemies: ${enemy.id} nie ma grafiki`);
    }
    if (
      !Number.isInteger(enemy.hp) ||
      enemy.hp < MIN_ENEMY_HP ||
      enemy.hp > MAX_ENEMY_HP
    ) {
      throw new RangeError(
        `enemies: ${enemy.id} ma złe życie ${String(enemy.hp)} (ma być ${String(MIN_ENEMY_HP)}–${String(MAX_ENEMY_HP)})`,
      );
    }
    if (
      !Number.isFinite(enemy.voicePitch) ||
      enemy.voicePitch < MIN_VOICE_PITCH ||
      enemy.voicePitch > MAX_VOICE_PITCH
    ) {
      throw new RangeError(
        `enemies: ${enemy.id} ma zły voicePitch ${String(enemy.voicePitch)} (ma być ${String(MIN_VOICE_PITCH)}–${String(MAX_VOICE_PITCH)})`,
      );
    }
    if (
      !Number.isFinite(enemy.voiceRate) ||
      enemy.voiceRate < MIN_VOICE_RATE ||
      enemy.voiceRate > MAX_VOICE_RATE
    ) {
      throw new RangeError(
        `enemies: ${enemy.id} ma zły voiceRate ${String(enemy.voiceRate)} (ma być ${String(MIN_VOICE_RATE)}–${String(MAX_VOICE_RATE)})`,
      );
    }

    // --- okrzyki (cries.{pl,en}) ---
    if (!isRecord(enemy.cries)) {
      throw new RangeError(`enemies: ${enemy.id} nie ma listy okrzyków (cries)`);
    }
    const criesDefault = enemy.cries[DEFAULT_LANG];
    if (!Array.isArray(criesDefault) || criesDefault.length < MIN_ENEMY_CRIES) {
      throw new RangeError(`enemies: ${enemy.id} nie ma listy okrzyków (cries.${DEFAULT_LANG})`);
    }
    for (const line of criesDefault) {
      if (typeof line !== 'string' || line.trim() === '') {
        throw new RangeError(`enemies: ${enemy.id} ma zły okrzyk "${String(line)}": pusty tekst`);
      }
      if (line.includes('\n')) {
        throw new RangeError(`enemies: ${enemy.id} ma okrzyk w kilku liniach`);
      }
      if (line.trimStart().startsWith('[')) {
        throw new RangeError(
          `enemies: ${enemy.id} ma tag w okrzyku "${line}" (tagi tylko w wersji innej niż ${DEFAULT_LANG})`,
        );
      }
      if (line.trim().length > MAX_CRY_TRANSLATION_LENGTH) {
        throw new RangeError(
          `enemies: ${enemy.id} ma za długi okrzyk (${String(line.trim().length)} znaków, max ${String(MAX_CRY_TRANSLATION_LENGTH)}): "${line}"`,
        );
      }
    }
    for (const lang of SUPPORTED_LANGS) {
      if (lang === DEFAULT_LANG) continue;
      const lines = enemy.cries[lang];
      if (lines === undefined) continue;
      if (!Array.isArray(lines) || lines.length !== criesDefault.length) {
        throw new RangeError(
          `enemies: ${enemy.id} ma złe okrzyki (cries.${lang}) — musi być tyle samo co cries.${DEFAULT_LANG} (${String(criesDefault.length)})`,
        );
      }
      for (const cry of lines) {
        const problem = checkLine(cry);
        if (problem !== null) {
          throw new RangeError(`enemies: ${enemy.id} ma zły okrzyk "${String(cry)}": ${problem}`);
        }
      }
    }

    if (typeof enemy.voiceId !== 'string' || enemy.voiceId.trim() === '') {
      throw new RangeError(
        `enemies: ${enemy.id} nie ma voiceId (nazwa głosu Seed-TTS, np. "multi_male_gollum_v3_uranus_bigtts")`,
      );
    }
    if (!ENEMY_VOICES.includes(enemy.voice)) {
      throw new RangeError(
        `enemies: ${enemy.id} ma zły głos "${String(enemy.voice)}" (ma być "male" albo "female")`,
      );
    }

    // --- kwestie po trafieniu (hitLines.{pl,en}) ---
    if (!isRecord(enemy.hitLines)) {
      throw new RangeError(`enemies: ${enemy.id} nie ma listy kwestii (hitLines)`);
    }
    const hitDefault = enemy.hitLines[DEFAULT_LANG];
    if (!Array.isArray(hitDefault) || hitDefault.length < MIN_ENEMY_HIT_LINES) {
      throw new RangeError(
        `enemies: ${enemy.id} nie ma listy polskich kwestii (hitLines.${DEFAULT_LANG})`,
      );
    }
    for (const line of hitDefault) {
      const problem = checkTaggedLine(line, MAX_HIT_LINE_LENGTH, `hitLines.${DEFAULT_LANG}`);
      if (problem !== null) throw new RangeError(`enemies: ${enemy.id} ${problem}`);
    }
    for (const lang of SUPPORTED_LANGS) {
      if (lang === DEFAULT_LANG) continue;
      const lines = enemy.hitLines[lang];
      if (lines === undefined) continue;
      if (!Array.isArray(lines) || lines.length !== hitDefault.length) {
        throw new RangeError(
          `enemies: ${enemy.id} ma złe kwestie (hitLines.${lang}) — musi być tyle samo co hitLines.${DEFAULT_LANG} (${String(hitDefault.length)})`,
        );
      }
      lines.forEach((line, index) => {
        const problem = checkTaggedLine(line, MAX_HIT_LINE_LENGTH, `hitLines.${lang}`);
        if (problem !== null) throw new RangeError(`enemies: ${enemy.id} ${problem}`);
        const defaultLine = hitDefault[index]!;
        if (splitLine(line).tags.join('|') !== splitLine(defaultLine).tags.join('|')) {
          throw new RangeError(
            `enemies: ${enemy.id} ma inną kwestię nr ${String(index + 1)} w języku ${lang} (tagi emocji muszą się zgadzać z hitLines.${DEFAULT_LANG})`,
          );
        }
      });
    }

    // --- przechwałki (tauntLines.{pl,en}) ---
    if (!isRecord(enemy.tauntLines)) {
      throw new RangeError(`enemies: ${enemy.id} nie ma listy przechwałek (tauntLines)`);
    }
    const tauntDefault = enemy.tauntLines[DEFAULT_LANG];
    if (!Array.isArray(tauntDefault) || tauntDefault.length !== TAUNT_LINE_COUNT) {
      throw new RangeError(
        `enemies: ${enemy.id} ma złe przechwałki (tauntLines.${DEFAULT_LANG}) — musi być dokładnie ${String(TAUNT_LINE_COUNT)} (ma ${String(Array.isArray(tauntDefault) ? tauntDefault.length : 0)})`,
      );
    }
    for (const line of tauntDefault) {
      const problem = checkTaggedLine(line, MAX_TAUNT_LINE_LENGTH, `tauntLines.${DEFAULT_LANG}`);
      if (problem !== null) throw new RangeError(`enemies: ${enemy.id} ${problem}`);
    }
    for (const lang of SUPPORTED_LANGS) {
      if (lang === DEFAULT_LANG) continue;
      const lines = enemy.tauntLines[lang];
      if (lines === undefined) continue;
      if (!Array.isArray(lines) || lines.length !== tauntDefault.length) {
        throw new RangeError(
          `enemies: ${enemy.id} ma złe angielskie przechwałki (tauntLines.${lang}) — musi być tyle samo co tauntLines.${DEFAULT_LANG} (${String(tauntDefault.length)})`,
        );
      }
      lines.forEach((line, index) => {
        const problem = checkTaggedLine(line, MAX_TAUNT_LINE_LENGTH, `tauntLines.${lang}`);
        if (problem !== null) throw new RangeError(`enemies: ${enemy.id} ${problem}`);
        const defaultLine = tauntDefault[index]!;
        if (splitLine(line).tags.join('|') !== splitLine(defaultLine).tags.join('|')) {
          throw new RangeError(
            `enemies: ${enemy.id} ma inną przechwałkę nr ${String(index + 1)} w języku ${lang} (tagi emocji muszą się zgadzać z tauntLines.${DEFAULT_LANG})`,
          );
        }
      });
    }

    if (
      !Array.isArray(enemy.actions) ||
      enemy.actions.length === 0
    ) {
      throw new RangeError(`enemies: ${enemy.id} nie ma listy akcji (actions)`);
    }
    for (const action of enemy.actions) {
      if (!ENEMY_ACTION_TYPES.includes(action.type)) {
        throw new RangeError(
          `enemies: ${enemy.id} ma zły typ akcji "${String(action.type)}" (ma być attack, block albo strong)`,
        );
      }
      if (!Number.isInteger(action.value) || action.value <= 0) {
        throw new RangeError(
          `enemies: ${enemy.id} ma złą wartość akcji ${String(action.value)} (ma być dodatnia liczba całkowita)`,
        );
      }
    }

    enemies.push({
      ...enemy,
      name: { ...enemy.name },
      cries: cloneLineMap(enemy.cries) as unknown as LocalizedList,
      hitLines: cloneLineMap(enemy.hitLines) as unknown as LocalizedList,
      tauntLines: cloneLineMap(enemy.tauntLines) as unknown as LocalizedList,
      actions: enemy.actions.map((action) => ({ ...action })),
    });
  }

  return enemies;
}

/**
 * Losuje okrzyk wroga z jego listy `cries` w podanym języku.
 * Losowanie idzie przez `rng.ts`, żeby to samo ziarno dawało ten sam okrzyk.
 */
export function pickEnemyCry(rng: Rng, enemy: Enemy, lang = DEFAULT_LANG): string {
  return rng.pick(localizedList(enemy.cries, lang));
}

/**
 * Losuje kwestię po trafieniu w podanym języku, ale nigdy nie powtarza
 * `lastLine` (kwestii powiedzianej przed chwilą). Gdy wróg ma tylko jedną
 * kwestię, zwraca ją mimo wszystko.
 */
export function pickEnemyHitLine(
  rng: Rng,
  enemy: Enemy,
  lastLine: string | null = null,
  lang = DEFAULT_LANG,
): string {
  const lines = localizedList(enemy.hitLines, lang);
  const fresh =
    lastLine === null ? lines : lines.filter((line) => line !== lastLine);
  return rng.pick(fresh.length > 0 ? fresh : lines);
}
