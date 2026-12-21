import Phaser from 'phaser';
import type { CardEffect, DeckCard, FactionId } from '../systems/types';
import {
  paintCard,
  paintCoin,
  paintHammer,
  paintHeart,
  paintShield,
  paintSword,
} from './cardIcons';
import type { CardIconPainter } from './cardIcons';

const FONT = '"Courier New", "Lucida Console", monospace';
const CARD_FILL = 0x1b1730;
const TEXT_COLOR = '#f7f3ff';
const CAPTION_COLOR = '#c9c2ff';
const ICON_LIGHT = 0xfff6e8;
const SWORD_COLOR = 0xfff1c9;

interface FactionStyle {
  /** Kolor ramki, poświaty i akcentów. */
  accent: number;
  /** Ciemniejszy kolor tarczy z ikoną drużyny. */
  badge: number;
  icon: CardIconPainter;
}

const FACTIONS: Record<FactionId, FactionStyle> = {
  // Kowale: czerwień i pomarańcz, młotek.
  kowale: { accent: 0xe4572e, badge: 0x7f2b18, icon: paintHammer },
  // Kupcy: złoto, moneta.
  kupcy: { accent: 0xf2c14e, badge: 0x7a5a12, icon: paintCoin },
  // Strażnicy: stalowy błękit, tarcza. Kolor dobrany, bo w zadaniu był tylko przykład.
  straznicy: { accent: 0x5aa9e6, badge: 0x24557f, icon: paintShield },
};

/** Co pokazać na karcie: dane karty, duży napis i mała nazwa u góry. */
export interface CardFace {
  card: DeckCard;
  /** Największy napis na środku: polskie słowo (w walce) albo nazwa karty (nagroda). */
  headline: string;
  /** Mały napis u góry: nazwa karty (w walce) albo drużyna (nagroda). */
  caption: string;
}

export interface CardViewConfig {
  /** Krótkie dotknięcie — zagranie karty. */
  onPlay: () => void;
  /** Przytrzymanie — dymek z wyjaśnieniem. */
  onLongPress: () => void;
}

/**
 * Karta walki rysowana kodem: kolorowa ramka drużyny, ikona w rogu,
 * duże polskie słowo, miecz z obrażeniami, ikona efektu i sojusznik.
 *
 * Karta jest czytelna bez tekstowych etykiet: „Sojusz”, „Dobierz” i „Cios”
 * nie pojawiają się na jej powierzchni. Szczegóły tłumaczy długie przytrzymanie.
 */
export class CardView {
  readonly root: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly onPlay: () => void;
  private readonly onLongPress: () => void;

  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly base: Phaser.GameObjects.Graphics;
  private readonly badgeIcon: Phaser.GameObjects.Graphics;
  private readonly damageIcon: Phaser.GameObjects.Graphics;
  private readonly effectIcon: Phaser.GameObjects.Graphics;
  private readonly allyGlow: Phaser.GameObjects.Graphics;
  private readonly allyIcon: Phaser.GameObjects.Graphics;
  private readonly captionText: Phaser.GameObjects.Text;
  private readonly headlineText: Phaser.GameObjects.Text;
  private readonly damageText: Phaser.GameObjects.Text;
  private readonly effectText: Phaser.GameObjects.Text;
  private readonly allyText: Phaser.GameObjects.Text;

  private face: CardFace | null = null;
  private width = 160;
  private height = 200;
  private pad = 8;
  private iconSize = 20;
  private allySize = 16;
  private allyActive = false;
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
    this.badgeIcon = scene.add.graphics();
    this.damageIcon = scene.add.graphics();
    this.effectIcon = scene.add.graphics();
    this.allyGlow = scene.add.graphics();
    this.allyIcon = scene.add.graphics();

