import { describe, expect, it, vi } from 'vitest';
import {
  WORD_RATE_NORMAL,
  WORD_RATE_SLOW,
  cancelSpeech,
  estimateSpeechMs,
  installSpeechUnlock,
  isSpeechSupported,
  pickEnglishVoice,
  pickPolishVoice,
  speakEnglish,
  speakPolish,
  speakWord,
} from '../src/systems/speech';

/** Atrapa głosu z przeglądarki — w testach nie ma prawdziwej listy głosów. */
function voice(lang: string, name: string, localService = true): SpeechSynthesisVoice {
  return { lang, name, localService } as SpeechSynthesisVoice;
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

  it('preferuje głos lokalny przed sieciowym (wymowa działa offline)', () => {
    const voices = [
      voice('en-GB', 'Google UK English Female', false),
      voice('en-US', 'Microsoft Zira - English (United States)', true),
    ];
    expect(pickEnglishVoice(voices)?.name).toContain('Microsoft Zira');
  });

  it('gdy są tylko głosy sieciowe, bierze brytyjski sieciowy', () => {
    const voices = [
      voice('en-US', 'Google US English', false),
      voice('en-GB', 'Google UK English Female', false),
    ];
    expect(pickEnglishVoice(voices)?.name).toContain('UK');
  });
});

describe('pickPolishVoice', () => {
  it('wybiera polski głos pl-PL', () => {
    const voices = [voice('en-GB', 'English UK'), voice('pl-PL', 'Polski')];
    expect(pickPolishVoice(voices)?.name).toBe('Polski');
  });

  it('bez pl-PL bierze inny polski głos', () => {
    const voices = [voice('en-GB', 'English UK'), voice('pl', 'Polski ogólny')];
    expect(pickPolishVoice(voices)?.name).toBe('Polski ogólny');
  });

  it('bez polskiego głosu zwraca null', () => {
    expect(pickPolishVoice([voice('en-GB', 'English UK')])).toBeNull();
  });

  it('wybiera głos żeński dla małych potworów', () => {
    const voices = [
      voice('pl-PL', 'Microsoft Adam - Polish (Poland)'),
      voice('pl-PL', 'Microsoft Paulina - Polish (Poland)'),
    ];
    expect(pickPolishVoice(voices, 'female')?.name).toContain('Paulina');
  });

  it('wybiera głos męski dla dużych potworów', () => {
    const voices = [
      voice('pl-PL', 'Microsoft Paulina - Polish (Poland)'),
      voice('pl-PL', 'Microsoft Adam - Polish (Poland)'),
    ];
    expect(pickPolishVoice(voices, 'male')?.name).toContain('Adam');
  });

  it('preferuje głos lokalny, nawet gdy sieciowy pasuje płcią', () => {
    const voices = [
      voice('pl-PL', 'Google polski', false),
      voice('pl-PL', 'Microsoft Adam - Polish (Poland)', true),
    ];
    // Głos sieciowy nie działa offline, więc lokalny wygrywa.
    expect(pickPolishVoice(voices, 'female')?.name).toContain('Adam');
  });

  it('gdy nie zna płci głosu, bierze pierwszy lokalny', () => {
    const voices = [voice('pl-PL', 'Microsoft Halina')];
    expect(pickPolishVoice(voices, 'male')?.name).toBe('Microsoft Halina');
  });
});

