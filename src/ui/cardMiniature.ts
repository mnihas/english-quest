import Phaser from 'phaser';
import { cardArtTextureKey } from '../systems/cardArt';
import { text } from '../systems/texts';
import type { PlayedCard } from '../systems/table';
import type { FactionId } from '../systems/types';
import { paintDrawnCardArt } from './cardArtGraphics';
import { popupLabel } from './effectLabels';
import { FACTION_STYLES, factionColor } from './factions';
import { crispText } from './textResolution';

const FONT = '"Courier New", "Lucida Console", monospace';
const CARD_FILL = 0x161226;
const NAME_COLOR = '#f7f3ff';

/**
 * Miniatura karty zagranej w tej turze (96×128).
 * Pokazuje obrazek przedmiotu i nazwę, a nad sobą efekt karty („-2”,
 * „+1 tarcza”). Przy premii sojuszu dopisuje na dole „Sojusz! +1”
 * w kolorze drużyny.
 */
export class CardMiniature {
  readonly root: Phaser.GameObjects.Container;

  private readonly base: Phaser.GameObjects.Graphics;
  private readonly artGraphics: Phaser.GameObjects.Graphics;
  private readonly artImage: Phaser.GameObjects.Image;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly effectText: Phaser.GameObjects.Text;
  private readonly allyText: Phaser.GameObjects.Text;

  private played: PlayedCard | null = null;
  private width = 96;
  private height = 128;

  constructor(scene: Phaser.Scene) {
    this.base = scene.add.graphics();
    this.artGraphics = scene.add.graphics();
    this.artImage = scene.add.image(0, 0, '__DEFAULT').setVisible(false);

    this.nameText = crispText(scene, 0, 0, '', {
        fontFamily: FONT,
        fontSize: '10px',
        color: NAME_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setPadding(1);

    this.effectText = crispText(scene, 0, 0, '', {
        fontFamily: FONT,
        fontSize: '12px',
        color: '#ffd166',
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setPadding(1);

    this.allyText = crispText(scene, 0, 0, '', {
        fontFamily: FONT,
        fontSize: '9px',
        color: '#ffd166',
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setPadding(1);

    this.root = scene.add.container(0, 0, [
      this.base,
      this.artGraphics,
      this.artImage,
      this.nameText,
      this.effectText,
      this.allyText,
    ]);
    this.root.setVisible(false);
    this.refresh();
  }

  /** Ustawia kartę zagraną w tej turze. */
  setPlayed(played: PlayedCard): void {
    this.played = played;
    this.nameText.setText(played.card.name);
    this.effectText
      .setText(this.effectLabel(played))
      .setColor(this.effectColor(played.card.faction, played));
    this.allyText
      .setText(
        played.allyBonus && played.card.ally !== null
          ? text('battle.allyNote', { n: played.card.ally.value })
          : '',
      )
      .setColor(factionColor(played.card.faction));
    this.refresh();
  }

  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.root.setPosition(Math.round(x), Math.round(y));
    this.refresh();
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
  }

  isVisible(): boolean {
    return this.root.visible;
  }

  private effectLabel(played: PlayedCard): string {
    const parts: string[] = [];
    if (played.damage > 0) parts.push(popupLabel('damage', played.damage));
    if (played.shield > 0) parts.push(popupLabel('shield', played.shield));
    if (played.draw > 0) parts.push(popupLabel('draw', played.draw));
    if (played.hearts > 0) parts.push(popupLabel('heart', played.hearts));
    return parts.join(' · ');
  }

  private effectColor(faction: FactionId, played: PlayedCard): string {
    if (played.damage > 0) return '#ffd166';
    if (played.shield > 0) return '#aad4ff';
    if (played.hearts > 0) return '#ff9fb0';
    if (played.draw > 0) return '#c9c2ff';
    return factionColor(faction);
  }

  private refresh(): void {
    const w = this.width;
    const h = this.height;
    const minDim = Math.min(w, h);
    const pad = Math.max(3, Math.round(minDim * 0.05));
    const played = this.played;
    const style = played === null ? null : FACTION_STYLES[played.card.faction];
    const accent = style?.accent ?? 0x8b7fd0;

    const footer = Math.max(30, Math.round(h * 0.26));
    const artArea = h - footer - pad;

    this.base.clear();
    this.base.fillStyle(CARD_FILL, 1);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    this.base.fillStyle(accent, 0.16);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    this.base.lineStyle(Math.max(2, Math.round(minDim * 0.03)), accent, 1);
    this.base.strokeRoundedRect(-w / 2, -h / 2, w, h, 6);

    // Pasek drużyny u góry miniatury.
    this.base.fillStyle(accent, 1);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, Math.max(3, Math.round(h * 0.045)), 3);

    const artScale = Phaser.Math.Clamp(Math.floor((w - pad * 2) / 16), 2, 4);
    const artCenterY = -h / 2 + Math.round(artArea * 0.48);
    this.artImage.setScale(artScale).setPosition(0, artCenterY).setVisible(false);
    this.artGraphics.setPosition(0, artCenterY);
    this.artGraphics.clear();
    this.artGraphics.setVisible(false);

    if (played !== null && played.card.art !== null) {
      this.artImage.setTexture(cardArtTextureKey(played.card.art)).setVisible(true);
    } else if (played !== null) {
      paintDrawnCardArt(this.artGraphics, played.card.id, artScale * 16, accent);
      this.artGraphics.setVisible(true);
    }

    const nameFont = Phaser.Math.Clamp(Math.round(h * 0.082), 8, 11);
    this.nameText
      .setFontSize(nameFont)
      .setWordWrapWidth(w - pad * 2)
      .setPosition(0, h / 2 - Math.round(footer * 0.45));

    // Efekt unosi się nad miniaturą, żeby nie zasłaniał obrazka.
    const effectFont = Phaser.Math.Clamp(Math.round(h * 0.1), 10, 13);
    this.effectText
      .setFontSize(effectFont)
      .setWordWrapWidth(Math.max(w, 120))
      .setPosition(0, -h / 2 - 3);

    const allyFont = Phaser.Math.Clamp(Math.round(h * 0.075), 8, 10);
    this.allyText
      .setFontSize(allyFont)
      .setWordWrapWidth(w - pad * 2)
      .setPosition(0, h / 2 - pad);
  }
}
