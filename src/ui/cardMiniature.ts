import Phaser from 'phaser';
import { cardArtTextureKey } from '../systems/cardArt';
import { cardName, cardText } from '../systems/cardText';
import type { PlayedCard } from '../systems/table';
import type { FactionId } from '../systems/types';
import { paintDrawnCardArt } from './cardArtGraphics';
import { popupLabel } from './effectLabels';
import { FACTION_STYLES, cardFrameColor, factionColor } from './factions';
import { crispText } from './textResolution';
import { MIN_BODY_SIZE, smallStyle } from './textStyles';

const CARD_FILL = 0x161226;
const NAME_COLOR = '#f7f3ff';
const NAME_FONT = MIN_BODY_SIZE;

/**
 * Miniatura karty zagranej w tej turze (120×160 na stole).
 * Pokazuje obrazek przedmiotu i nazwę (VT323 20 px, najwyżej 2 linie
 * wewnątrz karty), a nad sobą efekt karty („-2”, „+1 tarcza”).
 * Przy premii sojuszu dopisuje nad nazwą „Sojusz! +1” w kolorze drużyny.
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
  private width = 120;
  private height = 160;

  constructor(scene: Phaser.Scene) {
    this.base = scene.add.graphics();
    this.artGraphics = scene.add.graphics();
    this.artImage = scene.add.image(0, 0, '__DEFAULT').setVisible(false);

    this.nameText = crispText(scene, 0, 0, '', smallStyle(NAME_COLOR, {
        align: 'center',
        maxLines: 2,
      }))
      .setOrigin(0.5, 1)
      .setPadding(1);

    this.effectText = crispText(scene, 0, 0, '', smallStyle('#ffd166', {
        align: 'center',
        maxLines: 1,
      }))
      .setOrigin(0.5, 1)
      .setPadding(1);

    this.allyText = crispText(scene, 0, 0, '', smallStyle('#ffd166', {
        align: 'center',
        maxLines: 1,
      }))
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
    this.nameText.setText(cardName(played.card));
    this.effectText
      .setText(this.effectLabel(played))
      .setColor(this.effectColor(played.card.faction, played));
    this.allyText
      .setText(
        played.allyBonus && played.card.ally !== null
          ? cardText('battle.allyNote', { n: played.card.ally.value })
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

  /** Wysokość napisu z efektem — stół rezerwuje na niego osobny wiersz. */
  getEffectHeight(): number {
    return this.effectText.height;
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
    const pad = Math.max(4, Math.round(minDim * 0.04));
    const played = this.played;
    const style = played === null ? null : FACTION_STYLES[played.card.faction];
    const accent = style?.accent ?? 0x8b7fd0;

    // Nazwa: VT323 20 px, maks. 2 linie wewnątrz miniatury.
    this.nameText
      .setFontSize(NAME_FONT)
      .setWordWrapWidth(Math.max(20, w - pad * 2))
      .setPosition(0, Math.round(h / 2 - pad));
    const nameHeight = this.nameText.height;

    const allyLabel = this.allyText.text;
    const hasAlly = allyLabel.length > 0;
    this.allyText
      .setVisible(hasAlly)
      .setFontSize(MIN_BODY_SIZE)
      .setWordWrapWidth(Math.max(20, w - pad * 2))
      .setPosition(0, Math.round(h / 2 - pad - nameHeight - 2));
    const allyHeight = hasAlly ? this.allyText.height + 2 : 0;

    // Efekt nad miniaturą — mieści się w wierszu zarezerwowanym przez stół.
    this.effectText
      .setFontSize(MIN_BODY_SIZE)
      .setWordWrapWidth(Math.max(w, 120))
      .setPosition(0, Math.round(-h / 2 - 3));

    const footer = pad + nameHeight + allyHeight + 4;
    const artTop = -h / 2 + Math.max(4, Math.round(h * 0.03));
    const artBottom = h / 2 - footer;
    const artArea = artBottom - artTop;
    const showArt = artArea >= 24;

    this.base.clear();
    this.base.fillStyle(CARD_FILL, 1);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    this.base.fillStyle(accent, 0.16);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    this.base.lineStyle(
      Math.max(2, Math.round(minDim * 0.025)),
      played === null ? accent : cardFrameColor(played.card),
      1,
    );
    this.base.strokeRoundedRect(-w / 2, -h / 2, w, h, 6);

    // Pasek drużyny u góry miniatury.
    this.base.fillStyle(accent, 1);
    this.base.fillRoundedRect(-w / 2, -h / 2, w, Math.max(3, Math.round(h * 0.03)), 3);

    const artScale = Phaser.Math.Clamp(
      Math.min(Math.floor((w - pad * 2) / 16), Math.floor(artArea / 16)),
      1,
      6,
    );
    const artCenterY = Math.round(artTop + artArea / 2);
    this.artImage.setScale(artScale).setPosition(0, artCenterY).setVisible(false);
    this.artGraphics.setPosition(0, artCenterY);
    this.artGraphics.clear();
    this.artGraphics.setVisible(false);

    if (!showArt || played === null) return;
    if (played.card.art !== null) {
      this.artImage.setTexture(cardArtTextureKey(played.card.art)).setVisible(true);
    } else {
      paintDrawnCardArt(this.artGraphics, played.card.id, artScale * 16, accent);
      this.artGraphics.setVisible(true);
    }
  }
}
