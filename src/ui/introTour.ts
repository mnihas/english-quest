import Phaser from 'phaser';
import { INTRO_DANCER, INTRO_STEPS, layoutIntro, type IntroStep } from '../systems/intro';
import type { Rect } from '../systems/layout';
import type { MenuLayout } from '../systems/menuLayout';
import { getEnemyLineLang } from '../systems/settings';
import { text } from '../systems/texts';
import type { VisitorHat } from '../systems/visitorArt';
import type { DancePose } from '../systems/visitorDance';
import { DANCE_ART_HEIGHT } from '../systems/visitorDanceArt';
import { PixelButton } from './pixelButton';
import { crispText } from './textResolution';
import { bodySize, bodyStyle } from './textStyles';
import { dancerTexture } from './visitorArtTextures';
import { VisitorVoice, preloadVisitorVoice } from './visitorVoice';

/** Nad mapą i paskiem, pod okienkami. */
const DEPTH = 1400;
const DIM = 0x0a0913;
const DIM_ALPHA = 0.78;
const GOLD = 0xffd166;
const BUBBLE_FILL = 0xfff6e4;
const BUBBLE_LINE = 0x3f2631;
const DOT_OFF = 0xcdbfae;
const TEXT_SIZE = 30;
const WAVE_MS = 450;

export interface IntroTourOptions {
  readonly hat: VisitorHat;
  /** Nowy krok: mapa ma się przesunąć, a potem zawołać `place()`. */
  readonly onStep: (step: IntroStep) => void;
  /** Czy jest lekcja, od której gracz ma zacząć. */
  readonly hasLesson: boolean;
  /** `learn`: gracz wybrał na końcu „Do Szkoły!”. */
  readonly onEnd: (learn: boolean) => void;
}

/**
 * Wprowadzenie do gry (W-199): Czekuś stoi na przyciemnionej mapie, pokazuje jedno
 * miejsce naraz i mówi jedno zdanie. Dalej idzie tylko po dotknięciu „Dalej”.
 */
