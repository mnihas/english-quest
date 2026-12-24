import Phaser from 'phaser';
import type { CardPlayResult } from '../systems/battle';
import { cardText, popupLabel } from '../systems/cardText';
import type { HandCard } from '../systems/deck';
import { text } from '../systems/texts';
import type { DeckCard } from '../systems/types';
import type { CardView } from './cardView';
import { factionColor } from './factions';
import { spawnFloatingText } from './floatingText';
import type { TableArea } from './tableArea';
import { crispText } from './textResolution';
import { MIN_BODY_SIZE, bodySize, bodyStyle } from './textStyles';

/** Położenie karty w wachlarzu ręki — do animacji dobierania. */
export interface HandSlot {
  x: number;
  y: number;
}

export interface BattleAnimationsOptions {
  scene: Phaser.Scene;
  hero: Phaser.GameObjects.Image;
  enemy: Phaser.GameObjects.Image;
  tableArea: TableArea;
  cardViews: readonly CardView[];
  /** Karty w ręce (do znalezienia widoku karty po id). */
  getHand: () => readonly HandCard[];
  /** Położenie kart w wachlarzu ręki (liczone w `layout()`). */
  getHandSlots: () => readonly HandSlot[];
  /** Zgłasza początek i koniec dobierania (blokada przycisku wyjścia). */
  onDrawAnimatingChange: () => void;
}

/**
 * Animacje walki: cios, trafienie bohatera, wylatujące napisy, dobieranie,
 * tasowanie i odrzucanie kart. Sam wygląd i ruch — stan gry prowadzi scena.
 */
export class BattleAnimations {
  private readonly scene: Phaser.Scene;
  private readonly hero: Phaser.GameObjects.Image;
  private readonly enemy: Phaser.GameObjects.Image;
  private readonly tableArea: TableArea;
  private readonly cardViews: readonly CardView[];
  private readonly getHand: () => readonly HandCard[];
  private readonly getHandSlots: () => readonly HandSlot[];
  private readonly onDrawAnimatingChange: () => void;

  private drawAnimating = false;
  private drawAnimToken = 0;
  private pendingDrawIds: string[] = [];

  private spriteHalf = 32;
  private handCenterX = 0;
  private handTop = 0;
  private drawPoint = { x: 0, y: 0 };
  private discardPoint = { x: 0, y: 0 };

  constructor(options: BattleAnimationsOptions) {
    this.scene = options.scene;
    this.hero = options.hero;
    this.enemy = options.enemy;
    this.tableArea = options.tableArea;
    this.cardViews = options.cardViews;
    this.getHand = options.getHand;
    this.getHandSlots = options.getHandSlots;
    this.onDrawAnimatingChange = options.onDrawAnimatingChange;
  }

  /** Czy trwa animacja dobierania kart (wtedy nie można wyjść z walki). */
  get isDrawAnimating(): boolean {
    return this.drawAnimating;
  }

  /** Położenie elementów potrzebnych do animacji (po przeliczeniu układu). */
  setLayout(
    spriteHalf: number,
    handCenterX: number,
    handTop: number,
    drawPoint: { x: number; y: number },
    discardPoint: { x: number; y: number },
  ): void {
    this.spriteHalf = spriteHalf;
    this.handCenterX = handCenterX;
    this.handTop = handTop;
    this.drawPoint = drawPoint;
    this.discardPoint = discardPoint;
  }

  /** Karty, które mają zlecieć ze stosu do ręki przy najbliższym rysowaniu ręki. */
  setPendingDraws(ids: string[]): void {
    this.pendingDrawIds = ids;
  }

