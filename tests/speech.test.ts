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
});
