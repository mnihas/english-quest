import Phaser from 'phaser';
import { layoutMineWorkshop, type MineWorkshopLayout } from '../systems/mineLayout';
import {
  WORKSHOP_BUY_DELAY_MS,
  inputReadyAt,
  isInputReady,
} from '../systems/mineTiming';
import { text } from '../systems/texts';
import type { MineData } from '../systems/types';
import type { MineSaveState } from '../systems/mine';
import {
  UPGRADE_IDS,
  clampUpgradeLevel,
  upgradeDisplayValue,
  upgradeOffer,
  type UpgradeId,
  type UpgradeOffer,
} from '../systems/workshop';
import { placeTopLeftHitArea } from './hitArea';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';
import { playSfx } from './sfxPlayer';
import type { SafeAreaInsets } from './safeArea';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodySize, bodyStyle, titleStyle } from './textStyles';
import { workshopArtTexture } from './workshopArtTextures';

const BACKDROP_DEPTH = 1700;
const PANEL_DEPTH = 1701;
const CONTENT_DEPTH = 1702;
const CONTENT_TEXT_DEPTH = 1703;
const BUTTON_DEPTH = 1704;

const CARD_FILL = 0x241f3d;
const CARD_STROKE = 0x4a4270;
const ACCENT = 0xffd166;
const DISABLED_TEXT = '#c9c1f0';
const ACTIVE_TEXT = '#241a2c';

/** Skala rysunku 16×16 w karcie (96×96, W-111). */
export const WORKSHOP_ART_SCALE = 6;
/** Rysunek rośnie na chwilę po zakupie do 1.15 rozmiaru (W-111). */
export const WORKSHOP_POP_SCALE = 1.15;
export const WORKSHOP_POP_MS = 200;

export interface MineWorkshopCallbacks {
  getConfig: () => MineData;
  getMine: () => MineSaveState;
  getMasteredWords: () => number;
  /** Kupuje ulepszenie i zapisuje stan; zwraca true, gdy zakup się udał. */
  onBuy: (id: UpgradeId) => boolean;
  onClose: () => void;
}

/** Przycisk ulepszenia w karcie warsztatu (kolory i czcionki z UI.md 5.5). */
class WorkshopButton {
  readonly root: Phaser.GameObjects.Container;

  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private enabled = false;
  private pressed = false;

  constructor(
    scene: Phaser.Scene,
    private readonly onClick: () => void,
  ) {
    this.graphics = scene.add.graphics();
    this.label = crispText(scene, 0, 0, '', bodyStyle(22, DISABLED_TEXT, { align: 'center' }))
      .setOrigin(0.5)
      .setPadding(2);
    this.root = scene.add.container(0, 0, [this.graphics, this.label]);
    this.root.setDepth(BUTTON_DEPTH);
    placeTopLeftHitArea(this.root, 1, 1);
    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.enabled) return;
      this.pressed = true;
      this.root.setAlpha(0.75);
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.root.setAlpha(1);
      if (this.enabled) this.onClick();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.root.setAlpha(1);
    });
  }

  setRect(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    enabled: boolean,
    fontSize: number,
  ): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    this.enabled = enabled;
    this.pressed = false;
    this.root.setPosition(Math.round(x), Math.round(y));
    this.root.setAlpha(1);
    if (this.root.input !== null) this.root.input.enabled = enabled;
    placeTopLeftHitArea(this.root, w, h);
    this.label
      .setText(label)
      .setFontSize(bodySize(fontSize))
      .setColor(enabled ? ACTIVE_TEXT : DISABLED_TEXT)
      .setWordWrapWidth(Math.max(24, w - 12))
      .setPosition(Math.round(w / 2), Math.round(h / 2));

    const g = this.graphics;
    g.clear();
    const edge = Math.max(2, Math.round(h * 0.08));
    g.fillStyle(enabled ? ACCENT : 0x2a2545, 1);
    g.fillRect(0, 0, w, h);
    g.fillStyle(enabled ? 0xffe6a3 : 0x3a3558, 0.6);
    g.fillRect(0, 0, w, edge);
    g.fillStyle(0x000000, 0.25);
    g.fillRect(0, h - edge, w, edge);
    g.lineStyle(Math.max(2, Math.round(h * 0.05)), enabled ? ACCENT : CARD_STROKE, 1);
    g.strokeRect(0, 0, w, h);
  }
}

