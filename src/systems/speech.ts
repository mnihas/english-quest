/**
 * Wymowa angielskich słówek przez Web Speech API.
 *
 * Na iPadzie i iPhonie mowa działa dopiero po pierwszym dotknięciu ekranu —
 * gra i tak zaczyna się od „Dotknij, aby zacząć” (BootScene), więc jest OK.
 * Czysty TypeScript bez Phaser, żeby dało się testować w Vitest.
 */

/** Język wymowy. en-GB pasuje do podręcznika Stay Brainy. */
const SPEECH_LANG = 'en-GB';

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

export interface SpeakOptions {
  /** Tempo mowy (1 = normalne). */
  rate?: number;
  /** Wysokość głosu (0 = bardzo grubo, 1 = normalnie, 2 = piskliwie). */
  pitch?: number;
  /** Głośność mowy; przeglądarka przyjmuje najwyżej 1. */
  volume?: number;
}

/**
 * Czyta tekst po angielsku. Zwraca `false`, gdy przeglądarka nie ma mowy
 * (np. w testach albo w starej przeglądarce) — gra wtedy po prostu milczy.
 */
export function speakEnglish(text: string, options: SpeakOptions = {}): boolean {
  if (!isSpeechSupported() || text.trim() === '') {
    return false;
  }

  const synth = window.speechSynthesis;
  // Przerywamy tylko wtedy, gdy coś naprawdę mówi: `cancel()` bez powodu ucina
  // początek nowej wypowiedzi w Chrome i mowa brzmi wtedy nerwowo.
  if (synth.speaking) {
    synth.cancel();
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = SPEECH_LANG;
  utterance.rate = options.rate ?? DEFAULT_SPEECH_RATE;
  utterance.volume = options.volume ?? SPEECH_VOLUME;
  if (options.pitch !== undefined) {
    utterance.pitch = options.pitch;
  }

  const voice = pickEnglishVoice(synth.getVoices());
  if (voice !== null) {
    utterance.voice = voice;
  }

  synth.speak(utterance);
  return true;
}
