/**
 * Wymowa angielskich słówek przez Web Speech API.
 *
 * Na iPadzie i iPhonie mowa działa dopiero po pierwszym dotknięciu ekranu —
 * gra i tak zaczyna się od „Dotknij, aby zacząć” (BootScene), więc jest OK.
 * Czysty TypeScript bez Phaser, żeby dało się testować w Vitest.
 */

/** Język wymowy angielskich słówek. en-GB pasuje do podręcznika Stay Brainy. */
const SPEECH_LANG = 'en-GB';

/** Język polskich kwestii wrogów — mają brzmieć jak postać z kreskówki po polsku. */
const POLISH_SPEECH_LANG = 'pl-PL';

/** Domyślne tempo — trochę wolniej niż normalnie, żeby dziecko usłyszało słowo. */
const DEFAULT_SPEECH_RATE = 0.85;

/**
 * Głośność mowy. Web Speech API przyjmuje tylko 0–1 (1 = maksimum przeglądarki),
 * więc mowa zawsze idzie na maksimum, a ciszej grają efekty (`SFX_VOLUME`).
 */
const SPEECH_VOLUME = 1;

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Wybiera głos do wymowy: najpierw brytyjski (en-GB), potem dowolny angielski.
 * Zwraca `null`, gdy w systemie nie ma żadnego angielskiego głosu.
 */
export function pickEnglishVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const englishVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'));
  const british = englishVoices.find(
    (voice) => voice.lang.toLowerCase() === SPEECH_LANG.toLowerCase(),
  );
  return british ?? englishVoices[0] ?? null;
}

/**
 * Wybiera polski głos do kwestii wroga: najpierw pl-PL, potem dowolny polski.
 * Zwraca `null`, gdy w systemie nie ma polskiego głosu (wtedy czyta systemowy).
 */
export function pickPolishVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const polishVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('pl'));
  const polish = polishVoices.find(
    (voice) => voice.lang.toLowerCase() === POLISH_SPEECH_LANG.toLowerCase(),
  );
  return polish ?? polishVoices[0] ?? null;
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
}

/**
 * Wspólna wymowa: ustawia język, głos, tempo i wysokość, potem oddaje tekst
 * przeglądarce. `voices` filtrujemy po języku, żeby polska kwestia nie była
 * czytana angielskim głosem i odwrotnie.
 */
function speak(
  text: string,
  lang: string,
  pickVoice: (voices: readonly SpeechSynthesisVoice[]) => SpeechSynthesisVoice | null,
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

  const voice = pickVoice(synth.getVoices());
  if (voice !== null) {
    utterance.voice = voice;
  }

  synth.speak(utterance);
  return true;
}

/**
 * Czyta tekst po angielsku. Zwraca `false`, gdy przeglądarka nie ma mowy
 * (np. w testach albo w starej przeglądarce) — gra wtedy po prostu milczy.
 */
export function speakEnglish(text: string, options: SpeakOptions = {}): boolean {
  return speak(text, SPEECH_LANG, pickEnglishVoice, options);
}

/**
 * Czyta polską kwestię wroga głosem pl-PL (ten sam pitch i tempo co okrzyk).
 * Użyj `interrupt: false`, żeby dopisać ją do kolejki po angielskim okrzyku.
 */
export function speakPolish(text: string, options: SpeakOptions = {}): boolean {
  return speak(text, POLISH_SPEECH_LANG, pickPolishVoice, options);
}
