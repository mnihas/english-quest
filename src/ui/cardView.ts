import Phaser from 'phaser';
import { cardArtTextureKey } from '../systems/cardArt';
import { text } from '../systems/texts';
import type { CardEffect, DeckCard } from '../systems/types';
import { paintCard, paintHeart, paintShield, paintSword } from './cardIcons';
import { paintDrawnCardArt } from './cardArtGraphics';
import { effectLabel } from './effectLabels';
import { FACTION_STYLES } from './factions';

const FONT = '"Courier New", "Lucida Console", monospace';
const CARD_FILL = 0x1b1730;
const CARD_DEEP = 0x120f20;
const NAME_COLOR = '#ffffff';
const FACTION_COLOR = '#f4ecff';
const HINT_COLOR = '#8f88b0';
const SWORD_COLOR = 0xfff1c9;

export interface CardFace {
  card: DeckCard;
}

export interface CardViewConfig {
  /** Krótkie dotknięcie — zagranie karty. */
  onPlay: () => void;
  /** Przytrzymanie — dymek z wyjaśnieniem. */
  onLongPress: () => void;
}

/**
 * Pełna karta walki (220×280 na tablecie): pasek drużyny z nazwą karty,
 * duży obrazek przedmiotu, efekty z ikonami, ramka premii sojuszu i podpis
 * „dotknij, aby zagrać”. Na karcie nie ma słówka — pojawia się dopiero
 * w okienku pytania.
 */
export class CardView {
  readonly root: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly onPlay: () => void;
  private readonly onLongPress: () => void;

  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly base: Phaser.GameObjects.Graphics;
  private readonly allyGlow: Phaser.GameObjects.Graphics;
  private readonly allyBox: Phaser.GameObjects.Graphics;
  private readonly artGraphics: Phaser.GameObjects.Graphics;
  private readonly damageIcon: Phaser.GameObjects.Graphics;
  private readonly effectIcon: Phaser.GameObjects.Graphics;
  private readonly artImage: Phaser.GameObjects.Image;

  private readonly nameText: Phaser.GameObjects.Text;
  private readonly factionText: Phaser.GameObjects.Text;
  private readonly damageText: Phaser.GameObjects.Text;
  private readonly effectText: Phaser.GameObjects.Text;
  private readonly allyText: Phaser.GameObjects.Text;
  private readonly hintText: Phaser.GameObjects.Text;

  private card: DeckCard | null = null;
  private width = 220;
  private height = 280;
  private pad = 8;
  private iconSize = 20;
  private allyActive = false;
  private blocked = false;
  private enabled = true;
  private longPressed = false;
  private longPressTimer: Phaser.Time.TimerEvent | null = null;
  private pulses: Phaser.Tweens.Tween[] = [];

  constructor(scene: Phaser.Scene, config: CardViewConfig) {
    this.scene = scene;
    this.onPlay = config.onPlay;
    this.onLongPress = config.onLongPress;

    this.glow = scene.add.graphics();
    this.base = scene.add.graphics();
    this.allyGlow = scene.add.graphics();
    this.allyBox = scene.add.graphics();
    this.artGraphics = scene.add.graphics();
    this.damageIcon = scene.add.graphics();
    this.effectIcon = scene.add.graphics();
    this.artImage = scene.add.image(0, 0, '__DEFAULT').setVisible(false);

    this.nameText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '17px',
        color: NAME_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5)
      .setPadding(1);