export class IntroTour {
  private readonly blocker: Phaser.GameObjects.Rectangle;
  private readonly dim: Phaser.GameObjects.Graphics;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly bubble: Phaser.GameObjects.Graphics;
  private readonly line: Phaser.GameObjects.Text;
  private readonly dancer: Phaser.GameObjects.Image;
  private readonly skipButton: PixelButton;
  private readonly nextButton: PixelButton;
  private readonly timer: Phaser.Time.TimerEvent;
  private readonly voice: VisitorVoice;
  private index = 0;
  private armUp = true;
  private open = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: IntroTourOptions,
  ) {
    preloadVisitorVoice(scene, 'intro');
    this.voice = new VisitorVoice(scene);
    // Zasłania mapę, żeby dotknięcie obok przycisków niczego nie wybrało.
    this.blocker = scene.add.rectangle(0, 0, 100, 100, DIM, 0.001).setOrigin(0, 0).setDepth(DEPTH);
    this.blocker.setInteractive(new Phaser.Geom.Rectangle(0, 0, 100, 100), Phaser.Geom.Rectangle.Contains);
    this.dim = scene.add.graphics().setDepth(DEPTH);
    this.ring = scene.add.graphics().setDepth(DEPTH + 1);
    this.bubble = scene.add.graphics().setDepth(DEPTH + 1);
    this.line = crispText(scene, 0, 0, '', bodyStyle(TEXT_SIZE, '#3f2631', { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2)
      .setDepth(DEPTH + 2);
    this.dancer = scene.add
      .image(0, 0, this.texture('right'))
      .setOrigin(0.5, 1)
      .setScale(INTRO_DANCER.height / DANCE_ART_HEIGHT)
      .setDepth(DEPTH + 2);
    this.skipButton = new PixelButton(scene, { label: text('intro.skip'), onClick: () => this.finish(false) });
    this.nextButton = new PixelButton(scene, { label: text('intro.next'), onClick: () => this.next() });
    this.nextButton.setTone('accent');
    for (const button of [this.skipButton, this.nextButton]) button.root.setDepth(DEPTH + 2);
    scene.tweens.add({
      targets: this.ring,
      alpha: 0.35,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.timer = scene.time.addEvent({
      delay: WAVE_MS,
      loop: true,
      callback: () => {
        this.armUp = !this.armUp;
        this.pose();
      },
    });
  }

  /** Pierwszy krok; osobno, bo scena musi już znać to wprowadzenie. */
  start(): void {
    this.show(0);
  }

  isOpen(): boolean {
    return this.open;
  }

  step(): IntroStep {
    return INTRO_STEPS[this.index]!;
  }

  /** Układa wszystko do bieżącego położenia mapy. */
  place(menu: MenuLayout, scroll: number): void {
    if (!this.open) return;
    const { width, height } = menu;
    const l = layoutIntro(this.step(), menu, scroll);
    this.blocker.setSize(width, height);
    (this.blocker.input!.hitArea as Phaser.Geom.Rectangle).setSize(width, height);
    this.drawDim(l.hole, width, height);
    this.drawBubble(l.bubble, l.facesRight);
    this.line
      .setFontSize(bodySize(TEXT_SIZE))
      .setWordWrapWidth(l.bubble.width - 36)
      .setPosition(l.bubble.x + l.bubble.width / 2, l.bubble.y + (l.bubble.height - 20) / 2);
    this.dancer
      .setPosition(l.dancer.x + l.dancer.width / 2, l.dancer.y + l.dancer.height)
      .setFlipX(!l.facesRight);
    for (const [button, place] of [
      [this.skipButton, l.skip],
      [this.nextButton, l.next],
    ] as const) {
      button.setRect(place.x + place.width / 2, place.y + place.height / 2, place.width, place.height, 28);
    }
  }

  private next(): void {
    if (!this.open) return;
    if (this.index === INTRO_STEPS.length - 1) this.finish(this.options.hasLesson);
    else this.show(this.index + 1);
  }

  private show(index: number): void {
    this.index = index;
    this.armUp = true;
    const last = index === INTRO_STEPS.length - 1;
    // Czekuś mówi w języku z ustawienia „Kwestie postaci”, jak wszędzie (W-170).
    this.line.setText(this.step().line[getEnemyLineLang()]);
    const { hasLesson } = this.options;
    this.nextButton.setLabel(text(!last ? 'intro.next' : hasLesson ? 'intro.lesson' : 'intro.play'));
    this.skipButton.setLabel(text(last ? 'intro.map' : 'intro.skip'));
    this.skipButton.setVisible(!last || hasLesson);
    this.pose();
    this.voice.say('intro', this.step().line);
    this.options.onStep(this.step());
  }

  /** Także po „Pomiń” wprowadzenie nie wraca samo. */
  private finish(learn: boolean): void {
    if (!this.open) return;
    this.open = false;
    this.timer.remove();
    this.voice.stop();
    this.scene.tweens.killTweensOf(this.ring);
    // Przycisk znika dopiero po obsłudze swojego dotknięcia.
    this.scene.time.delayedCall(0, () => {
      for (const item of [
        this.blocker,
        this.dim,
        this.ring,
        this.bubble,
        this.line,
        this.dancer,
        this.skipButton.root,
        this.nextButton.root,
      ]) {
        item.destroy();
      }
      this.options.onEnd(learn);
    });
  }

  private pose(): void {
    const raised = this.step().pose === 'point' || this.armUp;
    this.dancer.setTexture(this.texture(raised ? 'right' : 'down'));
  }

  private texture(pose: DancePose): string {
    return dancerTexture(this.scene, this.options.hat, pose);
  }

  private drawDim(hole: Rect | null, width: number, height: number): void {
    this.dim.clear().fillStyle(DIM, DIM_ALPHA);
    this.ring.clear();
    if (hole === null) {
      this.dim.fillRect(0, 0, width, height);
      return;
    }
    const right = hole.x + hole.width;
    const bottom = hole.y + hole.height;
    this.dim.fillRect(0, 0, width, hole.y);
    this.dim.fillRect(0, bottom, width, height - bottom);
    this.dim.fillRect(0, hole.y, hole.x, hole.height);
    this.dim.fillRect(right, hole.y, width - right, hole.height);
    this.ring.lineStyle(5, GOLD, 1).strokeRect(hole.x, hole.y, hole.width, hole.height);
  }

  /** Dymek z ogonkiem w stronę Czekusia i kropkami kroków na dole. */
  private drawBubble(at: Rect, tailRight: boolean): void {
    const g = this.bubble.clear();
    g.fillStyle(BUBBLE_LINE, 1).fillRect(at.x - 4, at.y - 4, at.width + 8, at.height + 8);
    const edge = tailRight ? at.x + at.width : at.x;
    const side = tailRight ? 1 : -1;
    const tailY = at.y + at.height - 44;
    const tail = (color: number, size: number): void => {
      g.fillStyle(color, 1).fillTriangle(
        edge - side * 4,
        tailY - size,
        edge - side * 4,
        tailY + size,
        edge + side * size,
        tailY + size,
      );
    };
    tail(BUBBLE_LINE, 20);
    g.fillStyle(BUBBLE_FILL, 1).fillRect(at.x, at.y, at.width, at.height);
    tail(BUBBLE_FILL, 13);
    const gap = 16;
    const left = at.x + at.width / 2 - ((INTRO_STEPS.length - 1) * gap) / 2;
    INTRO_STEPS.forEach((_, index) => {
      g.fillStyle(index === this.index ? BUBBLE_LINE : DOT_OFF, 1);
      g.fillRect(Math.round(left + index * gap - 4), at.y + at.height - 18, 8, 8);
    });
  }
}
