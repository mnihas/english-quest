import { describe, expect, it } from 'vitest';
import { HIT_FOLLOWUP_MS, HIT_SPEECH_DELAY_MS } from '../src/systems/timing';
import mineScene from '../src/scenes/MineScene.ts?raw';

describe('podpięcie kopalni w scenie (W-94, W-95, W-96)', () => {
  // Same zasady zapisu sprawdza tests/answers.test.ts.
  it('odpowiedź zapisuje od razu z grą mine, a dobra, także na zdanie, liczy się do dnia (W-110)', () => {
    expect(mineScene).toContain(
      "{ game: 'mine', [correct ? 'right' : 'wrong']: words, countsToday: correct }",
    );
    expect(mineScene).toContain('writeSave(this.save)');
  });

  it('używa wspólnych klocków z 2.34', () => {
    expect(mineScene).toContain("from '../systems/gameData'");
    expect(mineScene).toContain("from '../ui/sfxPlayer'");
    expect(mineScene).toContain('new ModalPanel(this)');
    expect(mineScene).toContain('waitForWordPairReveal(this');
  });

  it('blokuje podwójne dotknięcie skały i windy oraz jednorazowy zapis wyprawy', () => {
    expect(mineScene).toContain("this.phase !== 'playing' || this.answering");
    expect(mineScene).toContain('if (this.settled || this.run === null) return;');
    expect(mineScene).toContain('this.settled = true;');
  });

  it('podsumowanie i wybór startu korzystają z układów z mineLayout', () => {
    expect(mineScene).toContain('layoutMine(');
    expect(mineScene).toContain('layoutMineStart(');
    expect(mineScene).toContain('layoutMineSummary(');
    expect(mineScene).toContain('truncateWordList(');
  });

  it('lampa stoi, gdy gra jest w tle, i kończy się złą skałą', () => {
    expect(mineScene).toContain('document.hidden');
    expect(mineScene).toContain('this.onTimeout()');
  });

  it('uderzenie młota gra od razu, a correct/wrong 120 ms później (W-107)', () => {
    expect(HIT_FOLLOWUP_MS).toBe(120);
    expect(HIT_SPEECH_DELAY_MS).toBe(200);
    expect(mineScene).toContain("playSfx(this, 'hit')");
    expect(mineScene).toContain("playSfx(this, 'hitDull')");
    expect(mineScene).toContain("playSfx(this, 'correct', HIT_FOLLOWUP_MS)");
    expect(mineScene).toContain("playSfx(this, 'wrong', HIT_FOLLOWUP_MS)");
    expect(mineScene).toContain('this.backdrop.swing()');
    expect(mineScene).toContain('HIT_SPEECH_DELAY_MS');
  });
});
