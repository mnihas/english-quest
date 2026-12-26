import { describe, expect, it } from 'vitest';
import {
  ARENA_BOTTOM,
  ARENA_TOP,
  HAND_BOTTOM,
  HAND_TOP,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  bottom,
  intersects,
  layoutBattle,
  layoutChoiceButtons,
  right,
  type Rect,
} from '../src/systems/layout';

const WIDTHS = [960, 1168, 1280];

describe('layoutBattle — stała rozdzielczość logiczna 960×540', () => {
  for (const width of WIDTHS) {
    describe(`szerokość ${String(width)}`, () => {
      const layout = layoutBattle(width, 3);

      it('wysokość zawsze 540, szerokość nie mniejsza niż 960', () => {
        expect(layout.height).toBe(LOGICAL_HEIGHT);
        expect(layout.width).toBe(Math.max(LOGICAL_WIDTH, width));
      });

      it('pasek górny y 0–56: wyjście w lewym rogu, Talia i dźwięk po prawej, nic się nie przecina (W-190)', () => {
        expect(layout.topBar.y).toBe(0);
        expect(bottom(layout.topBar)).toBe(56);
        expect(layout.exitButton).toMatchObject({ x: 12, width: 48, height: 48 });
        expect(layout.muteButton).toMatchObject({ width: 48, height: 48 });
        expect(layout.deckButton).toMatchObject({ width: 84, height: 48 });
        expect(right(layout.muteButton)).toBe(layout.width - 12);
        expect(right(layout.deckButton)).toBe(layout.muteButton.x - 8);
        expect(layout.status.x).toBe(right(layout.exitButton) + 12);
        expect(intersects(layout.status, layout.enemiesLeft)).toBe(false);
        expect(intersects(layout.status, layout.deckButton)).toBe(false);
        expect(intersects(layout.status, layout.muteButton)).toBe(false);
        expect(intersects(layout.status, layout.exitButton)).toBe(false);
        expect(intersects(layout.enemiesLeft, layout.deckButton)).toBe(false);
        expect(intersects(layout.enemiesLeft, layout.muteButton)).toBe(false);
        expect(intersects(layout.enemiesLeft, layout.exitButton)).toBe(false);
        expect(intersects(layout.deckButton, layout.muteButton)).toBe(false);
        expect(intersects(layout.deckButton, layout.exitButton)).toBe(false);
        expect(intersects(layout.muteButton, layout.exitButton)).toBe(false);
        // Licznik wrogów na środku paska między paskiem statusu a „Talią”.
        expect(layout.enemiesLeft.x + layout.enemiesLeft.width / 2).toBe(layout.width / 2);
        expect(right(layout.status)).toBeLessThanOrEqual(layout.enemiesLeft.x);
        expect(right(layout.enemiesLeft)).toBeLessThanOrEqual(layout.deckButton.x);
      });

      it('arena y 60–240: nazwa nad paskiem życia, oba nad sprite’em wroga', () => {
        expect(layout.arena.y).toBe(ARENA_TOP);
        expect(bottom(layout.arena)).toBe(ARENA_BOTTOM);
        expect(layout.enemyName.y).toBe(ARENA_TOP);
        expect(layout.enemyHealth.y).toBeGreaterThanOrEqual(bottom(layout.enemyName));
        expect(layout.enemySprite.y).toBeGreaterThanOrEqual(bottom(layout.enemyHealth));
        expect(intersects(layout.enemyName, layout.enemyHealth)).toBe(false);
        expect(intersects(layout.enemyName, layout.enemySprite)).toBe(false);
        expect(intersects(layout.enemyHealth, layout.enemySprite)).toBe(false);
      });

      it('stół ma szerokość max 420 i nie nachodzi na bohatera, wroga ani napis', () => {
        expect(layout.table.width).toBeLessThanOrEqual(420);
        expect(layout.prompt.y).toBeGreaterThanOrEqual(ARENA_TOP);
        expect(bottom(layout.prompt)).toBeLessThanOrEqual(layout.table.y);
        for (const element of [
          layout.prompt,
          layout.hero,
          layout.enemyName,
          layout.enemyHealth,
          layout.enemySprite,
        ]) {
          expect(intersects(layout.table, element)).toBe(false);
        }
      });

      it('ręka y 260–530, karty 170×250 nie nachodzą na stosy', () => {
        expect(layout.hand.y).toBe(HAND_TOP);
        expect(bottom(layout.hand)).toBe(HAND_BOTTOM);
        expect(layout.cards).toHaveLength(3);
        for (const card of layout.cards) {
          expect(card.width).toBe(170);
          expect(card.height).toBe(250);
          expect(card.y).toBeGreaterThanOrEqual(HAND_TOP);
          expect(bottom(card)).toBeLessThanOrEqual(HAND_BOTTOM);
          expect(intersects(card, layout.drawPile)).toBe(false);
          expect(intersects(card, layout.discardPile)).toBe(false);
          expect(intersects(card, layout.table)).toBe(false);
          expect(intersects(card, layout.hero)).toBe(false);
          expect(intersects(card, layout.enemySprite)).toBe(false);
        }
      });

      it('stosy 90×126 w rogach, podpis pod stosem, bez nachodzenia', () => {
        expect(layout.drawPile.width).toBe(90);
        expect(layout.drawPile.height).toBe(126);
        expect(layout.discardPile.width).toBe(90);
        expect(layout.discardPile.height).toBe(126);
        expect(layout.drawPile.x).toBe(12);
        expect(right(layout.discardPile)).toBe(layout.width - 12);
        expect(intersects(layout.drawPile, layout.discardPile)).toBe(false);
        expect(layout.drawPileLabel.y).toBeGreaterThanOrEqual(bottom(layout.drawPile));
        expect(layout.discardPileLabel.y).toBeGreaterThanOrEqual(bottom(layout.discardPile));
        expect(intersects(layout.drawPile, layout.drawPileLabel)).toBe(false);
        expect(intersects(layout.discardPile, layout.discardPileLabel)).toBe(false);
        expect(bottom(layout.drawPileLabel)).toBeLessThanOrEqual(HAND_BOTTOM);
      });

      it('wszystkie główne prostokąty mieszczą się w ekranie i nie przecinają', () => {
        const elements: Array<[string, Rect]> = [
          ['status', layout.status],
          ['enemiesLeft', layout.enemiesLeft],
          ['deckButton', layout.deckButton],
          ['muteButton', layout.muteButton],
          ['exitButton', layout.exitButton],
          ['prompt', layout.prompt],
          ['table', layout.table],
          ['hero', layout.hero],
          ['enemyName', layout.enemyName],
          ['enemyHealth', layout.enemyHealth],
          ['enemySprite', layout.enemySprite],
          ['drawPile', layout.drawPile],
          ['discardPile', layout.discardPile],
          ['drawPileLabel', layout.drawPileLabel],
          ['discardPileLabel', layout.discardPileLabel],
          ['endTurnButton', layout.endTurnButton],
        ];
        for (const [, r] of elements) {
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.y).toBeGreaterThanOrEqual(0);
          expect(right(r)).toBeLessThanOrEqual(layout.width);
          expect(bottom(r)).toBeLessThanOrEqual(layout.height);
        }
        for (let i = 0; i < elements.length; i += 1) {
          for (let j = i + 1; j < elements.length; j += 1) {
            const [nameA, a] = elements[i]!;
            const [nameB, b] = elements[j]!;
            expect(
              intersects(a, b),
              `${nameA} przecina ${nameB} przy szerokości ${String(width)}`,
            ).toBe(false);
          }
        }
      });
    });
  }

  it('przyciski paska omijają wycięcie telefonu, a arena zostaje na miejscu (W-190)', () => {
    const plain = layoutBattle(1168, 3);
    const notched = layoutBattle(1168, 3, { top: 0, right: 59, bottom: 21, left: 59 });
    expect(notched.exitButton.x).toBe(71);
    expect(right(notched.muteButton)).toBe(1168 - 71);
    expect(right(notched.status)).toBeLessThanOrEqual(notched.enemiesLeft.x);
    expect(right(notched.enemiesLeft)).toBeLessThanOrEqual(notched.deckButton.x);
    expect(notched.hero).toEqual(plain.hero);
    expect(notched.cards).toEqual(plain.cards);
  });

  it('przy 5 zagranych kartach w ręce miniatury mieszczą się między stosami', () => {
    const layout = layoutBattle(960, 5);
    expect(layout.cards).toHaveLength(5);
    for (const card of layout.cards) {
      expect(intersects(card, layout.drawPile)).toBe(false);
      expect(intersects(card, layout.discardPile)).toBe(false);
    }
  });
});

describe('layoutChoiceButtons (W-85)', () => {
  it('dwa przyciski obok siebie: min. 200×72 i odstęp min. 16', () => {
    const [hit, risk] = layoutChoiceButtons(108, 315, 664, 131, 16);

    expect(hit.width).toBeGreaterThanOrEqual(200);
    expect(risk.width).toBeGreaterThanOrEqual(200);
    expect(hit.height).toBeGreaterThanOrEqual(72);
    expect(risk.height).toBeGreaterThanOrEqual(72);
    expect(risk.x - (hit.x + hit.width)).toBeGreaterThanOrEqual(16);
    expect(hit.y).toBe(risk.y);
    expect(hit.y + hit.height).toBeLessThanOrEqual(315 + 131);
  });

  it('pilnuje minimalnego odstępu nawet przy mniejszym żądaniu', () => {
    const [hit, risk] = layoutChoiceButtons(0, 0, 480, 60, 4);
    expect(risk.x - (hit.x + hit.width)).toBeGreaterThanOrEqual(16);
    expect(hit.height).toBeGreaterThanOrEqual(72);
  });
});
