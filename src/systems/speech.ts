/**
 * Wymowa angielskich słówek przez Web Speech API.
 *
 * Na iPadzie i iPhonie mowa działa dopiero po pierwszym dotknięciu ekranu —
 * `main.ts` woła `installSpeechUnlock()`, które pilnuje tego w całej grze (W-151).
 * Czysty TypeScript bez Phaser, żeby dało się testować w Vitest.
 */

import type { EnemyVoice } from './types';

/** Język wymowy angielskich słówek. Gra uczy brytyjskiej odmiany (en-GB). */
const SPEECH_LANG = 'en-GB';

/** Język polskich kwestii wrogów — mają brzmieć jak postać z kreskówki po polsku. */
const POLISH_SPEECH_LANG = 'pl-PL';

/** Domyślne tempo — trochę wolniej niż normalnie, żeby dziecko usłyszało słowo. */
const DEFAULT_SPEECH_RATE = 0.85;

/** Tempo zwykłej wymowy słówka w okienku odpowiedzi. */
export const WORD_RATE_NORMAL = DEFAULT_SPEECH_RATE;

/** Tempo wolnej wymowy słówka — do powtarzania słowa za głosem. */
export const WORD_RATE_SLOW = 0.5;

/** Tryb wymowy słówka: normalnie albo wolno. */
export type WordSpeechMode = 'normal' | 'slow';

/**
 * Głośność mowy. Web Speech API przyjmuje tylko 0–1 (1 = maksimum przeglądarki),
 * więc mowa zawsze idzie na maksimum, a ciszej grają efekty (`SFX_VOLUME`).
 */
const SPEECH_VOLUME = 1;

let speechCount = 0;

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Wybiera głos do wymowy: najpierw brytyjski (en-GB), potem dowolny angielski.
 * Głosy lokalne mają pierwszeństwo przed sieciowymi (Google), bo tylko lokalne
 * działają offline, a gra ma działać bez internetu (W-24).
 * Zwraca `null`, gdy w systemie nie ma żadnego angielskiego głosu.
 */
export function pickEnglishVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const englishVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'));
  if (englishVoices.length === 0) {
    return null;
  }

  const localVoices = englishVoices.filter((voice) => voice.localService);
  const pool = localVoices.length > 0 ? localVoices : englishVoices;
  const british = pool.find(
    (voice) => voice.lang.toLowerCase() === SPEECH_LANG.toLowerCase(),
  );
  return british ?? pool[0] ?? null;
}

/**
 * Fragmenty nazw głosów żeńskich i męskich. Web Speech API nie podaje płci,
 * więc rozpoznajemy ją po nazwach głosów systemowych (Windows i iOS).
 */
const FEMALE_VOICE_HINTS = ['paulina', 'zosia', 'zofia', 'ewa', 'maja', 'magdalena', 'agnieszka', 'female', 'kobieta'];
const MALE_VOICE_HINTS = ['adam', 'krzysztof', 'michal', 'piotr', 'jan', 'male', 'mezczyzna'];

/**
 * Wybiera polski głos do kwestii wroga.
 *
 * Kolejność: głosy lokalne przed sieciowymi (działają offline, a to wymóg PWA),
 * a wśród nich ten pasujący płcią do wroga. Głosy sieciowe są tylko awaryjnie.
 * Gdy nie ma dopasowania płci, zostaje pierwszy lokalny pl-PL.
 */
export function pickPolishVoice(
  voices: readonly SpeechSynthesisVoice[],
  preferred: EnemyVoice | null = null,
): SpeechSynthesisVoice | null {
  const polishVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('pl'));
  if (polishVoices.length === 0) {
    return null;
  }

  const localVoices = polishVoices.filter((voice) => voice.localService);
  const pool = localVoices.length > 0 ? localVoices : polishVoices;

  if (preferred !== null) {
    const hints = preferred === 'female' ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
    const match = pool.find((voice) => {
      const name = voice.name.toLowerCase();
      return hints.some((hint) => name.includes(hint));
    });
    if (match !== undefined) {
      return match;
    }
  }

  const exact = pool.find(
    (voice) => voice.lang.toLowerCase() === POLISH_SPEECH_LANG.toLowerCase(),
  );
  return exact ?? pool[0] ?? null;
}

export interface SpeakOptions {
  /** Tempo mowy (1 = normalne). */
  rate?: number;
  /** Wysokość głosu (0 = bardzo grubo, 1 = normalnie, 2 = piskliwie). */
  pitch?: number;
  /** Głośność mowy; przeglądarka przyjmuje najwyżej 1. */
  volume?: number;
  /**
   * Czy przerwać to, co właśnie mówi przeglądarka (domyślnie tak).
   * `false` ustawia wypowiedź w kolejce — np. polska kwestia po angielskim okrzyku.
   */
  interrupt?: boolean;
  /** Płeć polskiego głosu (tylko dla `speakPolish`). */
  voice?: EnemyVoice;
  /**
   * Wywoływane, gdy przeglądarka skończy czytać (albo zgłosi błąd).
   * Scena czeka na to, zanim pokaże następne pytanie.
   */
  onEnd?: () => void;
  /**
   * Wywoływane, gdy mowa naprawdę się zaczęła. Na iOS bywa, że `speak()`
   * kończy się ciszą i żadne zdarzenie nie przychodzi — po tym sygnale
   * scena wie, że nie ma na co czekać.
   */
  onStart?: () => void;
}

/**
 * Wspólna wymowa: ustawia język, głos, tempo i wysokość, potem oddaje tekst
 * przeglądarce. `voices` filtrujemy po języku, żeby polska kwestia nie była
 * czytana angielskim głosem i odwrotnie.
 */
