import type Phaser from 'phaser';
import type { StrikeResult } from '../systems/mineStrike';
import { ART_SCALE } from '../systems/pixelBuffer';
import { text } from '../systems/texts';
import type { VisitorHat } from '../systems/visitorArt';
import type { VisitorDig } from '../systems/visitorFinds';
import type { MineStrikeData } from '../systems/types';
import { rockTexture } from './mineBackdrop';
import { MineFindView } from './mineFindView';
import { ModalPanel } from './modalPanel';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodySize, bodyStyle, titleStyle } from './textStyles';
import { visitorTexture } from './visitorArtTextures';

/** Pod odłamkami skały (1100), a nad skałami, przyciskami i bohaterem. */
const PANEL_DEPTH = 900;
const PANEL_WIDTH = 620;
const PANEL_HEIGHT = 350;
const ROCK_WIDTH = 168;
const ROCK_HEIGHT = 114;
const BAR_HEIGHT = 40;
/** Czekuś stoi z prawej strony skały i patrzy. */
const VISITOR_OFFSET = 170;
const PIP_SIZE = 18;
const PIP_GAP = 10;

const BAR_COLOR = 0x3a3350;
const GOOD_COLOR = 0x2f8f57;
const PERFECT_COLOR = 0xffd166;
const MARKER_COLOR = 0xffffff;
const EDGE_COLOR = 0x0a0913;

const RESULT_COLORS: Record<StrikeResult, string> = {
  perfect: TEXT_COLORS.title,
  good: TEXT_COLORS.good,
  miss: TEXT_COLORS.body,
};

export interface StrikeView {
  readonly level: number;
  readonly rules: MineStrikeData;
  /** Ile już odkopano z następnej zguby; null = teraz nie ma nowej, więc bez kwadracików. */
  readonly dug: number | null;
  readonly hat: VisitorHat;
}

/**
 * Okienko uderzenia w złotą żyłę (W-196): złota skała ze zgubą, Czekuś, kwadraciki
 * z postępem kopania, pasek z zielonym i złotym polem oraz znacznik.
 * Dotknięcie działa w dowolnym miejscu ekranu.
 */
