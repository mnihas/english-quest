import Phaser from 'phaser';
import type { HandCard } from '../systems/deck';
import { text } from '../systems/texts';
import type { CardView } from './cardView';
import { HintBubble } from './hintBubble';
import { bodySize } from './textStyles';

export interface BattleTutorialOptions {
  scene: Phaser.Scene;
  cardViews: readonly CardView[];
  /** Karty w ręce (do wyboru karty, którą pokazują podpowiedzi). */
  getHand: () => readonly HandCard[];
  /** Czy dziecko widziało już podpowiedzi (zapis `tutorialSeen`). */
  isSeen: () => boolean;
  /** Czy to pierwsza walka pierwszej runy. */
  isFirstEnemy: () => boolean;
  /** Zapisuje, że podpowiedzi były już pokazane. */
  onSeen: () => void;
}

/**
 * Pierwsze trzy podpowiedzi w pierwszej walce pierwszej runy (W-41).
 * Pokazują się po kolei, każda ze strzałką do innego miejsca na karcie.
 * Po pokonaniu pierwszego wroga podpowiedzi nie wracają.
 */
export class BattleTutorial {
  private readonly scene: Phaser.Scene;
  private readonly cardViews: readonly CardView[];
  private readonly getHand: () => readonly HandCard[];
  private readonly isSeen: () => boolean;
  private readonly isFirstEnemy: () => boolean;
  private readonly onSeen: () => void;
  private readonly hint: HintBubble;

  private timers: Phaser.Time.TimerEvent[] = [];
  private step = -1;
  private active = false;
  private cardIndex = 0;
  private shown = false;

  constructor(options: BattleTutorialOptions) {
    this.scene = options.scene;
    this.cardViews = options.cardViews;
    this.getHand = options.getHand;
    this.isSeen = options.isSeen;
    this.isFirstEnemy = options.isFirstEnemy;
    this.onSeen = options.onSeen;
    this.hint = new HintBubble(this.scene);
  }

  /** Startuje podpowiedzi, jeśli to pierwsza walka i jeszcze ich nie było. */
  maybeStart(): void {
    if (this.shown || this.isSeen() || !this.isFirstEnemy()) return;
    this.shown = true;
    this.active = true;
    this.cardIndex = this.pickCard();
    this.showStep(0);
  }

  /** Odświeża położenie dymku po przeliczeniu układu sceny. */
  refreshOnLayout(): void {
    if (!this.active || this.step < 0) return;

    const view = this.cardViews[this.cardIndex];
    if (view === undefined || !view.isVisible()) {
      this.cancel();
      return;
    }

    const kinds = ['word', 'damage', 'ally'] as const;
    const keys = ['tutorial.card', 'tutorial.damage', 'tutorial.ally'] as const;
    const kind = kinds[this.step];
    const key = keys[this.step];
    if (kind === undefined || key === undefined) return;

    const anchor = view.getAnchor(kind);
    const fontSize = bodySize(24);
    const maxWidth = Math.min(this.scene.scale.width * 0.8, 420);
    this.hint.show(
      text(key),
      anchor.x,
      anchor.y,
      view.getTop() - 10,
      fontSize,
      maxWidth,
    );
  }

  /** Chowa podpowiedzi i zatrzymuje ich timery. */
  cancel(): void {
    for (const timer of this.timers) timer.remove(false);
    this.timers = [];
    this.active = false;
    this.step = -1;
    this.hint.hide();
  }

  /** Zapisuje, że dziecko widziało podpowiedzi (żeby nie wracały w kolejnych runach). */
  markSeen(): void {
    if (this.isSeen()) return;
    this.onSeen();
  }

  /** Wybiera kartę z mieczem i sojusznikiem, żeby strzałki wskazywały na istniejące ikony. */
  private pickCard(): number {
    const hand = this.getHand();
    const withDamageAndAlly = hand.findIndex(
      (handCard) =>
        handCard.card.ally !== null &&
        handCard.card.damage +
          (handCard.card.effect?.type === 'damage' ? handCard.card.effect.value : 0) >
          0,
    );
    if (withDamageAndAlly >= 0) return withDamageAndAlly;

    const withDamage = hand.findIndex(
      (handCard) =>
        handCard.card.damage +
          (handCard.card.effect?.type === 'damage' ? handCard.card.effect.value : 0) >
        0,
    );
    return withDamage >= 0 ? withDamage : 0;
  }

  private showStep(step: number): void {
    if (!this.active) return;
    this.step = step;
    this.refreshOnLayout();

    this.timers.push(
      this.scene.time.delayedCall(4000, () => {
        if (!this.active || this.step !== step) return;
        if (step < 2) {
          this.showStep(step + 1);
        } else {
          this.hint.hide();
          this.active = false;
          this.step = -1;
        }
      }),
    );
  }
}
