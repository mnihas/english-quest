import Phaser from 'phaser';
import { ART_SCALE } from '../systems/pixelBuffer';
import { createRng, type Rng } from '../systems/rng';
import type { SaveData } from '../systems/save';
import { isMuted } from '../systems/sfx';
import { speakEnglish } from '../systems/speech';
import { text } from '../systems/texts';
import {
  isVisitorHere,
  pickVisitorLine,
  takeVisitorGift,
  type VisitorLine,
  type VisitorPlace,
} from '../systems/visitor';
import { VISITOR_ART_SIZE, paintVisitor } from '../systems/visitorArt';
import { localDateKey } from '../systems/wordStages';
import { ensureArtTexture } from './artTextures';
import { playSfx } from './sfxPlayer';
import { crispText } from './textResolution';
import { bodyStyle } from './textStyles';

export const VISITOR_SIZE = VISITOR_ART_SIZE * ART_SCALE;

const BLINK_MS = 160;
const BUBBLE_MS = 4500;
const BUBBLE_DEPTH = 1000;
const BUBBLE_PAD = 12;
const BUBBLE_MARGIN = 8;
const BUBBLE_FILL = 0xfff6e4;
const BUBBLE_LINE = 0x3f2631;

export interface VisitorOptions {
  readonly place: VisitorPlace;
  readonly depth: number;
  /** Ile dolnych wierszy rysunku nie widać, np. za murem areny; ostatni jest zawsze pusty. */
  readonly hiddenRows?: number;
  /** Dymek nad głową (domyślnie) albo po prawej stronie. */
  readonly bubbleSide?: 'top' | 'right';
  /** Czy może się teraz odezwać; gdy nie, dotknięty tylko mruga. */
  readonly canTalk: () => boolean;
  /** Dotknięcie, na które nie mógł odpowiedzieć. */
  readonly onMissed?: () => void;
  readonly getSave: () => SaveData;
  readonly setSave: (save: SaveData) => void;
}

/** Czekuś na ekranie gry (W-167): mruga, a dotknięty pokazuje dymek ze zdaniem. */
export class Visitor {
  private readonly image: Phaser.GameObjects.Image;
  private readonly openKey: string;
  private readonly closedKey: string;
  private bubble: Phaser.GameObjects.Container | null = null;
  private bubbleTimer: Phaser.Time.TimerEvent | null = null;
  private line: VisitorLine | null = null;

  /** Losuje, czy Czekuś dziś tu siedzi; własny los nie zmienia ziarna walki. */
  static maybe(scene: Phaser.Scene, options: VisitorOptions): Visitor | null {
    const rng = createRng(Date.now() >>> 0);
    return isVisitorHere(rng) ? new Visitor(scene, options, rng) : null;
  }

  private constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: VisitorOptions,
    private readonly rng: Rng,
  ) {
    this.openKey = ensureArtTexture(scene, 'visitor-open', () => paintVisitor(false));
    this.closedKey = ensureArtTexture(scene, 'visitor-closed', () => paintVisitor(true));
    const visibleRows = VISITOR_ART_SIZE - (options.hiddenRows ?? 1);
    this.image = scene.add
      .image(0, 0, this.openKey)
      .setOrigin(0.5, visibleRows / VISITOR_ART_SIZE)
      .setScale(ART_SCALE)
      .setDepth(options.depth)
      .setCrop(0, 0, VISITOR_ART_SIZE, visibleRows)
      .setInteractive(
        new Phaser.Geom.Rectangle(0, 0, VISITOR_ART_SIZE, visibleRows),
        Phaser.Geom.Rectangle.Contains,
      );
    this.image.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.tapped());
    scene.tweens.add({
      targets: this.image,
      scaleY: ART_SCALE * 0.96,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    scene.time.addEvent({ delay: 3200, loop: true, callback: () => this.blink() });
  }

  /** Środek postaci i linia, na której siedzi. */
  setPosition(centerX: number, bottomY: number): void {
    const x = Math.round(centerX);
    const y = Math.round(bottomY);
    if (x === this.image.x && y === this.image.y) return;
    this.image.setPosition(x, y);
    this.placeBubble();
  }

  setVisible(visible: boolean): void {
    this.image.setVisible(visible);
    if (!visible) this.hideBubble();
  }

  /** Mówi zdanie, a przy pierwszym spotkaniu dnia daje rudę. */
  talk(): void {
    const { place, getSave, setSave } = this.options;
    this.line = pickVisitorLine(place, this.line, this.rng);
    const gift = takeVisitorGift(getSave(), localDateKey(new Date()));
    if (gift.ore > 0) {
      setSave(gift.save);
      playSfx(this.scene, 'stars');
    }
    this.showBubble(this.line, gift.ore);
    if (!isMuted()) speakEnglish(this.line.en);
  }

  hideBubble(): void {
    this.bubbleTimer?.remove();
    this.bubbleTimer = null;
    this.bubble?.destroy();
    this.bubble = null;
  }

  private tapped(): void {
    if (this.options.canTalk()) {
      this.talk();
      return;
    }
    this.blink();
    this.options.onMissed?.();
  }

  private blink(): void {
    this.image.setTexture(this.closedKey);
    this.scene.time.delayedCall(BLINK_MS, () => this.image.setTexture(this.openKey));
  }

  private showBubble(line: VisitorLine, ore: number): void {
    this.hideBubble();
    const rows = [
      crispText(this.scene, 0, 0, line.en, bodyStyle(26, '#3f2631')),
      crispText(this.scene, 0, 0, line.pl, bodyStyle(20, '#6b4a55')),
    ];
    if (ore > 0) {
      rows.push(
        crispText(this.scene, 0, 0, text('mine.orePopup', { n: ore }), bodyStyle(22, '#8a4b00')),
      );
    }
    const width = Math.ceil(Math.max(...rows.map((row) => row.width))) + BUBBLE_PAD * 2;
    const height = Math.ceil(rows.reduce((sum, row) => sum + row.height, 0)) + BUBBLE_PAD;
    const box = this.scene.add.graphics();
    box.fillStyle(BUBBLE_LINE).fillRect(-width / 2 - 3, -height - 3, width + 6, height + 6);
    box.fillStyle(BUBBLE_FILL).fillRect(-width / 2, -height, width, height);
    let y = -height + BUBBLE_PAD / 2;
    for (const row of rows) {
      row.setOrigin(0.5, 0).setPosition(0, Math.round(y));
      y += row.height;
    }
    this.bubble = this.scene.add
      .container(0, 0, [box, ...rows])
      .setSize(width, height)
      .setDepth(BUBBLE_DEPTH);
    this.placeBubble();
    this.bubbleTimer = this.scene.time.delayedCall(BUBBLE_MS, () => this.hideBubble());
  }

  /** Dymek przy postaci, cały na ekranie. */
  private placeBubble(): void {
    const { bubble, image } = this;
    if (bubble === null) return;
    const half = bubble.width / 2 + BUBBLE_MARGIN;
    const beside = this.options.bubbleSide === 'right';
    const wantedX = beside ? image.x + VISITOR_SIZE / 2 + half : image.x;
    const x = Phaser.Math.Clamp(wantedX, half, Math.max(half, this.scene.scale.width - half));
    const top = image.y - image.originY * VISITOR_SIZE;
    bubble.setPosition(
      Math.round(x),
      Math.round(Math.max(bubble.height + BUBBLE_MARGIN, beside ? top + bubble.height : top - 8)),
    );
  }
}