    this.factionText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '10px',
        color: FACTION_COLOR,
        align: 'center',
      })
      .setOrigin(0.5)
      .setPadding(1);

    this.damageText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '18px',
        color: '#fff1c9',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5)
      .setPadding(1);

    this.effectText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#aad4ff',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5)
      .setPadding(1);

    this.allyText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '11px',
        color: '#ffd166',
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5)
      .setPadding(1);

    this.hintText = scene.add
      .text(0, 0, text('battle.cardPlayHint'), {
        fontFamily: FONT,
        fontSize: '10px',
        color: HINT_COLOR,
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setPadding(1);

    this.root = scene.add.container(0, 0, [
      this.glow,
      this.base,
      this.artGraphics,
      this.artImage,
      this.damageIcon,
      this.effectIcon,
      this.allyGlow,
      this.allyBox,
      this.nameText,
      this.factionText,
      this.damageText,
      this.effectText,
      this.allyText,
      this.hintText,
    ]);

    this.root.setSize(this.width, this.height);
    this.applyHitArea();

    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.enabled) return;
      this.longPressed = false;
      this.root.setAlpha(this.blocked ? 0.5 : 0.85);
      this.cancelLongPressTimer();
      this.longPressTimer = this.scene.time.delayedCall(520, () => {
        if (!this.enabled) return;
        this.longPressed = true;
        this.root.setAlpha(this.blocked ? 0.45 : 1);
        this.onLongPress();
      });
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      this.cancelLongPressTimer();
      this.root.setAlpha(this.blocked ? 0.45 : this.enabled ? 1 : 0.85);
      if (!this.enabled) return;
      if (!this.longPressed) this.onPlay();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      this.cancelLongPressTimer();
      this.applyAlpha();
    });

    this.refresh();
  }

  /** Ustawia dane karty i od razu przerysowuje jej wnętrze. */
  setFace(face: CardFace): void {
    this.card = face.card;
    this.nameText.setText(face.card.name);
    this.factionText.setText(text(`faction.${face.card.faction}.full`));
    this.refresh();
  }

  /** Pozycja (środek karty), rozmiar i ponowne rozłożenie elementów. */
  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.root.setPosition(Math.round(x), Math.round(y));
    this.root.setSize(this.width, this.height);
    this.applyHitArea();
    this.refresh();
  }

  /** Świecenie sojuszu: ramka karty i pasek premii pulsują. */
  setAllyActive(active: boolean): void {
    if (this.allyActive !== active) {
      this.allyActive = active;
      if (active) this.startPulse();
      else this.stopPulse();
    }
    this.refresh();
  }

  /** Karta po błędnej odpowiedzi: przygaszona, niedotykalna do końca tury. */
  setBlocked(blocked: boolean): void {
    this.blocked = blocked;
    this.applyAlpha();
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
    if (visible) this.applyAlpha();
    if (this.root.input !== null) {
      this.root.input.enabled = visible && this.enabled && !this.blocked;
    }
    if (!visible) this.cancelLongPressTimer();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.root.input !== null) {
      this.root.input.enabled = enabled && this.root.visible && !this.blocked;
    }
    this.applyAlpha();
  }

  isVisible(): boolean {
    return this.root.visible;
  }

  /** Górna krawędź karty we współrzędnych ekranu (dla dymków). */
  getTop(): number {
    return this.root.y - this.height / 2;
  }

  /** Punkt na karcie, do którego wskazuje strzałka podpowiedzi. */
  getAnchor(kind: 'word' | 'damage' | 'ally'): { x: number; y: number } {
    const centerX = this.root.x;
    const centerY = this.root.y;
    const h = this.height;

    if (kind === 'damage') {
      return {
        x: centerX - this.width * 0.2,
        y: centerY + h * 0.2,
      };
    }
    if (kind === 'ally') {
      return {
        x: centerX,
        y: centerY + h * 0.3,
      };
    }
    return { x: centerX, y: centerY - this.height * 0.08 };
  }

  private applyAlpha(): void {
    if (!this.enabled && !this.blocked) this.root.setAlpha(0.85);
    else if (this.blocked) this.root.setAlpha(0.45);
    else this.root.setAlpha(1);
  }

  private refresh(): void {
    const w = this.width;
    const h = this.height;
    const minDim = Math.min(w, h);
    this.pad = Math.max(4, Math.round(minDim * 0.03));
    this.iconSize = Phaser.Math.Clamp(Math.round(minDim * 0.09), 12, 22);

    const card = this.card;
    const style = card === null ? null : FACTION_STYLES[card.faction];
    const accent = style?.accent ?? 0x8b7fd0;
    const pad = this.pad;

    // --- Tło, pasek drużyny i ramka ---
    this.glow.clear();
    if (this.allyActive) {
      this.glow.fillStyle(accent, 0.1);
      this.glow.fillRoundedRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 10);
      this.glow.lineStyle(Math.max(4, Math.round(minDim * 0.035)), accent, 0.95);
      this.glow.strokeRoundedRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 10);
    }
    this.glow.setVisible(this.allyActive);

    const barHeight = Phaser.Math.Clamp(Math.round(h * 0.16), 32, 48);
    this.base.clear();
    this.base.fillStyle(CARD_FILL, 1);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
    this.base.fillStyle(accent, 1);
    this.base.fillRect(-w / 2, -h / 2, w, barHeight);
    this.base.fillStyle(0x000000, 0.35);
    this.base.fillRect(-w / 2, -h / 2 + barHeight, w, Math.max(2, Math.round(h * 0.01)));
    this.base.lineStyle(Math.max(3, Math.round(minDim * 0.018)), accent, 1);
    this.base.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);

    // --- Nazwa karty i drużyny na pasku ---
    let nameFont = Phaser.Math.Clamp(Math.round(barHeight * 0.36), 11, 18);
    const applyName = (): void => {
      this.nameText
        .setFontSize(nameFont)
        .setWordWrapWidth(w - pad * 2)
        .setPosition(0, -h / 2 + barHeight * 0.34);
    };
    applyName();
    while (nameFont > 9 && this.nameText.getWrappedText().length > 2) {
      nameFont -= 1;
      applyName();
    }

    const factionFont = Phaser.Math.Clamp(Math.round(barHeight * 0.22), 8, 12);
    this.factionText
      .setFontSize(factionFont)
      .setWordWrapWidth(w - pad * 2)
      .setPosition(0, -h / 2 + barHeight * 0.75);

    // --- Duży obrazek przedmiotu ---
    const artArea = Math.round(h * 0.38);
    const artCenterY = -h / 2 + barHeight + Math.round(artArea / 2) + pad;
    const artScale = Phaser.Math.Clamp(Math.floor((artArea - pad * 2) / 16), 3, 6);
    this.artImage.setScale(artScale).setPosition(0, artCenterY);
    this.artGraphics.setPosition(0, artCenterY);
    this.artGraphics.clear();
    this.artImage.setVisible(false);
    this.artGraphics.setVisible(false);

    if (card !== null && card.art !== null) {
      this.artImage.setTexture(cardArtTextureKey(card.art)).setVisible(true);
    } else if (card !== null) {
      paintDrawnCardArt(this.artGraphics, card.id, artScale * 16, accent);
      this.artGraphics.setVisible(true);
    }

    // Delikatna wnęka pod obrazkiem, żeby kafelek nie wisiał w pustce.
    this.base.fillStyle(CARD_DEEP, 1);
    this.base.fillRoundedRect(
      -w / 2 + pad * 2,
      artCenterY - artArea / 2,
      w - pad * 4,
      artArea,
      5,
    );
    // Rysunek/tekstura muszą być nad wnęką — kontener ustawia kolejność warstw.

    // --- Duże efekty: miecz z liczbą i efekt karty ---
    const effect = card?.effect ?? null;
    const damage =
      card === null ? 0 : card.damage + (effect?.type === 'damage' ? effect.value : 0);
    const showEffect = effect !== null && effect.type !== 'damage';
    const effectsY = artCenterY + Math.round(artArea / 2) + Math.round(h * 0.055);
    const numberFont = Phaser.Math.Clamp(Math.round(h * 0.075), 13, 23);

    const both = damage > 0 && showEffect;

    // Najpierw ustawiamy teksty, żeby znać ich szerokość i wyśrodkować całe grupy.
    this.damageText
      .setVisible(damage > 0)
      .setText(damage > 0 ? String(damage) : '')
      .setFontSize(numberFont);
    if (effect !== null && showEffect) {
      this.effectText
        .setVisible(true)
        .setText(effectLabel(effect.type, effect.value))
        .setColor(this.effectColor(effect))
        .setFontSize(numberFont - 4);
    } else {
      this.effectText.setVisible(false);
    }

    const damageWidth =
      damage > 0 ? this.iconSize + 6 + Math.round(this.damageText.width) : 0;
    const effectWidth = showEffect
      ? this.iconSize + 6 + Math.round(this.effectText.width)
      : 0;
    const damageCenter = both ? -w * 0.22 : 0;
    const effectCenter = both ? w * 0.22 : 0;

    this.damageIcon.setVisible(damage > 0);
    this.damageIcon.clear();
    if (damage > 0) {
      const left = damageCenter - damageWidth / 2;
      this.damageIcon.setPosition(left + this.iconSize / 2, effectsY);
      paintSword(this.damageIcon, this.iconSize, SWORD_COLOR);
      this.damageText.setPosition(left + this.iconSize + 6, effectsY);
    }

    this.effectIcon.setVisible(showEffect);
    this.effectIcon.clear();
    if (effect !== null && showEffect) {
      const left = effectCenter - effectWidth / 2;
      this.effectIcon.setPosition(left + this.iconSize / 2, effectsY);
      this.paintEffect(effect);
      this.effectText.setPosition(left + this.iconSize + 6, effectsY);
    }

    // --- Ramka premii sojuszu ---
    const ally = card?.ally ?? null;
    const allyBoxH = Math.round(h * 0.1);
    const allyTop = h / 2 - pad - Math.round(h * 0.07) - allyBoxH;
    this.allyBox.setVisible(ally !== null);
    this.allyBox.clear();
    this.allyGlow.setVisible(false);
    this.allyGlow.clear();
    this.allyText.setVisible(ally !== null);

    if (ally !== null && card !== null) {
      this.allyBox.fillStyle(accent, this.allyActive ? 0.22 : 0.12);
      this.allyBox.fillRoundedRect(-w / 2 + pad, allyTop, w - pad * 2, allyBoxH, 5);
      this.allyBox.lineStyle(2, accent, this.allyActive ? 1 : 0.65);
      this.allyBox.strokeRoundedRect(-w / 2 + pad, allyTop, w - pad * 2, allyBoxH, 5);

      if (this.allyActive) {
        this.allyGlow.setVisible(true);
        this.allyGlow.fillStyle(accent, 0.22);
        this.allyGlow.fillRoundedRect(-w / 2 + pad - 3, allyTop - 3, w - pad * 2 + 6, allyBoxH + 6, 6);
        this.allyGlow.lineStyle(3, accent, 0.95);
        this.allyGlow.strokeRoundedRect(-w / 2 + pad - 3, allyTop - 3, w - pad * 2 + 6, allyBoxH + 6, 6);
      }

      const allyText = text('battle.allyCard', {
        faction: text(`faction.${card.faction}.inst`),
        effect: effectLabel(ally.type, ally.value),
      });
      this.allyText
        .setText(allyText)
        .setFontSize(Phaser.Math.Clamp(Math.round(h * 0.04), 9, 13))
        .setColor(`#${accent.toString(16).padStart(6, '0')}`)
        .setPosition(0, allyTop + allyBoxH / 2);
    }

    // --- Podpis na dole ---
    this.hintText
      .setVisible(true)
      .setFontSize(Phaser.Math.Clamp(Math.round(h * 0.036), 8, 11))
      .setPosition(0, h / 2 - pad)
      .setText(this.blocked ? text('battle.blockedCard') : text('battle.cardPlayHint'));
  }

  private effectColor(effect: CardEffect): string {
    if (effect.type === 'heart') return '#ff9fb0';
    if (effect.type === 'shield') return '#aad4ff';
    if (effect.type === 'draw') return '#c9c2ff';
    return '#fff1c9';
  }

  private paintEffect(effect: CardEffect): void {
    if (effect.type === 'draw') {
      paintCard(this.effectIcon, this.iconSize, 0xc9c2ff);
    } else if (effect.type === 'heart') {
      paintHeart(this.effectIcon, this.iconSize, 0xff9fb0);
    } else if (effect.type === 'shield') {
      paintShield(this.effectIcon, this.iconSize, 0xaad4ff);
    }
  }

  private startPulse(): void {
    this.stopPulse();
    this.glow.setAlpha(1);
    this.allyGlow.setAlpha(1);

    this.pulses.push(
      this.scene.tweens.add({
        targets: this.allyGlow,
        alpha: { from: 0.35, to: 1 },
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      }),
    );
    this.pulses.push(
      this.scene.tweens.add({
        targets: this.glow,
        alpha: { from: 0.35, to: 0.95 },
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      }),
    );
  }

  private stopPulse(): void {
    for (const pulse of this.pulses) pulse.stop();
    this.pulses = [];
    this.allyGlow.setAlpha(1);
    this.glow.setAlpha(1);
  }

  private cancelLongPressTimer(): void {
    if (this.longPressTimer !== null) {
      this.longPressTimer.remove(false);
      this.longPressTimer = null;
    }
  }

  /**
   * Obszar dotyku karty — poprawiany po obróceniu ekranu.
   * Jak w PixelButton: kontener liczy trafienie od lewego górnego rogu.
   */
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
}
