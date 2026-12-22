/**
 * Wrogowie z enemies.json.
 *
 * Plik danych sprawdzamy raz, przy wczytaniu, żeby literówka w JSON-ie
 * (np. życie 0 albo powtórzone id) wywaliła się od razu i z czytelnym komunikatem,
 * a nie dopiero w środku walki. Czysty TypeScript bez Phasera — da się testować.
 */

import type { Rng } from './rng';
import type { EnemiesData, Enemy, EnemyVoice } from './types';

/** Zakres życia wroga przyjęty w danych. */
export const MIN_ENEMY_HP = 1;
export const MAX_ENEMY_HP = 4;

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

    if (typeof enemy.name !== 'string' || enemy.name.trim() === '') {
      throw new RangeError(`enemies: ${enemy.id} nie ma nazwy`);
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
    if (
      !Array.isArray(enemy.cries) ||
      enemy.cries.length < MIN_ENEMY_CRIES
    ) {
      throw new RangeError(`enemies: ${enemy.id} nie ma listy okrzyków (cries)`);
    }
    for (const cry of enemy.cries) {
      const problem = checkLine(cry);
      if (problem !== null) {
        throw new RangeError(`enemies: ${enemy.id} ma zły okrzyk "${String(cry)}": ${problem}`);
      }
    }
    if (!Array.isArray(enemy.criesPl) || enemy.criesPl.length !== enemy.cries.length) {
      throw new RangeError(
        `enemies: ${enemy.id} ma złe tłumaczenia okrzyków (criesPl) — musi być tyle samo co cries (${String(enemy.cries.length)})`,
      );
    }
    for (const translation of enemy.criesPl) {
      if (typeof translation !== 'string' || translation.trim() === '') {
        throw new RangeError(`enemies: ${enemy.id} ma puste tłumaczenie okrzyku`);
      }
      if (translation.includes('\n')) {
        throw new RangeError(`enemies: ${enemy.id} ma tłumaczenie okrzyku w kilku liniach`);
      }
      // Tłumaczenie jest tylko dla dziecka — tag emocji należy do `cries`.
      if (translation.trimStart().startsWith('[')) {
        throw new RangeError(
          `enemies: ${enemy.id} ma tag w tłumaczeniu okrzyku \"${translation}\" (tagi tylko w cries)`,
        );
      }
      if (translation.trim().length > MAX_CRY_TRANSLATION_LENGTH) {
        throw new RangeError(
          `enemies: ${enemy.id} ma za długie tłumaczenie okrzyku (${String(translation.trim().length)} znaków, max ${String(MAX_CRY_TRANSLATION_LENGTH)}): \"${translation}\"`,
        );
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
    if (
      !Array.isArray(enemy.hitLinesPl) ||
      enemy.hitLinesPl.length < MIN_ENEMY_HIT_LINES
    ) {
      throw new RangeError(`enemies: ${enemy.id} nie ma listy polskich kwestii (hitLinesPl)`);
    }
    for (const line of enemy.hitLinesPl) {
      const problem = checkLine(line);
      if (problem !== null) {
        throw new RangeError(`enemies: ${enemy.id} ma złą kwestię "${String(line)}": ${problem}`);
      }
      // Długość liczymy bez tagu, bo tag nie trafia do dymku.
      const text = stripAudioTags(line);
      if (text.length > MAX_HIT_LINE_LENGTH) {
        throw new RangeError(
          `enemies: ${enemy.id} ma za długą kwestię (${String(text.length)} znaków, max ${String(MAX_HIT_LINE_LENGTH)}): "${text}"`,
        );
      }
    }

    if (!Array.isArray(enemy.hitLinesEn) || enemy.hitLinesEn.length !== enemy.hitLinesPl.length) {
      throw new RangeError(
        `enemies: ${enemy.id} ma złe angielskie kwestie (hitLinesEn) — musi być tyle samo co hitLinesPl (${String(enemy.hitLinesPl.length)})`,
      );
    }
    enemy.hitLinesEn.forEach((line, index) => {
      const problem = checkLine(line);
      if (problem !== null) {
        throw new RangeError(`enemies: ${enemy.id} ma złą angielską kwestię "${String(line)}": ${problem}`);
      }
      const plLine = enemy.hitLinesPl[index]!;
      if (splitLine(line).tags.join('|') !== splitLine(plLine).tags.join('|')) {
        throw new RangeError(
          `enemies: ${enemy.id} ma inną angielską kwestię nr ${String(index + 1)} (tagi emocji muszą się zgadzać z hitLinesPl)`,
        );
      }
      const text = stripAudioTags(line);
      if (text.length > MAX_HIT_LINE_LENGTH) {
        throw new RangeError(
          `enemies: ${enemy.id} ma za długą angielską kwestię (${String(text.length)} znaków, max ${String(MAX_HIT_LINE_LENGTH)}): "${text}"`,
        );
      }
    });

    if (
      !Array.isArray(enemy.tauntLinesPl) ||
      enemy.tauntLinesPl.length !== TAUNT_LINE_COUNT
    ) {
      throw new RangeError(
        `enemies: ${enemy.id} ma złe przechwałki (tauntLinesPl) — musi być dokładnie ${String(TAUNT_LINE_COUNT)} (ma ${String(Array.isArray(enemy.tauntLinesPl) ? enemy.tauntLinesPl.length : 0)})`,
      );
    }
    for (const line of enemy.tauntLinesPl) {
      const problem = checkLine(line);
      if (problem !== null) {
        throw new RangeError(
          `enemies: ${enemy.id} ma złą przechwałkę \"${String(line)}\": ${problem}`,
        );
      }
      const text = stripAudioTags(line);
      if (text.length > MAX_TAUNT_LINE_LENGTH) {
        throw new RangeError(
          `enemies: ${enemy.id} ma za długą przechwałkę (${String(text.length)} znaków, max ${String(MAX_TAUNT_LINE_LENGTH)}): \"${text}\"`,
        );
      }
    }

    if (!Array.isArray(enemy.tauntLinesEn) || enemy.tauntLinesEn.length !== enemy.tauntLinesPl.length) {
      throw new RangeError(
        `enemies: ${enemy.id} ma złe angielskie przechwałki (tauntLinesEn) — musi być tyle samo co tauntLinesPl (${String(enemy.tauntLinesPl.length)})`,
      );
    }
    enemy.tauntLinesEn.forEach((line, index) => {
      const problem = checkLine(line);
      if (problem !== null) {
        throw new RangeError(`enemies: ${enemy.id} ma złą angielską przechwałkę "${String(line)}": ${problem}`);
      }
      const plLine = enemy.tauntLinesPl[index]!;
      if (splitLine(line).tags.join('|') !== splitLine(plLine).tags.join('|')) {
        throw new RangeError(
          `enemies: ${enemy.id} ma inną angielską przechwałkę nr ${String(index + 1)} (tagi emocji muszą się zgadzać z tauntLinesPl)`,
        );
      }
      const text = stripAudioTags(line);
      if (text.length > MAX_TAUNT_LINE_LENGTH) {
        throw new RangeError(
          `enemies: ${enemy.id} ma za długą angielską przechwałkę (${String(text.length)} znaków, max ${String(MAX_TAUNT_LINE_LENGTH)}): "${text}"`,
        );
      }
    });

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
      cries: enemy.cries.slice(),
      criesPl: enemy.criesPl.slice(),
      hitLinesPl: enemy.hitLinesPl.slice(),
      hitLinesEn: enemy.hitLinesEn.slice(),
      tauntLinesPl: enemy.tauntLinesPl.slice(),
      tauntLinesEn: enemy.tauntLinesEn.slice(),
      actions: enemy.actions.map((action) => ({ ...action })),
    });
  }

  return enemies;
}

/**
 * Losuje okrzyk wroga z jego listy `cries`.
 * Losowanie idzie przez `rng.ts`, żeby to samo ziarno dawało ten sam okrzyk.
 */
export function pickEnemyCry(rng: Rng, enemy: Enemy): string {
  return rng.pick(enemy.cries);
}

/**
 * Losuje polską kwestię po trafieniu, ale nigdy nie powtarza `lastLine`
 * (kwestii powiedzianej przed chwilą). Gdy wróg ma tylko jedną kwestię,
 * zwraca ją mimo wszystko.
 */
export function pickEnemyHitLine(
  rng: Rng,
  enemy: Enemy,
  lastLine: string | null = null,
): string {
  const fresh =
    lastLine === null ? enemy.hitLinesPl : enemy.hitLinesPl.filter((line) => line !== lastLine);
  return rng.pick(fresh.length > 0 ? fresh : enemy.hitLinesPl);
}
