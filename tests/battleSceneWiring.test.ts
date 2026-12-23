import { describe, expect, it } from 'vitest';
import battleScene from '../src/scenes/BattleScene.ts?raw';

describe('podpięcie stopni słówek w walce (K-11, W-96)', () => {
  it('walka zapisuje odpowiedź przez recordWordAnswer z grą arena i datą lokalną', () => {
    expect(battleScene).toContain(
      "recordWordAnswer(this.progress, wordId, isCorrect, 'arena', localDateKey(new Date()))",
    );
    expect(battleScene).not.toContain('recordAnswer(');
  });

  it('dobra odpowiedź liczy się do dni tygodnia (W-110)', () => {
    expect(battleScene).toContain('addRightAnswer(this.save.days, localDateKey(new Date()))');
    expect(battleScene).toContain('if (isCorrect) {');
  });
});
