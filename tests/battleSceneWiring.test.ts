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

describe('pierwsza podpowiedź czeka na animację dobierania (W-115)', () => {
  it('tutorial.maybeStart() jest w wywołaniu zwrotnym animacji dobierania', () => {
    expect(battleScene).toContain('this.animations.animateDrawnCards(() => {');
    expect(battleScene).toContain('this.tutorial.maybeStart();');
    expect(battleScene).not.toContain('this.animations.animateDrawnCards();');
    const showHandBlock = battleScene.slice(
      battleScene.indexOf('private showHand(): void'),
      battleScene.indexOf('private showQuestion('),
    );
    expect(showHandBlock).toContain('this.animations.animateDrawnCards(() => {');
    expect(showHandBlock).toContain('this.tutorial.maybeStart();');
  });

  it('nie pokazuje podpowiedzi, gdy gracz dotknął karty albo zaczął inny tryb', () => {
    const showHandBlock = battleScene.slice(
      battleScene.indexOf('private showHand(): void'),
      battleScene.indexOf('private showQuestion('),
    );
    expect(showHandBlock).toContain(
      "if (this.mode === 'hand' && !this.turnEnding && !this.deckOverlay.isOpen()) {",
    );
    expect(showHandBlock.indexOf('this.tutorial.maybeStart()')).toBeGreaterThan(
      showHandBlock.indexOf('animateDrawnCards'),
    );
  });
});
