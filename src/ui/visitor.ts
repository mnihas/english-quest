import Phaser from 'phaser';
import { ART_SCALE } from '../systems/pixelBuffer';
import { createRng, type Rng } from '../systems/rng';
import type { SaveData } from '../systems/save';
import { getEnemyLineLang } from '../systems/settings';
import { text } from '../systems/texts';
import {
  isVisitorHere,
  pickVisitorLine,
  meetVisitor,
  meetingsToPrize,
  visitorHat,
  type VisitorLine,
  type VisitorMeeting,
  type VisitorPlace,
} from '../systems/visitor';
import { VISITOR_ART_SIZE } from '../systems/visitorArt';
import { localDateKey } from '../systems/wordStages';
import { playSfx } from './sfxPlayer';
import { speechBubble, speechRow } from './visitorBubble';
import { crispText } from './textResolution';
import { bodyStyle } from './textStyles';
import { visitorTexture } from './visitorArtTextures';
import { VisitorVoice, preloadVisitorVoice } from './visitorVoice';

export const VISITOR_SIZE = VISITOR_ART_SIZE * ART_SCALE;

const BLINK_MS = 160;
const BUBBLE_MS = 4500;
const TALK_CHECK_MS = 250;
const BUBBLE_MARGIN = 8;

export interface VisitorOptions {
  readonly place: VisitorPlace;
  readonly depth: number;
  /** Ile dolnych wierszy rysunku nie widać, np. za murem areny; ostatni jest zawsze pusty. */
  readonly hiddenRows?: number;
  /** Dymek nad głową (domyślnie), po prawej albo pod postacią. */
  readonly bubbleSide?: 'top' | 'right' | 'bottom';
  /** Czy może się teraz odezwać; gdy nie, dotknięty tylko mruga. */
  readonly canTalk: () => boolean;
  /** Dymek zniknął sam, po przeczytaniu. */
  readonly onQuiet?: () => void;
  /** Dotknięcie, na które nie mógł odpowiedzieć. */
  readonly onMissed?: () => void;
  /** Dymek, który wisi, gdy Czekuś nic nie mówi: prośba na mapie (W-200). */
  readonly idleBubble?: () => Phaser.GameObjects.Container;
  /** Najedzony śpi, dopóki go nie dotknąć (W-201). */
  readonly asleep?: boolean;
  readonly getSave: () => SaveData;
  readonly setSave: (save: SaveData) => void;
}

/** Czekuś na ekranie gry (W-167): mruga, a dotknięty pokazuje dymek ze zdaniem. */
export class Visitor {
  private readonly image: Phaser.GameObjects.Image;
  private openKey = '';
  private closedKey = '';
  private bubble: Phaser.GameObjects.Container | null = null;
  private idle: Phaser.GameObjects.Container | null = null;
  private bubbleTimer: Phaser.Time.TimerEvent | null = null;
  private line: VisitorLine | null = null;
  private readonly voice: VisitorVoice;