function speak(
  text: string,
  lang: string,
  pickVoice: (
    voices: readonly SpeechSynthesisVoice[],
    preferred: EnemyVoice | null,
  ) => SpeechSynthesisVoice | null,
  options: SpeakOptions,
): boolean {
  if (!isSpeechSupported() || text.trim() === '') {
    return false;
  }

  const synth = window.speechSynthesis;
  // Przerywamy tylko wtedy, gdy coś naprawdę mówi: `cancel()` bez powodu ucina
  // początek nowej wypowiedzi w Chrome i mowa brzmi wtedy nerwowo.
  if ((options.interrupt ?? true) && synth.speaking) {
    synth.cancel();
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = options.rate ?? DEFAULT_SPEECH_RATE;
  utterance.volume = options.volume ?? SPEECH_VOLUME;
  if (options.pitch !== undefined) {
    utterance.pitch = options.pitch;
  }

  // `onerror` też kończy wypowiedź (np. przerwanie przez cancel()), więc wołamy
  // ten sam koniec — inaczej scena czekałaby na pytanie w nieskończoność.
  let finished = false;
  const finish = (): void => {
    if (finished) return;
    finished = true;
    options.onEnd?.();
  };
  utterance.onend = finish;
  utterance.onerror = finish;
  utterance.onstart = (): void => options.onStart?.();

  const voice = pickVoice(synth.getVoices(), options.voice ?? null);
  if (voice !== null) {
    utterance.voice = voice;
  }

  synth.speak(utterance);
  speechCount += 1;
  return true;
}

/** Ile razy mowa przeglądarki już ruszyła; po zmianie Czekuś milknie, żeby jej nie zagłuszać. */
export function getSpeechCount(): number {
  return speechCount;
}

/**
 * Czyta tekst po angielsku. Zwraca `false`, gdy przeglądarka nie ma mowy
 * (np. w testach albo w starej przeglądarce) — gra wtedy po prostu milczy.
 */
export function speakEnglish(text: string, options: SpeakOptions = {}): boolean {
  return speak(text, SPEECH_LANG, pickEnglishVoice, options);
}

/**
 * Czyta angielskie słówko w okienku odpowiedzi: normalnie albo wolno (W-24).
 * Gdy przeglądarka nie ma mowy, zwraca `false` i gra po prostu milczy.
 */
export function speakWord(text: string, mode: WordSpeechMode = 'normal'): boolean {
  const rate = mode === 'slow' ? WORD_RATE_SLOW : WORD_RATE_NORMAL;
  return speakEnglish(text, { rate });
}

/**
 * Czyta polską kwestię wroga głosem pl-PL (ten sam pitch i tempo co okrzyk).
 * Użyj `interrupt: false`, żeby dopisać ją do kolejki po angielskim okrzyku,
 * oraz `voice`, żeby wybrać głos męski albo żeński.
 */
export function speakPolish(text: string, options: SpeakOptions = {}): boolean {
  return speak(text, POLISH_SPEECH_LANG, pickPolishVoice, options);
}

/**
 * Przybliżony czas przeczytania tekstu (ms). Polska mowa to około 12 znaków
 * na sekundę przy `rate = 1`; dodajemy zapas na start i intonację.
 * Scena używa tego jako bezpiecznika, gdy przeglądarka nie zgłosi końca mowy.
 */
export function estimateSpeechMs(text: string, rate = 1): number {
  const safeRate = rate > 0 ? rate : 1;
  const ms = 700 + (text.length * 1000) / (12 * safeRate);
  return Math.round(Math.min(10000, Math.max(1200, ms)));
}

/**
 * Przerywa aktualną mowę (np. gdy gracz włączy wyciszenie w połowie zdania).
 * Nic nie robi, gdy przeglądarka nie ma mowy.
 */
export function cancelSpeech(): void {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

/** Zdarzenia, w których przeglądarka może uznać, że gracz sam włącza głos. */
const UNLOCK_EVENTS = ['touchend', 'mouseup', 'keydown'] as const;

/**
 * Próbuje odblokować mowę bardzo krótką, cichą wypowiedzią. Zwraca `true`, gdy
 * przeglądarka ją przyjęła. Safari odrzuca ją bez żadnego błędu, więc jedyny znak
 * to `speaking` albo `pending` zaraz po `speak()`.
 */
export function unlockSpeech(): boolean {
  if (!isSpeechSupported()) return false;

  const synth = window.speechSynthesis;
  if (!synth.speaking && !synth.pending) {
    const utterance = new SpeechSynthesisUtterance(' ');
    utterance.lang = SPEECH_LANG;
    utterance.volume = 0;
    utterance.rate = 2;
    synth.speak(utterance);
  }
  return synth.speaking || synth.pending;
}

/**
 * Odblokowuje mowę na iPhonie i iPadzie przy pierwszym dotknięciu, które Safari uzna
 * (W-151). Przesunięcie palcem i długie przytrzymanie się nie liczą, więc próbujemy
 * po każdym dotknięciu, aż się uda; potem gra przestaje nasłuchiwać. Bez tego słowa
 * czytane z opóźnieniem (po plusku, po uderzeniu młota) są nieme przez całą grę.
 */
export function installSpeechUnlock(target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>): void {
  if (!isSpeechSupported()) return;

  const tryUnlock = (): void => {
    if (!unlockSpeech()) return;
    for (const name of UNLOCK_EVENTS) target.removeEventListener(name, tryUnlock);
  };
  for (const name of UNLOCK_EVENTS) target.addEventListener(name, tryUnlock);
}
