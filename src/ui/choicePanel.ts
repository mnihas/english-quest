import Phaser from 'phaser';
import type { Rect } from '../systems/layout';
import { crispText } from './textResolution';
import { bodySize, bodyStyle } from './textStyles';

export interface ChoiceOption {
  /** Duży napis, np. „Uderz”, „Zagraj”, „Ryzykuj”. */
  readonly title: string;
  /** Podgląd działania, np. „2 obrażenia”. */
  readonly effect: string;
  /** Mniejszy napis pod spodem: „pokona wroga!”, „pudło: 1 punkt ciosu”. */
  readonly detail: string;
}

const FILL = 0x2a2545;
const HIGHLIGHT = 0x4a4270;
const STROKE = 0x8b7fd0;
const RISK_STROKE = 0xffd166;
const TITLE_COLOR = '#f2eeff';
const EFFECT_COLOR = '#8ef0b0';
const RISK_EFFECT_COLOR = '#ffe9a8';
const DETAIL_COLOR = '#ffd166';

/** Jeden przycisk wyboru z wieloma wielkościami napisów (W-85). */
class ChoiceButton {
  readonly root: Phaser.GameObjects.Container;

  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly effectText: Phaser.GameObjects.Text;
  private readonly detailText: Phaser.GameObjects.Text;
  private readonly onClick: () => void;
  private readonly risk: boolean;

  private width = 300;
  private height = 110;
  private enabled = true;

  constructor(scene: Phaser.Scene, risk: boolean, onClick: () => void) {
    this.risk = risk;
    this.onClick = onClick;

    this.graphics = scene.add.graphics();
    this.titleText = crispText(scene, 0, 0, '', bodyStyle(28, TITLE_COLOR, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2);
    this.effectText = crispText(
      scene,
      0,
      0,
      '',
      bodyStyle(24, risk ? RISK_EFFECT_COLOR : EFFECT_COLOR, { align: 'center' }),
    )
      .setOrigin(0.5)
      .setPadding(2);
    this.detailText = crispText(scene, 0, 0, '', bodyStyle(20, DETAIL_COLOR, {
      align: 'center',
      lineSpacing: 0,
    }))
      .setOrigin(0.5, 0)
      .setPadding(2);

    this.root = scene.add.container(0, 0, [
      this.graphics,
      this.titleText,
      this.effectText,
      this.detailText,
    ]);
    this.root.setSize(this.width, this.height);
    this.applyHitArea();

    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.enabled) this.root.setAlpha(0.7);
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!this.enabled) return;
      this.root.setAlpha(1);
      this.onClick();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      this.root.setAlpha(this.enabled ? 1 : 0.85);
    });

    this.draw();
  }

  setRect(rect: Rect): void {
    this.width = Math.max(200, Math.round(rect.width));
    this.height = Math.max(72, Math.round(rect.height));
    this.root.setPosition(Math.round(rect.x + this.width / 2), Math.round(rect.y + this.height / 2));
    this.root.setSize(this.width, this.height);
    this.applyHitArea();
    this.layoutTexts();
    this.draw();
  }

  setContent(option: ChoiceOption): void {
    this.titleText.setText(option.title);
    this.effectText.setText(option.effect);
    this.detailText.setText(option.detail);
    this.layoutTexts();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.root.input !== null) this.root.input.enabled = enabled;
    this.root.setAlpha(enabled ? 1 : 0.85);
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
    if (this.root.input !== null) {
      this.root.input.enabled = visible && this.enabled;
    }
  }

  private layoutTexts(): void {
    const wrap = Math.max(120, this.width - 20);
    this.titleText
      .setFontSize(bodySize(28))
      .setWordWrapWidth(wrap)
      .setPosition(0, Math.round(-this.height * 0.32));
    this.effectText
      .setFontSize(bodySize(24))
      .setWordWrapWidth(wrap)
      .setPosition(0, Math.round(-this.height * 0.04));
    this.detailText
      .setFontSize(bodySize(20))
      .setWordWrapWidth(wrap)
      .setPosition(0, Math.round(this.height * 0.13));
  }

  private applyHitArea(): void {
    this.root.setSize(this.width, this.height);
    if (this.root.input === null) {
      this.root.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, this.width, this.height),
        Phaser.Geom.Rectangle.Contains,
      );
      return;
    }
    const hitArea = this.root.input.hitArea as Phaser.Geom.Rectangle;
    hitArea.x = 0;
    hitArea.y = 0;
    hitArea.width = this.width;
    hitArea.height = this.height;
  }

  private draw(): void {
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    const edge = Math.max(2, Math.round(this.height * 0.08));

    this.graphics.clear();
    this.graphics.fillStyle(FILL, 1);
    this.graphics.fillRect(-halfW, -halfH, this.width, this.height);
    this.graphics.fillStyle(HIGHLIGHT, 0.6);
    this.graphics.fillRect(-halfW, -halfH, this.width, edge);
    this.graphics.fillStyle(0x000000, 0.25);
    this.graphics.fillRect(-halfW, halfH - edge, this.width, edge);
    this.graphics.lineStyle(this.risk ? 4 : 2, this.risk ? RISK_STROKE : STROKE, 1);
    this.graphics.strokeRect(-halfW, -halfH, this.width, this.height);
  }
}

/** Dwa przyciski wyboru po trafionym słowie: „Uderz”/„Zagraj” i „Ryzykuj”. */
export class BattleChoice {
  private readonly hit: ChoiceButton;
  private readonly risk: ChoiceButton;

  constructor(scene: Phaser.Scene, onHit: () => void, onRisk: () => void) {
    this.hit = new ChoiceButton(scene, false, onHit);
    this.risk = new ChoiceButton(scene, true, onRisk);
    this.hit.root.setDepth(1503);
    this.risk.root.setDepth(1503);
    this.hide();
  }

  setRects(hitRect: Rect, riskRect: Rect): void {
    this.hit.setRect(hitRect);
    this.risk.setRect(riskRect);
  }

  show(hit: ChoiceOption, risk: ChoiceOption): void {
    this.hit.setContent(hit);
    this.risk.setContent(risk);
    this.hit.setVisible(true);
    this.risk.setVisible(true);
  }

  hide(): void {
    this.hit.setVisible(false);
    this.risk.setVisible(false);
  }

  setEnabled(enabled: boolean): void {
    this.hit.setEnabled(enabled);
    this.risk.setEnabled(enabled);
  }
}
