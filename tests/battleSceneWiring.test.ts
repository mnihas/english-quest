import { describe, expect, it } from 'vitest';
import battleScene from '../src/scenes/BattleScene.ts?raw';

describe('podpięcie stopni słówek w walce (K-11, W-96)', () => {
  // Same zasady zapisu sprawdza tests/answers.test.ts.
  it('walka zapisuje odpowiedź z grą arena, a dobra liczy się do dnia (W-110)', () => {
    expect(battleScene).toContain(
      "{ game: 'arena', [isCorrect ? 'right' : 'wrong']: [wordId], countsToday: isCorrect }",
    );
    expect(battleScene).not.toContain('recordAnswer(');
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