/** Atrapa Web Speech API, która zapisuje, co poszło do przeglądarki. */
function installFakeSpeech(): {
  spoken: { text: string; lang: string; pitch: number; rate: number; volume: number }[];
  canceled: () => number;
} {
  const spoken: { text: string; lang: string; pitch: number; rate: number; volume: number }[] = [];
  let cancelCount = 0;
  class FakeUtterance {
    text = '';
    lang = '';
    rate = 1;
    pitch = 1;
    volume = 1;
    voice: SpeechSynthesisVoice | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }

  Object.defineProperty(globalThis, 'window', {
    value: {
      speechSynthesis: {
        speaking: true,
        cancel: () => {
          cancelCount += 1;
        },
        speak: (utterance: unknown) =>
          spoken.push(
            utterance as { text: string; lang: string; pitch: number; rate: number; volume: number },
          ),
        getVoices: () => [voice('en-GB', 'English UK'), voice('pl-PL', 'Polski')],
      },
    },
    configurable: true,
  });
  (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = FakeUtterance;

  return { spoken, canceled: () => cancelCount };
}

function removeFakeSpeech(): void {
  delete (globalThis as Record<string, unknown>).window;
  delete (globalThis as Record<string, unknown>).SpeechSynthesisUtterance;
}

describe('speakPolish', () => {
  it('czyta polską kwestię głosem pl-PL z pitch i tempem wroga', () => {
    const fake = installFakeSpeech();

    try {
      expect(speakPolish('Auć! Mój nos!', { pitch: 0.4, rate: 0.55 })).toBe(true);
      expect(fake.spoken).toHaveLength(1);
      expect(fake.spoken[0]!.text).toBe('Auć! Mój nos!');
      expect(fake.spoken[0]!.lang).toBe('pl-PL');
      expect(fake.spoken[0]!.pitch).toBe(0.4);
      expect(fake.spoken[0]!.rate).toBe(0.55);
    } finally {
      removeFakeSpeech();
    }
  });

  it('z interrupt: false nie ucina mówionego okrzyku', () => {
    const fake = installFakeSpeech();

    try {
      speakPolish('Dobra, dobra!', { interrupt: false });
      expect(fake.canceled()).toBe(0);
    } finally {
      removeFakeSpeech();
    }
  });

  it('pusty tekst nic nie robi', () => {
    expect(speakPolish('   ')).toBe(false);
  });

  it('woła onStart, gdy mowa naprawdę ruszyła', () => {
    const utterances: { onstart: (() => void) | null }[] = [];
    class FakeUtterance {
      text = '';
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice: SpeechSynthesisVoice | null = null;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    Object.defineProperty(globalThis, 'window', {
      value: {
        speechSynthesis: {
          speaking: false,
          cancel: () => undefined,
          speak: (utterance: unknown) =>
            utterances.push(utterance as { onstart: () => void }),
          getVoices: () => [],
        },
      },
      configurable: true,
    });
    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = FakeUtterance;

    let started = 0;
    try {
      speakPolish('Test startu mowy', { onStart: () => (started += 1) });
      expect(started).toBe(0);
      utterances[0]!.onstart?.();
      expect(started).toBe(1);
    } finally {
      removeFakeSpeech();
    }
  });
});

describe('estimateSpeechMs', () => {
  it('rośnie z długością tekstu i spada z tempem', () => {
    const slow = estimateSpeechMs('x'.repeat(40), 0.6);
    const normal = estimateSpeechMs('x'.repeat(40), 1);
    const fast = estimateSpeechMs('x'.repeat(40), 1.3);

    expect(slow).toBeGreaterThan(normal);
    expect(normal).toBeGreaterThan(fast);
    expect(normal).toBeGreaterThan(2500);
  });

  it('trzyma się sensownych granic', () => {
    expect(estimateSpeechMs('a', 1)).toBeGreaterThanOrEqual(1200);
    expect(estimateSpeechMs('x'.repeat(500), 0.1)).toBeLessThanOrEqual(10000);
  });
});

describe('cancelSpeech', () => {
  it('przerywa mowę przeglądarki (wyciszenie w połowie zdania)', () => {
    const fake = installFakeSpeech();

    try {
      cancelSpeech();
      expect(fake.canceled()).toBe(1);
    } finally {
      removeFakeSpeech();
    }
  });

  it('bez Web Speech API nic nie robi i nie rzuca błędu', () => {
    expect(() => cancelSpeech()).not.toThrow();
  });
});

describe('speakPolish onEnd', () => {
  it('woła onEnd raz, gdy wypowiedź się skończy albo zgłosi błąd', () => {
    const utterances: {
      onend: (() => void) | null;
      onerror: (() => void) | null;
    }[] = [];
    class FakeUtterance {
      text = '';
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    Object.defineProperty(globalThis, 'window', {
      value: {
        speechSynthesis: {
          speaking: false,
          cancel: () => undefined,
          speak: (utterance: unknown) =>
            utterances.push(utterance as { onend: () => void; onerror: () => void }),
          getVoices: () => [],
        },
      },
      configurable: true,
    });
    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = FakeUtterance;

    let calls = 0;
    try {
      expect(speakPolish('Test końca mowy', { onEnd: () => (calls += 1) })).toBe(true);
      expect(calls).toBe(0);
      utterances[0]!.onend?.();
      expect(calls).toBe(1);
      // Błąd po normalnym końcu nie woła `onEnd` drugi raz.
      utterances[0]!.onerror?.();
      expect(calls).toBe(1);
    } finally {
      removeFakeSpeech();
    }
  });
});

describe('speakWord', () => {
  it('czyta słówko normalnie (0.85) i wolno (0.5)', () => {
    const fake = installFakeSpeech();

    try {
      expect(speakWord('jacket')).toBe(true);
      expect(speakWord('jacket', 'slow')).toBe(true);
      expect(fake.spoken).toHaveLength(2);
      expect(fake.spoken[0]!.text).toBe('jacket');
      expect(fake.spoken[0]!.lang).toBe('en-GB');
      expect(fake.spoken[0]!.rate).toBe(WORD_RATE_NORMAL);
      expect(fake.spoken[1]!.rate).toBe(WORD_RATE_SLOW);
      expect(WORD_RATE_SLOW).toBeLessThan(WORD_RATE_NORMAL);
    } finally {
      removeFakeSpeech();
    }
  });

  it('pusty tekst nic nie robi', () => {
    expect(speakWord('  ')).toBe(false);
  });
});

describe('odblokowanie mowy na iPhonie (W-151)', () => {
  /** Safari: głos rusza dopiero po dotknięciu, które przeglądarka uzna za stuknięcie. */
  function installLockedSpeech(): { tap: (counts: boolean) => void; tries: () => number; listeners: () => number } {
    let locked = true;
    let counted = false;
    let tries = 0;
    const synth = {
      speaking: false,
      pending: false,
      cancel: () => undefined,
      getVoices: () => [],
      speak: () => {
        tries += 1;
        if (counted) locked = false;
        if (!locked) synth.speaking = true;
      },
    };
    Object.defineProperty(globalThis, 'window', { value: { speechSynthesis: synth }, configurable: true });
    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = class {};
    const handlers = new Map<string, () => void>();
    installSpeechUnlock({
      addEventListener: (name: string, handler: unknown) => handlers.set(name, handler as () => void),
      removeEventListener: (name: string) => handlers.delete(name),
    });
    return {
      tap: (counts) => {
        counted = counts;
        handlers.get('touchend')?.();
        counted = false;
      },
      tries: () => tries,
      listeners: () => handlers.size,
    };
  }

  it('próbuje dalej, gdy pierwszy ruch był przesunięciem mapy', () => {
    const phone = installLockedSpeech();
    try {
      phone.tap(false);
      phone.tap(false);
      expect(phone.listeners()).toBeGreaterThan(0);
      phone.tap(true);
      expect(phone.tries()).toBe(3);
      expect(phone.listeners()).toBe(0);
    } finally {
      removeFakeSpeech();
    }
  });

  it('po udanym stuknięciu już nie próbuje', () => {
    const phone = installLockedSpeech();
    try {
      phone.tap(true);
      phone.tap(true);
      expect(phone.tries()).toBe(1);
    } finally {
      removeFakeSpeech();
    }
  });

  it('bez mowy w przeglądarce niczego nie nasłuchuje', () => {
    const add = vi.fn();
    installSpeechUnlock({ addEventListener: add, removeEventListener: vi.fn() });
    expect(add).not.toHaveBeenCalled();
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