  /** Wylatujące napisy: obrażenia nad wrogiem, efekty przy bohaterze i ręce. */
  showCardPopups(result: CardPlayResult, card: DeckCard, miniIndex: number): void {
    const fontSize = bodySize(24);

    if (result.damage > 0) {
      spawnFloatingText(this.scene, {
        x: this.enemy.x,
        y: this.enemy.y - this.spriteHalf - 16,
        label: popupLabel('damage', result.damage),
        color: '#ffd166',
        fontSize: fontSize + 4,
      });
    }

    if (result.enemyShieldAbsorbed > 0) {
      spawnFloatingText(this.scene, {
        x: this.enemy.x,
        y: this.enemy.y - this.spriteHalf - 16 - 26,
        label: text('battle.blocked'),
        color: '#aad4ff',
        fontSize,
        delayMs: 40,
      });
    }

    if (result.shieldGained > 0) {
      spawnFloatingText(this.scene, {
        x: this.hero.x - 24,
        y: this.hero.y - this.spriteHalf - 6,
        label: popupLabel('shield', result.shieldGained),
        color: '#aad4ff',
        fontSize,
        delayMs: 80,
      });
    }

    if (result.healed > 0) {
      spawnFloatingText(this.scene, {
        x: this.hero.x + 24,
        y: this.hero.y - this.spriteHalf - 6,
        label: popupLabel('heart', result.healed),
        color: '#ff9fb0',
        fontSize,
        delayMs: 120,
      });
    }

    if (result.drawCount > 0) {
      spawnFloatingText(this.scene, {
        x: this.handCenterX,
        y: this.handTop - 12,
        label: popupLabel('draw', result.drawCount),
        color: '#c9c2ff',
        fontSize,
        delayMs: 160,
      });
    }

    if (result.allyBonus && card.ally !== null) {
      const point = this.tableArea.getMiniPoint(miniIndex);
      spawnFloatingText(this.scene, {
        x: point?.x ?? this.scene.scale.width / 2,
        y: (point?.y ?? this.handTop) - 34,
        label: cardText('battle.popupAlly', {
          n: card.ally.value * Math.max(1, result.strength),
        }),
        color: factionColor(card.faction),
        fontSize,
        delayMs: 60,
      });
    }
  }

  /** Cios w bohatera: czerwony błysk sylwetki i duży napis „-N” nad głową. */
  showHeroHurt(heartsLost: number, delayMs = 0): void {
    this.hero.setTint(0xff4444).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(200, () => {
      if (this.hero.active) this.hero.clearTint();
    });

    spawnFloatingText(this.scene, {
      x: this.hero.x + 24,
      y: this.hero.y - this.spriteHalf - 6,
      label: text('battle.popupDamage', { n: heartsLost }),
      color: '#ff4444',
      fontSize: bodySize(32),
      scaleFrom: 1.3,
      delayMs,
    });
  }

  /** Prosta animacja ciosu: podskok w stronę przeciwnika i mignięcie trafionego. */
  playAttack(
    attacker: Phaser.GameObjects.Image,
    defender: Phaser.GameObjects.Image,
    special: boolean,
  ): void {
    this.scene.tweens.killTweensOf(attacker);
    this.scene.tweens.killTweensOf(defender);

    const startX = attacker.x;
    const startY = attacker.y;
    const direction = defender.x >= startX ? 1 : -1;
    const reach = special ? 34 : 22;
    const lift = special ? 26 : 18;
    const duration = special ? 140 : 110;

    this.scene.tweens.add({
      targets: attacker,
      x: startX + direction * reach,
      y: startY - lift,
      duration,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        attacker.setPosition(startX, startY);
      },
    });

