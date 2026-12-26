import Phaser from 'phaser';
import { layoutGameCard } from '../systems/gameCardLayout';
import { text } from '../systems/texts';
import type { GameEntry } from '../systems/types';
import { placeTopLeftHitArea } from './hitArea';
import { Padlock } from './padlock';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodySize, bodyStyle, titleSize, titleStyle } from './textStyles';

const CARD_FILL = 0x1b1730;
const PLAY_TEXT = '#241a2c';
const CARD_BORDER = 0xffd166;
export const MEDAL_COLORS: Record<string, number> = {
  bronze: 0xcd7f32,
  silver: 0xc0c0c8,
  gold: 0xffd166,
};

/** Medal na karcie: osobno id (do koloru kółka) i przetłumaczony napis. */
export interface GameCardMedal {
  id: string;
  label: string;
}

/** Odstęp dopisku od tabliczki gry. */
const NOTE_GAP = 8;

export interface GameCardConfig {
  entry: GameEntry;
  /** Klucz tekstury obrazka z Kenney (ładowany w BootScene). */
  iconTexture: string;
  onClick: () => void;
}

/**
 * Duże pole mini gry na ekranie wyboru (W-97, W-104): góra jest przezroczysta
 * i pokazuje miejsce na mapie, na dole stoi tabliczka z tytułem, rekordem,
 * medalem i przyciskiem „Graj”. Dotknąć można całego pola. Wygląd i zachowanie są wspólne dla wszystkich gier
 * z `games.json`, więc dodanie następnej gry nie wymaga nowego ekranu.
 */