    this.captionText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '12px',
        color: CAPTION_COLOR,
        align: 'left',
      })
      .setOrigin(0, 0)
      .setPadding(1);

    this.headlineText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '28px',
        color: TEXT_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5, 0.5)
      .setPadding(2);

    this.damageText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#fff1c9',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5)
      .setPadding(1);

    this.effectText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#aad4ff',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0.5)
      .setPadding(1);

    this.allyText = scene.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#ffd166',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5)
      .setPadding(1);

    this.root = scene.add.container(0, 0, [
      this.glow,
      this.base,
      this.badgeIcon,
      this.damageIcon,
      this.effectIcon,
      this.allyGlow,
      this.allyIcon,
      this.captionText,
      this.headlineText,
      this.damageText,
      this.effectText,
      this.allyText,
    ]);

    this.root.setSize(this.width, this.height);
    this.applyHitArea();

    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.enabled) return;
      this.longPressed = false;
      this.root.setAlpha(0.85);
      this.cancelLongPressTimer();
      this.longPressTimer = this.scene.time.delayedCall(520, () => {
        if (!this.enabled) return;
        this.longPressed = true;
        this.root.setAlpha(1);
        this.onLongPress();
      });
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      this.cancelLongPressTimer();
      this.root.setAlpha(1);
      if (!this.enabled) return;
      if (!this.longPressed) this.onPlay();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      this.cancelLongPressTimer();
      this.root.setAlpha(this.enabled ? 1 : 0.85);
    });

    this.refresh();
  }

  /** Ustawia dane karty i od razu przerysowuje jej wnętrze. */
  setFace(face: CardFace): void {
    this.face = face;
    this.captionText.setText(face.caption);
    this.headlineText.setText(face.headline);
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

  /**
   * Świecenie sojuszu: karta dostaje poświatę, a ikona drużyny pulsuje.
   * Włączane, gdy w tej turze zagrano już kartę tej samej drużyny.
   */
  setAllyActive(active: boolean): void {
    if (this.allyActive !== active) {
      this.allyActive = active;
      if (active) this.startPulse();
      else this.stopPulse();
    }
    this.refresh();
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
    if (this.root.input !== null) {
      this.root.input.enabled = visible && this.enabled;
    }
    if (!visible) this.cancelLongPressTimer();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.root.input !== null) {
      this.root.input.enabled = enabled && this.root.visible;
    }
    this.root.setAlpha(enabled ? 1 : 0.85);
  }

  isVisible(): boolean {
    return this.root.visible;
  }

  /** Górna krawędź karty w współrzędnych ekranu (dla dymków). */
  getTop(): number {
    return this.root.y - this.height / 2;
  }

  /** Punkt na karcie, do którego wskazuje strzałka podpowiedzi. */
  getAnchor(kind: 'word' | 'damage' | 'ally'): { x: number; y: number } {
    const centerX = this.root.x;
    const centerY = this.root.y;

    if (kind === 'damage') {
      return {
        x: centerX - this.width / 2 + this.pad + this.iconSize / 2,
        y: centerY + this.height / 2 - this.pad - this.iconSize / 2,
      };
    }
    if (kind === 'ally') {
      return {
        x: centerX - this.allySize * 0.25,
        y: centerY + this.height / 2 - this.pad - this.allySize / 2,
      };
    }
    return { x: centerX, y: centerY + this.height * 0.02 };
  }

  private refresh(): void {
    const w = this.width;
    const h = this.height;
    const minDim = Math.min(w, h);
    this.pad = Math.max(4, Math.round(minDim * 0.045));
    this.iconSize = Phaser.Math.Clamp(Math.round(minDim * 0.13), 12, 22);
    this.allySize = Phaser.Math.Clamp(Math.round(minDim * 0.1), 10, 18);

    const card = this.face?.card ?? null;
    const style = card === null ? null : FACTIONS[card.faction];
    const accent = style?.accent ?? 0x8b7fd0;
    const badge = style?.badge ?? 0x2a2545;
    const pad = this.pad;
    const badgeSize = Phaser.Math.Clamp(Math.round(minDim * 0.18), 14, 30);

    // --- Tło i ramka drużyny ---
    this.glow.clear();
    if (this.allyActive) {
      this.glow.fillStyle(accent, 0.1);
      this.glow.fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 10);
      this.glow.lineStyle(Math.max(4, Math.round(minDim * 0.04)), accent, 0.95);
      this.glow.strokeRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 10);
    }
    this.glow.setVisible(this.allyActive);

    this.base.clear();
    this.base.fillStyle(CARD_FILL, 1);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
    this.base.fillStyle(accent, this.allyActive ? 0.18 : 0.09);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
    this.base.lineStyle(Math.max(3, Math.round(minDim * 0.035)), accent, 1);
    this.base.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);

    // --- Mała nazwa u góry (lewy górny róg, obok ikony drużyny) ---
    let captionFont = Phaser.Math.Clamp(Math.round(h * 0.095), 9, 15);
    const captionWidth = Math.max(20, w - badgeSize - pad * 3);
    const applyCaption = (): void => {
      this.captionText
        .setFontSize(captionFont)
        .setWordWrapWidth(captionWidth)
        .setPosition(-w / 2 + pad, -h / 2 + pad);
    };
    applyCaption();
    while (captionFont > 8 && this.captionText.getWrappedText().length > 2) {
      captionFont -= 1;
      applyCaption();
    }

    // --- Największy napis na środku: polskie słowo do przetłumaczenia ---
    let headlineFont = Phaser.Math.Clamp(Math.round(h * 0.23), 16, 42);
    const applyHeadline = (): void => {
      this.headlineText
        .setFontSize(headlineFont)
        .setWordWrapWidth(w * 0.84)
        .setPadding(Math.max(2, Math.round(headlineFont * 0.06)))
        .setPosition(0, h * 0.02);
    };
    applyHeadline();
    while (headlineFont > 14 && this.headlineText.getWrappedText().length > 2) {
      headlineFont -= 2;
      applyHeadline();
    }

    // --- Ikona drużyny w prawym górnym rogu ---
    this.badgeIcon.setVisible(card !== null);
    this.badgeIcon.setPosition(w / 2 - pad - badgeSize / 2, -h / 2 + pad + badgeSize / 2);
    this.badgeIcon.clear();
    if (style !== null) {
      this.badgeIcon.fillStyle(accent, 1);
      this.badgeIcon.fillCircle(0, 0, badgeSize / 2);
      this.badgeIcon.lineStyle(2, 0x1b1730, 1);
      this.badgeIcon.strokeCircle(0, 0, badgeSize / 2);
      style.icon(this.badgeIcon, badgeSize * 0.62, ICON_LIGHT);
    }

    // --- Lewy dolny róg: miecz z liczbą obrażeń (0 = brak ikony) ---
    const effect = card?.effect ?? null;
    const damage =
      card === null ? 0 : card.damage + (effect?.type === 'damage' ? effect.value : 0);
    const damageX = -w / 2 + pad + this.iconSize / 2;
    const bottomY = h / 2 - pad - this.iconSize / 2;

    this.damageIcon.setVisible(damage > 0);
    this.damageIcon.setPosition(damageX, bottomY);
    this.damageIcon.clear();
    if (damage > 0) paintSword(this.damageIcon, this.iconSize, SWORD_COLOR);

    const numberFont = Phaser.Math.Clamp(Math.round(h * 0.11), 11, 20);
    this.damageText
      .setVisible(damage > 0)
      .setText(String(damage))
      .setFontSize(numberFont)
      .setPosition(damageX + this.iconSize / 2 + 4, bottomY);

    // --- Prawy dolny róg: ikona efektu (dobieranie, serce, tarcza) ---
    const showEffect = effect !== null && effect.type !== 'damage';
    const effectX = w / 2 - pad - this.iconSize / 2;
    this.effectIcon.setVisible(showEffect);
    this.effectIcon.setPosition(effectX, bottomY);
    this.effectIcon.clear();
    if (effect !== null && showEffect) {
      this.paintEffect(effect);
    }

    this.effectText
      .setVisible(showEffect)
      .setText(effect === null ? '' : `+${String(effect.value)}`)
      .setFontSize(numberFont)
      .setPosition(effectX - this.iconSize / 2 - 3, bottomY);

    // --- Na dole, na środku: ikona sojuszu z +1 ---
    const ally = card?.ally ?? null;
    const allyX = -this.allySize * 0.25;
    const allyY = h / 2 - pad - this.allySize / 2;
    this.allyGlow.setVisible(this.allyActive && ally !== null);
    this.allyGlow.setPosition(allyX, allyY);
    this.allyGlow.clear();
    if (this.allyActive && ally !== null) {
      this.allyGlow.fillStyle(accent, 0.55);
      this.allyGlow.fillCircle(0, 0, this.allySize * 0.8);
    }

    this.allyIcon.setVisible(ally !== null);
    this.allyIcon.setPosition(allyX, allyY);
    this.allyIcon.clear();
    if (ally !== null) {
      this.allyIcon.fillStyle(badge, 1);
      this.allyIcon.fillCircle(0, 0, this.allySize / 2);
      style?.icon(this.allyIcon, this.allySize * 0.62, ICON_LIGHT);
    }
    this.allyIcon.setAlpha(this.allyActive ? 1 : 0.75);

    this.allyText
      .setVisible(ally !== null)
      .setText(ally === null ? '' : `+${String(ally.value)}`)
      .setFontSize(Math.max(10, Math.round(numberFont * 0.8)))
      .setPosition(allyX + this.allySize * 0.4 + 2, allyY);
  }

  private paintEffect(effect: CardEffect): void {
    if (effect.type === 'draw') {
      paintCard(this.effectIcon, this.iconSize, 0xaad4ff);
    } else if (effect.type === 'heart') {
      paintHeart(this.effectIcon, this.iconSize, 0xff9fb0);
    } else if (effect.type === 'shield') {
      paintShield(this.effectIcon, this.iconSize, 0xaad4ff);
    }
  }

  private startPulse(): void {
    this.stopPulse();
    this.glow.setAlpha(1);
    this.allyIcon.setScale(1);

    this.pulses.push(
      this.scene.tweens.add({
        targets: this.allyGlow,
        alpha: { from: 0.3, to: 0.95 },
        scale: { from: 0.9, to: 1.15 },
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      }),
    );
    this.pulses.push(
      this.scene.tweens.add({
        targets: this.allyIcon,
        alpha: { from: 0.65, to: 1 },
        scale: { from: 0.97, to: 1.1 },
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      }),
    );
    this.pulses.push(
      this.scene.tweens.add({
        targets: this.glow,
        alpha: { from: 0.35, to: 0.9 },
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
    this.allyGlow.setScale(1).setAlpha(1);
    this.allyIcon.setScale(1);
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