    // Trafiony na chwilę znika — widać, że cios doszedł.
    this.scene.tweens.add({
      targets: defender,
      alpha: 0.15,
      duration: 70,
      yoyo: true,
      repeat: special ? 3 : 2,
      delay: Math.round(duration * 0.6),
      onComplete: () => {
        defender.setAlpha(1);
      },
    });
  }

  /** Karta leci ze stosu do ręki i odwraca się (scaleX 0 → 1). */
  animateDrawnCards(onComplete?: () => void): void {
    this.drawAnimToken += 1;
    const token = this.drawAnimToken;
    if (this.pendingDrawIds.length === 0) {
      if (this.drawAnimating) {
        this.drawAnimating = false;
        this.onDrawAnimatingChange();
      }
      onComplete?.();
      return;
    }
    const ids = this.pendingDrawIds;
    this.pendingDrawIds = [];
    const source = this.drawPoint;

    // W czasie dobierania kart przycisk wyjścia jest nieaktywny (W-84).
    this.drawAnimating = true;
    this.onDrawAnimatingChange();
    this.scene.time.delayedCall(280 + Math.max(0, ids.length - 1) * 40 + 40, () => {
      if (token !== this.drawAnimToken) return;
      this.drawAnimating = false;
      this.onDrawAnimatingChange();
      onComplete?.();
    });

    const hand = this.getHand();
    const slots = this.getHandSlots();
    ids.forEach((id, order) => {
      const index = hand.findIndex((card) => card.id === id);
      const view = this.cardViews[index];
      const slot = slots[index];
      if (view === undefined || slot === undefined || !view.isVisible()) return;

      view.root.setPosition(Math.round(source.x), Math.round(source.y));
      view.root.setScale(0.2, 1);
      view.root.setAngle(0);
      view.root.setAlpha(1);
      this.scene.tweens.add({
        targets: view.root,
        x: Math.round(slot.x),
        y: Math.round(slot.y),
        scaleX: 1,
        scaleY: 1,
        duration: 280,
        delay: order * 40,
        ease: 'Quad.easeOut',
      });
    });
  }

  /** Odrzucone lecą na stos do dobrania + napis „Tasowanie!”. */
  animateShuffle(): void {
    const from = this.discardPoint;
    const to = this.drawPoint;
    for (let index = 0; index < 3; index += 1) {
      const graphics = this.scene.add.graphics().setDepth(1400);
      graphics.fillStyle(0x241e3d, 1);
      graphics.fillRoundedRect(-12, -15, 24, 30, 3);
      graphics.lineStyle(2, 0x8b7fd0, 1);
      graphics.strokeRoundedRect(-12, -15, 24, 30, 3);
      const card = this.scene.add.container(from.x, from.y, [graphics]).setDepth(1400);
      this.scene.tweens.add({
        targets: card,
        x: to.x,
        y: to.y,
        alpha: 0.2,
        duration: 260,
        delay: index * 45,
        ease: 'Quad.easeIn',
        onComplete: () => card.destroy(true),
      });
    }

    const label = crispText(
      this.scene,
      this.handCenterX,
      (from.y + to.y) / 2,
      text('battle.shuffle'),
      bodyStyle(MIN_BODY_SIZE, '#ffd166', {
        align: 'center',
      }),
    )
      .setOrigin(0.5)
      .setPadding(3)
      .setDepth(1401)
      .setAlpha(0);

    this.scene.tweens.add({
      targets: label,
      alpha: { from: 0, to: 1 },
      y: label.y - 14,
      duration: 180,
      yoyo: true,
      hold: 260,
      onComplete: () => label.destroy(),
    });
  }

  /** Koniec tury: karty z ręki lecą na stos odrzuconych. */
  animateHandToDiscard(duration: number, onComplete: () => void): void {
    const visible = this.cardViews.filter((view) => view.isVisible());
    if (visible.length === 0) {
      onComplete();
      return;
    }

    for (const view of visible) {
      this.scene.tweens.killTweensOf(view.root);
      this.scene.tweens.add({
        targets: view.root,
        x: this.discardPoint.x,
        y: this.discardPoint.y,
        scale: 0.3,
        alpha: 0.2,
        duration,
        ease: 'Quad.easeIn',
        onComplete: () => view.setVisible(false),
      });
    }
    this.scene.time.delayedCall(duration + 20, onComplete);
  }
}