export class MineStrikePanel {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly rock: Phaser.GameObjects.Image;
  private readonly visitor: Phaser.GameObjects.Image;
  private readonly pips: Phaser.GameObjects.Graphics;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly marker: Phaser.GameObjects.Graphics;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly findView: MineFindView;
  private opened = false;
  private view: StrikeView | null = null;
  private dug: number | null = null;
  private position = 0;
  private barLeft = 0;
  private barTop = 0;
  private barWidth = 1;
  private center = { x: 0, y: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    onTap: () => void,
  ) {
    this.modal = new ModalPanel(scene, { backdropDepth: PANEL_DEPTH, onBackdropDown: onTap });
    const label = (style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text =>
      crispText(scene, 0, 0, '', style)
        .setOrigin(0.5, 0.5)
        .setPadding(3)
        .setDepth(PANEL_DEPTH + 2)
        .setVisible(false);
    this.title = label(titleStyle(18, TEXT_COLORS.title, { align: 'center' }));
    this.hint = label(bodyStyle(30, TEXT_COLORS.body, { align: 'center' }));
    const image = (): Phaser.GameObjects.Image =>
      scene.add
        .image(0, 0, '__DEFAULT')
        .setScale(ART_SCALE)
        .setDepth(PANEL_DEPTH + 2)
        .setVisible(false);
    this.rock = image();
    this.visitor = image();
    this.pips = scene.add.graphics().setDepth(PANEL_DEPTH + 2).setVisible(false);
    this.bar = scene.add.graphics().setDepth(PANEL_DEPTH + 2).setVisible(false);
    this.marker = scene.add.graphics().setDepth(PANEL_DEPTH + 3).setVisible(false);
    this.findView = new MineFindView(scene, PANEL_DEPTH + 2);
  }

  open(view: StrikeView): void {
    this.opened = true;
    this.view = view;
    this.dug = view.dug;
    this.position = 0;
    this.title.setText(text('mine.strike.title'));
    this.hint.setText(text('mine.strike.hint')).setColor(TEXT_COLORS.body);
    this.rock
      .setTexture(rockTexture(this.scene, ROCK_WIDTH, ROCK_HEIGHT, view.level, true, 0))
      .setScale(ART_SCALE);
    this.visitor.setTexture(visitorTexture(this.scene, view.hat));
    this.modal.show();
    this.setPartsVisible(true);
  }

  close(): void {
    this.opened = false;
    this.modal.hide();
    this.setPartsVisible(false);
    this.findView.hide();
  }

  /** Znacznik zostaje tam, gdzie zatrzymał go gracz; odkopana zguba zajmuje całe okienko (W-198). */
  showResult(result: StrikeResult, dig: VisitorDig, note: string): void {
    if (dig.found === null || this.view === null) {
      if (this.dug !== null) this.dug = dig.visitor.dug;
      this.hint.setText(text(`mine.strike.${result}`)).setColor(RESULT_COLORS[result]);
      this.drawPips();
      return;
    }
    this.setPartsVisible(false);
    this.findView.show({ find: dig.found, again: dig.again, hat: this.view.hat, note });
    this.layout(this.scene.scale.width, this.scene.scale.height);
    this.findView.play();
  }

  setMarker(position: number): void {
    this.position = position;
    this.drawMarker();
  }

  /** Środek skały na ekranie, dla odłamków. */
  rockCenter(): { readonly x: number; readonly y: number } {
    return this.center;
  }

  layout(width: number, height: number): void {
    if (!this.opened) return;
    const panelWidth = Math.min(width - 48, PANEL_WIDTH);
    const panelHeight = Math.min(height - 48, PANEL_HEIGHT);
    const middle = Math.round(width / 2);
    const top = Math.round((height - panelHeight) / 2);
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(Math.round((width - panelWidth) / 2), top, panelWidth, panelHeight);

    this.center = { x: middle, y: top + 126 };
    this.title.setPosition(middle, top + 36);
    this.rock.setPosition(this.center.x, this.center.y);
    this.visitor.setPosition(middle + VISITOR_OFFSET, this.center.y);
    this.hint.setFontSize(bodySize(30)).setPosition(middle, top + panelHeight - 48);

    this.barWidth = panelWidth - 72;
    this.barLeft = middle - Math.round(this.barWidth / 2);
    this.barTop = top + panelHeight - 142;
    this.drawPips();
    this.drawBar();
    this.drawMarker();
    this.findView.layout(middle, top, panelWidth);
  }

  private setPartsVisible(visible: boolean): void {
    for (const part of [
      this.title,
      this.rock,
      this.visitor,
      this.pips,
      this.bar,
      this.marker,
      this.hint,
    ]) {
      part.setVisible(visible);
    }
  }

  /** Kwadraciki po lewej od skały: ile jeszcze trzeba kopać. */
  private drawPips(): void {
    if (this.view === null) return;
    const { digToFind } = this.view.rules;
    const step = PIP_SIZE + PIP_GAP;
    const x = this.center.x - VISITOR_OFFSET - PIP_SIZE / 2;
    const bottom = this.center.y + (digToFind * step - PIP_GAP) / 2 - PIP_SIZE;
    this.pips.clear();
    if (this.dug === null) return;
    for (let index = 0; index < digToFind; index += 1) {
      const y = Math.round(bottom - index * step);
      this.pips.fillStyle(EDGE_COLOR, 1);
      this.pips.fillRect(x - 3, y - 3, PIP_SIZE + 6, PIP_SIZE + 6);
      this.pips.fillStyle(index < this.dug ? PERFECT_COLOR : BAR_COLOR, 1);
      this.pips.fillRect(x, y, PIP_SIZE, PIP_SIZE);
    }
  }

  private drawBar(): void {
    if (this.view === null) return;
    const { rules } = this.view;
    this.bar.clear();
    this.bar.fillStyle(EDGE_COLOR, 1);
    this.bar.fillRect(this.barLeft - 4, this.barTop - 4, this.barWidth + 8, BAR_HEIGHT + 8);
    for (const [half, color] of [
      [0.5, BAR_COLOR],
      [rules.goodHalf, GOOD_COLOR],
      [rules.perfectHalf, PERFECT_COLOR],
    ] as const) {
      const fieldWidth = Math.round(this.barWidth * half * 2);
      const left = this.barLeft + Math.round((this.barWidth - fieldWidth) / 2);
      this.bar.fillStyle(color, 1);
      this.bar.fillRect(left, this.barTop, fieldWidth, BAR_HEIGHT);
    }
  }

  private drawMarker(): void {
    const x = this.barLeft + Math.round(this.barWidth * this.position);
    this.marker.clear();
    this.marker.fillStyle(EDGE_COLOR, 1);
    this.marker.fillRect(x - 6, this.barTop - 12, 12, BAR_HEIGHT + 24);
    this.marker.fillStyle(MARKER_COLOR, 1);
    this.marker.fillRect(x - 3, this.barTop - 9, 6, BAR_HEIGHT + 18);
  }
}