export class GameCard {
  readonly root: Phaser.GameObjects.Container;

  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly detail: Phaser.GameObjects.Text;
  private readonly medalLabel: Phaser.GameObjects.Text;
  private readonly medalGraphics: Phaser.GameObjects.Graphics;
  private readonly playLabel: Phaser.GameObjects.Text;
  private width = 280;
  private height = 200;
  private pressed = false;
  private medal: GameCardMedal | null = null;
  private readonly padlock: Padlock;
  /** Tabliczka nad polem: po jakiej lekcji gra dostanie nowe zdania (W-189). */
  private readonly note: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, private readonly config: GameCardConfig) {
    this.graphics = scene.add.graphics();
    this.title = crispText(scene, 0, 0, text(config.entry.titleKey), titleStyle(24, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(3);
    this.icon = scene.add.image(0, 0, config.iconTexture);
    this.detail = crispText(scene, 0, 0, '', bodyStyle(24, TEXT_COLORS.body, { align: 'center' }))
      .setOrigin(0.5, 0)
      .setPadding(2);
    this.medalGraphics = scene.add.graphics();
    this.medalLabel = crispText(scene, 0, 0, '', bodyStyle(22, TEXT_COLORS.version, { align: 'center' }))
      .setOrigin(0.5, 0)
      .setPadding(2);

    this.playLabel = crispText(scene, 0, 0, text(config.entry.playKey), titleStyle(16, PLAY_TEXT, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2);

    this.note = crispText(scene, 0, 0, '', bodyStyle(22, TEXT_COLORS.title, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2);
    this.padlock = new Padlock(scene);
    this.padlock.setVisible(false);
    this.root = scene.add.container(0, 0, [
      this.graphics,
      this.title,
      this.icon,
      this.detail,
      this.medalGraphics,
      this.medalLabel,
      this.playLabel,
      this.note,
      this.padlock.root,
    ]);
    placeTopLeftHitArea(this.root, this.width, this.height);
    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.pressed = true;
      this.root.setAlpha(0.8);
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.root.setAlpha(1);
      this.config.onClick();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      this.pressed = false;
      this.root.setAlpha(1);
    });
  }

  /** Palec przesuwa mapę, więc to dotknięcie nie wybiera gry (W-144). */
  cancelPress(): void {
    this.pressed = false;
    this.root.setAlpha(1);
  }

  setDepth(depth: number): void {
    this.root.setDepth(depth);
  }

  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.root.setPosition(Math.round(x), Math.round(y));
    placeTopLeftHitArea(this.root, this.width, this.height);
    this.applyTextWidths();
    this.draw();
  }

  /** Kłódka, którą gracz właśnie otworzył, pęka na jego oczach (W-184). */
  breakLock(onOpen: () => void): void {
    this.padlock.breakOpen(onOpen);
  }

  /** Odświeża teksty po zmianie języka gry (W-93); zamknięta gra ma kłódkę i przycisk do lekcji. */
  refresh(detail: string, medal: GameCardMedal | null, locked: boolean, note = ''): void {
    this.title.setText(text(this.config.entry.titleKey));
    this.playLabel.setText(text(locked ? 'menu.learn' : this.config.entry.playKey));
    this.padlock.setVisible(locked);
    this.detail.setText(detail);
    this.medal = medal;
    this.medalLabel.setText(medal?.label ?? '');
    this.note.setText(note);

    this.title.setFontSize(titleSize(24));
    this.detail.setFontSize(bodySize(24));
    this.medalLabel.setFontSize(bodySize(22));
    this.note.setFontSize(bodySize(22));
    this.applyTextWidths();
    this.draw();
  }

  /** Tabliczka zajmuje miejsce, w którym siada Czekuś. */
  hasNote(): boolean {
    return this.note.text !== '';
  }

  private applyTextWidths(): void {
    const inner = Math.max(40, this.width - 24);
    this.detail.setWordWrapWidth(inner);
    this.medalLabel.setWordWrapWidth(inner);
  }

  private draw(): void {
    const w = this.width;
    const h = this.height;
    const hasMedal = this.medalLabel.text !== '';
    const l = layoutGameCard(
      {
        width: w,
        height: h,
        titleWidth: this.title.width,
        titleHeight: this.title.height,
        detailHeight: this.detail.height,
        medalLabelHeight: this.medalLabel.height,
        medalLabelWidth: this.medalLabel.width,
      },
      hasMedal,
    );

    const { sign, play } = l;
    this.padlock.setPosition(w / 2, Math.max(44, sign.y - 60));
    this.graphics.clear();
    this.graphics.fillStyle(0x000000, 0.28);
    this.graphics.fillRoundedRect(sign.x + 4, sign.y + 6, sign.width - 4, sign.height - 2, 12);
    this.graphics.fillStyle(CARD_FILL, 0.96);
    this.graphics.fillRoundedRect(sign.x, sign.y, sign.width, sign.height, 12);
    this.graphics.lineStyle(4, CARD_BORDER, 1);
    this.graphics.strokeRoundedRect(sign.x, sign.y, sign.width, sign.height, 12);
    this.graphics.fillStyle(0xb07a1e, 1);
    this.graphics.fillRoundedRect(play.x, play.y, play.width, play.height, 8);
    this.graphics.fillStyle(CARD_BORDER, 1);
    this.graphics.fillRoundedRect(play.x, play.y, play.width, play.height - 5, 8);
    if (this.hasNote()) {
      const width = this.note.width + 24;
      const height = this.note.height + 8;
      const top = Math.max(0, sign.y - height - NOTE_GAP);
      this.graphics.fillStyle(CARD_FILL, 0.92);
      this.graphics.fillRoundedRect(Math.round((w - width) / 2), top, width, height, 8);
      this.note.setPosition(w / 2, top + height / 2);
    }
    this.playLabel.setPosition(play.x + play.width / 2, play.y + (play.height - 5) / 2);

    this.title.setPosition(l.titleX, l.titleY);
    this.icon
      .setScale(l.iconScale)
      .setPosition(l.iconX, Math.round(l.iconY));
    this.detail.setPosition(l.detailX, l.detailY);

    this.medalGraphics.clear();
    const color = this.medal === null ? undefined : MEDAL_COLORS[this.medal.id];
    if (hasMedal && color !== undefined && l.medalCircleX !== null && l.medalCircleY !== null) {
      const cx = l.medalCircleX;
      const cy = l.medalCircleY;
      this.medalGraphics.fillStyle(color, 1);
      this.medalGraphics.fillCircle(cx, cy, l.medalCircleRadius);
      this.medalGraphics.lineStyle(2, 0x14121f, 1);
      this.medalGraphics.strokeCircle(cx, cy, l.medalCircleRadius);
      this.medalLabel.setPosition(l.medalLabelX, l.medalLabelY);
    } else {
      this.medalLabel.setPosition(w / 2, l.medalLabelY);
    }
  }
}
