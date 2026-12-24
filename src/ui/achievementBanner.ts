import Phaser from 'phaser';
import type { AchievementAward } from '../systems/achievements';
import { text } from '../systems/texts';
import { drawAchievementIcon } from './achievementIcon';
import { playSfx } from './sfxPlayer';
import { Sketch } from './sketch';
import { BODY_CHAR_WIDTH } from './textStyles';

export const BANNER_WIDTH = 420;
export const BANNER_HEIGHT = 84;
/** Nad podsumowaniem gry, ale pod okienkiem warsztatu. */
const DEPTH = 1600;
const VISIBLE_MS = 6000;
const TEXT_WIDTH = 320;
const NAME_SIZE = 30;
const ORE_SIZE = 26;

/**
 * Komunikat „Nowe osiągnięcie!” na podsumowaniu gry (W-137). Sam znika po kilku
 * sekundach albo po dotknięciu, bo leży na podsumowaniu.
 */
export class AchievementBanner {
  private readonly root: Phaser.GameObjects.Container;
  private hideTimer: Phaser.Time.TimerEvent | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setDepth(DEPTH).setVisible(false);
  }

  /** Pokazuje zdobyte osiągnięcia; gdy nie ma nowych, nic nie robi. */
  show({ earned, ore }: AchievementAward): void {
    this.hide();
    const first = earned[0];
    if (first === undefined) return;

    const sketch = new Sketch(this.scene, this.root);
    sketch.box(0, 0, BANNER_WIDTH, BANNER_HEIGHT, {
      fill: 0x241f3d,
      stroke: 0xffd166,
      strokeWidth: 4,
      radius: 12,
    });
    drawAchievementIcon(sketch, first, 14, 10, 4, true);
    const many = earned.length > 1;
    sketch.text(
      90,
      10,
      TEXT_WIDTH,
      30,
      text(many ? 'achievements.newMany' : 'achievements.newOne', { n: earned.length }),
      { size: 24, color: '#8ef0b0' },
    );
    const oreText = text('achievements.ore', { n: ore });
    const oreWidth = Math.ceil(oreText.length * ORE_SIZE * BODY_CHAR_WIDTH) + 4;
    sketch.text(
      90,
      40,
      TEXT_WIDTH - oreWidth - 8,
      34,
      text(many ? 'achievements.seeAll' : `achievements.${first.id}.name`),
      { size: many ? 22 : NAME_SIZE, color: '#ffffff' },
    );
    sketch.text(90, 40, TEXT_WIDTH, 34, oreText, { size: ORE_SIZE, color: '#ffd166', align: 'right' });
    sketch.tap(0, 0, BANNER_WIDTH, BANNER_HEIGHT, () => this.hide());

    this.root.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 250 });
    playSfx(this.scene, 'stars');
    this.hideTimer = this.scene.time.delayedCall(VISIBLE_MS, () => this.hide());
  }

  hide(): void {
    this.hideTimer?.remove();
    this.hideTimer = null;
    this.scene.tweens.killTweensOf(this.root);
    this.root.removeAll(true);
    this.root.setVisible(false);
  }

  /** Środek górnej krawędzi komunikatu. */
  setPosition(centerX: number, top: number): void {
    this.root.setPosition(Math.round(centerX - BANNER_WIDTH / 2), Math.round(top));
  }
}
