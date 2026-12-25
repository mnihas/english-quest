import Phaser from 'phaser';
import { voiceManifestUrl } from '../systems/assets';
import { ART_SCALE } from '../systems/pixelBuffer';
import { createRng, type Rng } from '../systems/rng';
import type { SaveData } from '../systems/save';
import { getEnemyLineLang } from '../systems/settings';
import { isMuted } from '../systems/sfx';
import {
  cancelSpeech,
  getSpeechCount,
  isSpeechSupported,
  speakEnglish,
  speakPolish,
} from '../systems/speech';
import { text } from '../systems/texts';
import {
  isVisitorHere,
  pickVisitorLine,
  meetVisitor,
  meetingsToPrize,
  visitorHat,
  visitorVoiceKey,
  type VisitorLine,
  type VisitorMeeting,
  type VisitorPlace,
} from '../systems/visitor';
import { VISITOR_ART_SIZE, paintVisitor } from '../systems/visitorArt';
import { getVoiceManifest, voiceFileFor } from '../systems/voices';
import { localDateKey } from '../systems/wordStages';
import { ensureArtTexture } from './artTextures';
import { playSfx } from './sfxPlayer';
import { crispText } from './textResolution';
import { bodyStyle } from './textStyles';
import { VoiceFilePlayer } from './voiceFilePlayer';

export const VISITOR_SIZE = VISITOR_ART_SIZE * ART_SCALE;

const BLINK_MS = 160;
const BUBBLE_MS = 4500;
const TALK_CHECK_MS = 250;
/** Ile czekamy na listę nagrań, zanim odezwie się przeglądarka. */
const MANIFEST_TIMEOUT_MS = 4000;
const BUBBLE_DEPTH = 1000;
const BUBBLE_PAD = 12;
const BUBBLE_MARGIN = 8;
/** Dłuższe zdanie zawija się w dymku. */
const BUBBLE_TEXT_WIDTH = 280;
const BUBBLE_FILL = 0xfff6e4;
const BUBBLE_LINE = 0x3f2631;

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
  readonly getSave: () => SaveData;
  readonly setSave: (save: SaveData) => void;
}

/** Czekuś na ekranie gry (W-167): mruga, a dotknięty pokazuje dymek ze zdaniem. */
export class Visitor {
  private readonly image: Phaser.GameObjects.Image;
  private openKey = '';
  private closedKey = '';
  private bubble: Phaser.GameObjects.Container | null = null;
  private bubbleTimer: Phaser.Time.TimerEvent | null = null;
  private line: VisitorLine | null = null;
  private readonly voice: VoiceFilePlayer;
  /** Numer wypowiedzi; po zmianie dalszy ciąg poprzedniej jest pomijany. */
  private speechTurn = 0;
  private talking = false;
  /** Licznik mowy przeglądarki, gdy Czekuś zaczął mówić. */
  private speechCount = 0;

  /** Losuje, czy Czekuś dziś tu siedzi; własny los nie zmienia ziarna walki. */
  static maybe(scene: Phaser.Scene, options: VisitorOptions): Visitor | null {
    const rng = createRng(Date.now() >>> 0);
    return isVisitorHere(rng) ? new Visitor(scene, options, rng) : null;
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: VisitorOptions,
    private readonly rng: Rng,
  ) {
    this.wearHat();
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
    this.voice = new VoiceFilePlayer(scene);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.keepQuiet, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.keepQuiet, this);
      this.speechTurn += 1;
      this.voice.destroy();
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

  /** Bierze rysunki z czapką z ostatniej nagrody (W-168). */
  private wearHat(): void {
    const hat = visitorHat(this.options.getSave().visitor);
    this.openKey = ensureArtTexture(this.scene, `visitor-${hat}-open`, () =>
      paintVisitor(false, hat),
    );
    this.closedKey = ensureArtTexture(this.scene, `visitor-${hat}-closed`, () =>
      paintVisitor(true, hat),
    );
  }

  /** Mówi zdanie sam od siebie; za spotkanie liczy się dopiero dotknięcie. */
  chat(): void {
    this.line = pickVisitorLine(this.options.place, this.line, this.rng);
    this.showBubble(this.line, null);
    this.say(this.line);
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
      this.image.setTexture(this.openKey);
    }
    this.showBubble(this.line, meeting);
    this.say(this.line);
  }

  /** Puszcza nagranie (W-170); gdy go brak, mówi przeglądarka. */
  private say(line: VisitorLine): void {
    this.stopVoice();
    if (isMuted()) return;
    if (isSpeechSupported()) cancelSpeech();
    const lang = getEnemyLineLang();
    const turn = this.speechTurn;
    this.speechCount = getSpeechCount();
    this.talking = true;
    const isCurrent = (): boolean => turn === this.speechTurn && this.scene.sys.isActive();
    const finish = (): void => {
      if (isCurrent()) this.talking = false;
    };
    const fallback = (): void => {
      finish();
      if (lang === 'en') speakEnglish(line.en);
      else speakPolish(line.pl);
    };
    const key = visitorVoiceKey(this.options.place, line, lang);
    // Lista nagrań może się jeszcze pobierać, gdy Czekuś odzywa się pierwszy raz.
    let started = false;
    const start = (file: string | null): void => {
      if (started || !isCurrent()) return;
      started = true;
      if (file === null) fallback();
      else this.voice.play(file, isCurrent, fallback, finish);
    };
    void getVoiceManifest(voiceManifestUrl()).then((manifest) =>
      start(voiceFileFor(manifest, { key, lang })),
    );
    this.scene.time.delayedCall(MANIFEST_TIMEOUT_MS, () => start(null));
  }

  private stopVoice(): void {
    this.speechTurn += 1;
    this.talking = false;
    this.voice.stop();
  }

  /** Milknie po wyciszeniu i gdy gra zaczyna czytać coś innego. */
  private keepQuiet(): void {
    if (this.talking && (isMuted() || getSpeechCount() !== this.speechCount)) this.stopVoice();
  }

  /** Chowa dymek i ucina zdanie. */
  hideBubble(): void {
    this.stopVoice();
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

  private showBubble(line: VisitorLine, meeting: VisitorMeeting | null): void {
    this.hideBubble();
    const rows = [
      crispText(this.scene, 0, 0, line[getEnemyLineLang()], bodyStyle(26, '#3f2631')),
    ];
    if (meeting !== null) this.addGiftRows(rows, meeting);
    for (const row of rows) row.setAlign('center').setWordWrapWidth(BUBBLE_TEXT_WIDTH);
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
    this.closeBubbleAfter(BUBBLE_MS);
  }

  /** Dymek czeka, aż Czekuś skończy mówić. */
  private closeBubbleAfter(delay: number): void {
    this.bubbleTimer = this.scene.time.delayedCall(delay, () => {
      if (this.talking) {
        this.closeBubbleAfter(TALK_CHECK_MS);
        return;
      }
      this.hideBubble();
      this.options.onQuiet?.();
    });
  }

  private addGiftRows(
    rows: Phaser.GameObjects.Text[],
    { save, ore, coins, prize }: VisitorMeeting,
  ): void {
    const gifts: string[] = [];
    if (prize !== null) {
      gifts.push(text(prize.hat === 'crown' ? 'visitor.crown' : 'visitor.newHat'));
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
    const { bubble, image } = this;
    if (bubble === null) return;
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
