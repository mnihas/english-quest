import { describe, expect, it } from 'vitest';
import { isSpeechSupported, pickEnglishVoice, speakEnglish } from '../src/systems/speech';

/** Atrapa głosu z przeglądarki — w testach nie ma prawdziwej listy głosów. */
function voice(lang: string, name: string): SpeechSynthesisVoice {
  return { lang, name } as SpeechSynthesisVoice;
}

describe('pickEnglishVoice', () => {
  it('wybiera brytyjski głos, gdy jest dostępny', () => {
    const voices = [voice('pl-PL', 'Polski'), voice('en-US', 'English US'), voice('en-GB', 'English UK')];
    expect(pickEnglishVoice(voices)?.name).toBe('English UK');
  });

  it('bez brytyjskiego bierze inny angielski głos', () => {
    const voices = [voice('pl-PL', 'Polski'), voice('en-US', 'English US')];
    expect(pickEnglishVoice(voices)?.name).toBe('English US');
  });

  it('bez głosu angielskiego zwraca null', () => {
    expect(pickEnglishVoice([voice('pl-PL', 'Polski'), voice('de-DE', 'Deutsch')])).toBeNull();
  });

  it('przy pustej liście zwraca null', () => {
    expect(pickEnglishVoice([])).toBeNull();
  });
});

describe('speakEnglish', () => {
  it('w środowisku bez mowy (testy) nie rzuca błędu i zwraca false', () => {
    expect(isSpeechSupported()).toBe(false);
    expect(speakEnglish('jacket')).toBe(false);
  });

  it('pusty tekst nic nie robi', () => {
    expect(speakEnglish('   ')).toBe(false);
  });

  it('podaje przeglądarce wysokość i tempo głosu', () => {
    // Atrapa Web Speech API — w Node nie ma mowy, więc podkładamy własną.
    const spoken: { text: string; pitch: number; rate: number; volume: number }[] = [];
    class FakeUtterance {
      text = '';
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      constructor(text: string) {
        this.text = text;
      }
    }

    Object.defineProperty(globalThis, 'window', {
      value: {
        speechSynthesis: {
          cancel: () => undefined,
          speak: (utterance: unknown) =>
            spoken.push(utterance as { text: string; pitch: number; rate: number; volume: number }),
          getVoices: () => [],
        },
      },
      configurable: true,
    });
    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = FakeUtterance;

    try {
      expect(speakEnglish('Ouch, my nose!', { pitch: 0.4, rate: 0.7 })).toBe(true);
      expect(spoken).toHaveLength(1);
      expect(spoken[0]!.text).toBe('Ouch, my nose!');
      expect(spoken[0]!.pitch).toBe(0.4);
      expect(spoken[0]!.rate).toBe(0.7);
      expect(spoken[0]!.volume).toBe(1);
    } finally {
      delete (globalThis as Record<string, unknown>).window;
      delete (globalThis as Record<string, unknown>).SpeechSynthesisUtterance;
    }
  });
});