  /** Losuje, czy Czekuś dziś tu siedzi; własny los nie zmienia ziarna walki. */
  static maybe(scene: Phaser.Scene, options: VisitorOptions): Visitor | null {
    const rng = createRng(Date.now() >>> 0);
    if (!isVisitorHere(rng)) return null;
    preloadVisitorVoice(scene, options.place);
    return new Visitor(scene, options, rng);
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: VisitorOptions,
    private readonly rng: Rng,
  ) {
    this.wearHat();
    this.idle = options.idleBubble?.() ?? null;
    const visibleRows = VISITOR_ART_SIZE - (options.hiddenRows ?? 1);
    this.image = scene.add
      .image(0, 0, this.restKey())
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
    this.voice = new VisitorVoice(scene);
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

  /** Rysuje od nowa dymek z prośbą, gdy zmieniła się jego treść. */
  refreshIdle(): void {
    this.idle?.destroy();
    this.idle = this.options.idleBubble?.() ?? null;
    this.idle?.setVisible(this.bubble === null && this.image.visible);
    this.placeBubble();
  }

  setVisible(visible: boolean): void {
    this.image.setVisible(visible);
    if (!visible) this.hideBubble();
    else if (this.bubble === null) this.idle?.setVisible(true);
  }

  private restKey(): string {
    return this.options.asleep === true && this.bubble === null ? this.closedKey : this.openKey;
  }

  /** Bierze rysunki z czapką z ostatniej nagrody (W-168). */
  private wearHat(): void {
    const hat = visitorHat(this.options.getSave().visitor);
    this.openKey = visitorTexture(this.scene, hat);
    this.closedKey = visitorTexture(this.scene, hat, 'closed');
  }

  /** Mówi zdanie sam od siebie; za spotkanie liczy się dopiero dotknięcie. */
  chat(): void {
    this.line = pickVisitorLine(this.options.place, this.line, this.rng);
    this.showBubble(this.line, null);
    this.voice.say(this.options.place, this.line);
  }

  /** Mówi zdanie i daje to, co należy się za spotkanie. */
  talk(): void {
    const { place, getSave, setSave } = this.options;
    this.line = pickVisitorLine(place, this.line, this.rng);
    const before = getSave();
    const meeting = meetVisitor(before, place, localDateKey(new Date()));
    if (meeting.save !== before) {
      setSave(meeting.save);
      playSfx(this.scene, meeting.prize === null ? 'stars' : 'win');
    }
    if (meeting.prize !== null) {
      this.wearHat();
    }
    this.showBubble(this.line, meeting);
    this.voice.say(this.options.place, this.line);
  }

  /** Chowa dymek i ucina zdanie. */
  hideBubble(): void {
    this.voice.stop();
    this.bubbleTimer?.remove();
    this.bubbleTimer = null;
    this.bubble?.destroy();
    this.bubble = null;
    this.idle?.setVisible(this.image.visible);
    this.image.setTexture(this.restKey());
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
    this.scene.time.delayedCall(BLINK_MS, () => this.image.setTexture(this.restKey()));
  }

  private showBubble(line: VisitorLine, meeting: VisitorMeeting | null): void {
    this.hideBubble();
    const rows = [speechRow(this.scene, line[getEnemyLineLang()])];
    if (meeting !== null) this.addGiftRows(rows, meeting);
    this.bubble = speechBubble(this.scene, rows);
    this.idle?.setVisible(false);
    this.image.setTexture(this.openKey);
    this.placeBubble();
    this.closeBubbleAfter(BUBBLE_MS);
  }

  /** Dymek czeka, aż Czekuś skończy mówić. */
  private closeBubbleAfter(delay: number): void {
    this.bubbleTimer = this.scene.time.delayedCall(delay, () => {
      if (this.voice.isTalking()) {
        this.closeBubbleAfter(TALK_CHECK_MS);
        return;
      }
      this.hideBubble();
      this.options.onQuiet?.();
    });
  }

  private addGiftRows(
    rows: Phaser.GameObjects.Text[],
    { save, ore, coins, prize, souvenir }: VisitorMeeting,
  ): void {
    const gifts: string[] = [];
    if (prize !== null) {
      gifts.push(text(prize.hat === 'crown' ? 'visitor.crown' : 'visitor.newHat'));
    }
    if (souvenir) {
      const name = text(`trophies.souvenir.${this.options.place}.name`);
      gifts.push(text('visitor.souvenir', { name }));
    }
    if (ore > 0) gifts.push(text('mine.orePopup', { n: ore }));
    if (coins > 0) gifts.push(text('visitor.coins', { n: coins }));
    for (const gift of gifts) rows.push(crispText(this.scene, 0, 0, gift, bodyStyle(22, '#8a4b00')));
    const left = meetingsToPrize(save.visitor);
    if (left !== null) {
      const label = text('visitor.nextPrize', { n: left });
      rows.push(crispText(this.scene, 0, 0, label, bodyStyle(20, '#5a4a8a')));
    }
  }

  /** Dymek przy postaci, cały na ekranie. */
  private placeBubble(): void {
    if (this.bubble !== null) this.place(this.bubble);
    if (this.idle !== null) this.place(this.idle);
  }

  private place(bubble: Phaser.GameObjects.Container): void {
    const { image } = this;
    const half = bubble.width / 2 + BUBBLE_MARGIN;
    const side = this.options.bubbleSide ?? 'top';
    const wantedX = side === 'right' ? image.x + VISITOR_SIZE / 2 + half : image.x;
    const x = Phaser.Math.Clamp(wantedX, half, Math.max(half, this.scene.scale.width - half));
    const top = image.y - image.originY * VISITOR_SIZE;
    const bottom = {
      top: Math.max(bubble.height + BUBBLE_MARGIN, top - 8),
      right: top + bubble.height,
      bottom: image.y + 8 + bubble.height,
    }[side];
    bubble.setPosition(Math.round(x), Math.round(bottom));
  }
}