/**
 * Okienko warsztatu przy kopalni (W-111): trzy karty ulepszeń (kilof, lampa,
 * podpora), licznik rudy i zakup za jedno dotknięcie. Rysunki i kolory
 * pochodzą z `workshopArt.json`; zapisem zajmuje się scena przez `onBuy`.
 */
export class MineWorkshop {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly oreLabel: Phaser.GameObjects.Text;
  private readonly oreValue: Phaser.GameObjects.Text;
  private readonly cardsGraphics: Phaser.GameObjects.Graphics;
  private readonly artImages: Phaser.GameObjects.Image[] = [];
  private readonly nameTexts: Phaser.GameObjects.Text[] = [];
  private readonly descTexts: Phaser.GameObjects.Text[] = [];
  private readonly valueTexts: Phaser.GameObjects.Text[] = [];
  private readonly nextValueTexts: Phaser.GameObjects.Text[] = [];
  private readonly buttons: WorkshopButton[] = [];
  private readonly closeButton: PixelButton;

  private openState = false;
  private buyReadyAt = 0;
  private unlockTimer: Phaser.Time.TimerEvent | null = null;
  private lastLayout: MineWorkshopLayout | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly callbacks: MineWorkshopCallbacks,
  ) {
    this.modal = new ModalPanel(scene, {
      backdropDepth: BACKDROP_DEPTH,
      panelDepth: PANEL_DEPTH,
    });
    this.title = crispText(scene, 0, 0, text('mine.workshop.title'), titleStyle(24, TEXT_COLORS.title, {
        align: 'left',
      }))
      .setOrigin(0, 0)
      .setPadding(3)
      .setDepth(CONTENT_TEXT_DEPTH)
      .setVisible(false);
    this.oreLabel = crispText(scene, 0, 0, text('mine.workshop.oreLabel'), bodyStyle(30, TEXT_COLORS.body, {
        align: 'right',
      }))
      .setOrigin(1, 0)
      .setPadding(3)
      .setDepth(CONTENT_TEXT_DEPTH)
      .setVisible(false);
    this.oreValue = crispText(scene, 0, 0, '0', bodyStyle(30, TEXT_COLORS.title, {
        align: 'right',
      }))
      .setOrigin(1, 0)
      .setPadding(3)
      .setDepth(CONTENT_TEXT_DEPTH)
      .setVisible(false);

    this.cardsGraphics = scene.add.graphics().setDepth(CONTENT_DEPTH).setVisible(false);

    for (const id of UPGRADE_IDS) {
      this.artImages.push(
        scene.add
          .image(0, 0, '__DEFAULT')
          .setScale(WORKSHOP_ART_SCALE)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      this.nameTexts.push(
        crispText(scene, 0, 0, text(`mine.workshop.${id}`), bodyStyle(30, TEXT_COLORS.body, {
            align: 'center',
          }))
          .setOrigin(0.5, 0)
          .setPadding(3)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      this.descTexts.push(
        crispText(scene, 0, 0, text(`mine.workshop.${id}.desc`), bodyStyle(22, TEXT_COLORS.version, {
            align: 'center',
          }))
          .setOrigin(0.5, 0)
          .setPadding(2)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      this.valueTexts.push(
        crispText(scene, 0, 0, '', bodyStyle(26, TEXT_COLORS.body, { align: 'center' }))
          .setOrigin(0.5, 0.5)
          .setPadding(2)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      this.nextValueTexts.push(
        crispText(scene, 0, 0, '', bodyStyle(26, TEXT_COLORS.title, { align: 'center' }))
          .setOrigin(0, 0.5)
          .setPadding(2)
          .setDepth(CONTENT_TEXT_DEPTH)
          .setVisible(false),
      );
      const button = new WorkshopButton(scene, () => this.tryBuy(id));
      button.root.setVisible(false);
      this.buttons.push(button);
    }

    this.closeButton = new PixelButton(scene, {
      label: text('mine.workshop.close'),
      onClick: () => this.callbacks.onClose(),
    });
    this.closeButton.root.setDepth(BUTTON_DEPTH).setVisible(false);
  }

  isOpen(): boolean {
    return this.openState;
  }

  open(): void {
    if (this.openState) return;
    this.openState = true;
    this.buyReadyAt = 0;
    this.modal.show();
    this.title.setVisible(true);
    this.oreLabel.setVisible(true);
    this.oreValue.setVisible(true);
    this.cardsGraphics.setVisible(true);
    for (const image of this.artImages) image.setVisible(true);
    for (const label of this.nameTexts) label.setVisible(true);
    for (const label of this.descTexts) label.setVisible(true);
    for (const label of this.valueTexts) label.setVisible(true);
    for (const label of this.nextValueTexts) label.setVisible(true);
    for (const button of this.buttons) button.root.setVisible(true);
    this.closeButton.setVisible(true);
    this.closeButton.setEnabled(true);
    this.rebuild();
  }

  close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.unlockTimer?.remove(false);
    this.unlockTimer = null;
    this.lastLayout = null;
    this.modal.hide();
    this.title.setVisible(false);
    this.oreLabel.setVisible(false);
    this.oreValue.setVisible(false);
    this.cardsGraphics.setVisible(false);
    for (const image of this.artImages) {
      this.scene.tweens.killTweensOf(image);
      image.setScale(WORKSHOP_ART_SCALE).setVisible(false);
    }
    for (const label of this.nameTexts) label.setVisible(false);
    for (const label of this.descTexts) label.setVisible(false);
    for (const label of this.valueTexts) label.setVisible(false);
    for (const label of this.nextValueTexts) label.setVisible(false);
    for (const button of this.buttons) button.root.setVisible(false);
    this.closeButton.setVisible(false);
  }

  layout(width: number, height: number, insets: SafeAreaInsets): void {
    if (!this.openState) return;
    const l = layoutMineWorkshop(width, height, insets);
    this.lastLayout = l;
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);
    this.closeButton.setRect(
      l.close.x + l.close.width / 2,
      l.close.y + l.close.height / 2,
      l.close.width,
      l.close.height,
      24,
    );
    this.rebuild();
  }

  private tryBuy(id: UpgradeId): void {
    if (!this.openState) return;
    if (!isInputReady(this.scene.time.now, this.buyReadyAt)) return;
    const bought = this.callbacks.onBuy(id);
    if (!bought) return;
    this.buyReadyAt = inputReadyAt(this.scene.time.now, WORKSHOP_BUY_DELAY_MS);
    playSfx(this.scene, 'stars');
    // Najpierw nowy kolor i kwadracik, potem chwilowe powiększenie rysunku.
    this.rebuild();
    const index = UPGRADE_IDS.indexOf(id);
    const image = this.artImages[index];
    if (image !== undefined) {
      this.scene.tweens.killTweensOf(image);
      image.setScale(WORKSHOP_ART_SCALE);
      this.scene.tweens.add({
        targets: image,
        scale: WORKSHOP_ART_SCALE * WORKSHOP_POP_SCALE,
        duration: WORKSHOP_POP_MS,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => image.setScale(WORKSHOP_ART_SCALE),
      });
    }
    this.unlockTimer?.remove(false);
    const timer = this.scene.time.delayedCall(WORKSHOP_BUY_DELAY_MS, () => {
      if (this.unlockTimer !== timer) return;
      this.unlockTimer = null;
      this.buyReadyAt = 0;
      if (this.openState) this.rebuild();
    });
    this.unlockTimer = timer;
  }

  /** Rysuje teksty, kwadraciki, wartości i przyciski z bieżącego stanu zapisu. */
  private rebuild(): void {
    const l = this.lastLayout;
    if (l === null) return;
    const config = this.callbacks.getConfig();
    const mine = this.callbacks.getMine();
    const mastered = this.callbacks.getMasteredWords();
    const g = this.cardsGraphics;
    g.clear();

    this.title.setText(text('mine.workshop.title')).setPosition(l.title.x, l.title.y);
    this.oreValue
      .setText(String(mine.ore))
      .setPosition(l.ore.x + l.ore.width, l.ore.y);
    this.oreLabel
      .setText(text('mine.workshop.oreLabel'))
      .setPosition(
        Math.round(l.ore.x + l.ore.width - this.oreValue.width - 8),
        l.ore.y,
      );

    const ready = isInputReady(this.scene.time.now, this.buyReadyAt);
    for (let index = 0; index < UPGRADE_IDS.length; index += 1) {
      const id = UPGRADE_IDS[index]!;
      const card = l.cards[index]!;
      const offer = upgradeOffer(config, mine.upgrades, id, mine.ore, mastered);

      g.fillStyle(CARD_FILL, 1);
      g.fillRoundedRect(card.x, card.y, card.width, card.height, 10);
      g.lineStyle(2, CARD_STROKE, 1);
      g.strokeRoundedRect(card.x, card.y, card.width, card.height, 10);

      const art = l.cardArt[index]!;
      const artLevel = clampUpgradeLevel(mine.upgrades[id], offer.maxLevel);
      const image = this.artImages[index]!;
      image
        .setTexture(workshopArtTexture(this.scene, id, artLevel))
        .setPosition(art.x + art.width / 2, art.y + art.height / 2);
      if (!this.scene.tweens.isTweening(image)) {
        image.setScale(WORKSHOP_ART_SCALE);
      }

      const centerX = Math.round(card.x + card.width / 2);
      this.nameTexts[index]!
        .setText(text(`mine.workshop.${id}`))
        .setPosition(centerX, l.cardName[index]!.y);
      this.descTexts[index]!
        .setText(text(`mine.workshop.${id}.desc`))
        .setWordWrapWidth(l.cardDesc[index]!.width)
        .setPosition(centerX, l.cardDesc[index]!.y);

      // Kwadraciki: pełne za kupione poziomy, puste za pozostałe.
      const boxesRect = l.cardBoxes[index]!;
      const boxCount = offer.maxLevel;
      const boxesWidth = boxCount * 16 + Math.max(0, boxCount - 1) * 6;
      const boxesLeft = Math.round(centerX - boxesWidth / 2);
      for (let level = 0; level < boxCount; level += 1) {
        const boxX = boxesLeft + level * 22;
        g.fillStyle(level < offer.level ? ACCENT : 0x1b1730, 1);
        g.fillRect(boxX, boxesRect.y, 16, 16);
        g.lineStyle(2, ACCENT, 1);
        g.strokeRect(boxX + 1, boxesRect.y + 1, 14, 14);
      }

      // Wartość teraz, mały trójkąt w prawo i wartość po zakupie.
      const valuesRect = l.cardValues[index]!;
      const valueY = Math.round(valuesRect.y + valuesRect.height / 2);
      const now = this.valueTexts[index]!;
      const next = this.nextValueTexts[index]!;
      const nowText = this.valueLabel(id, upgradeDisplayValue(config, id, offer.level));
      if (offer.blockedBy === 'max') {
        now.setOrigin(0.5, 0.5).setPosition(centerX, valueY).setText(nowText);
        next.setVisible(false).setText('');
      } else {
        const nextText = this.valueLabel(
          id,
          upgradeDisplayValue(config, id, offer.nextLevel),
        );
        now.setOrigin(1, 0.5).setPosition(centerX - 12, valueY).setText(nowText);
        next
          .setOrigin(0, 0.5)
          .setPosition(centerX + 12, valueY)
          .setText(nextText)
          .setVisible(true);
        g.fillStyle(ACCENT, 1);
        g.fillTriangle(centerX - 4, valueY - 7, centerX - 4, valueY + 7, centerX + 5, valueY);
      }

      const buttonRect = l.cardButtons[index]!;
      const label = this.offerLabel(offer);
      const button = this.buttons[index]!;
      button.setRect(
        buttonRect.x,
        buttonRect.y,
        buttonRect.width,
        buttonRect.height,
        label,
        offer.canBuy && ready,
        offer.canBuy && ready ? 28 : 22,
      );
    }
  }

  private valueLabel(id: UpgradeId, value: number): string {
    if (id === 'pickaxe') return text('mine.workshop.valuePercent', { n: value });
    if (id === 'lamp') return text('mine.workshop.valueSeconds', { n: value });
    return text('mine.workshop.valueCracks', { n: value });
  }

  private offerLabel(offer: UpgradeOffer): string {
    if (offer.blockedBy === 'max') return text('mine.workshop.max');
    if (offer.blockedBy === 'words') {
      return text('mine.workshop.needWords', {
        need: offer.wordsNeeded,
        n: offer.masteredWords,
      });
    }
    if (offer.blockedBy === 'ore') {
      return text('mine.workshop.needOre', {
        cost: offer.cost ?? 0,
        n: offer.oreMissing,
      });
    }
    return text('mine.workshop.buy', { cost: offer.cost ?? 0 });
  }
}
