import Phaser from 'phaser';
import { cardArtTextureKey } from '../systems/cardArt';
import { cardName, cardText } from '../systems/cardText';
import type { PlayedCard } from '../systems/table';
import { MINI_LINE, NAME_WIDTH, wrapEffects, type TableRow } from '../systems/tableLayout';
import { paintDrawnCardArt } from './cardArtGraphics';
import { paintCard, paintHeart, paintShield, paintSword, type CardIconPainter } from './cardIcons';
import { FACTION_STYLES, cardFrameColor, factionColor } from './factions';
import { crispText } from './textResolution';
import { MIN_BODY_SIZE, fitTileLabel, smallStyle } from './textStyles';

const CARD_FILL = 0x161226;
const NAME_COLOR = '#f7f3ff';
const ICON_SIZE = 14;
const ICON_GAP = 2;
const EFFECT_GAP = 6;
const EFFECT_LINE = 18;

interface EffectStyle {
  readonly key: 'damage' | 'shield' | 'draw' | 'hearts';
  readonly paint: CardIconPainter;
  readonly color: number;
}

const EFFECTS: readonly EffectStyle[] = [
  { key: 'damage', paint: paintSword, color: 0xffd166 },
  { key: 'shield', paint: paintShield, color: 0xaad4ff },
  { key: 'draw', paint: paintCard, color: 0xc9c2ff },
  { key: 'hearts', paint: paintHeart, color: 0xff9fb0 },
];

/**
 * Karta zagrana w tej turze (W-191): obrazek i nazwa, a nad nią efekty jako
 * ikona z liczbą. Przy premii sojuszu nad nazwą stoi „Sojusz +1” w kolorze
 * drużyny. Żaden napis nie jest szerszy niż karta.
 */
export class CardMiniature {
  readonly root: Phaser.GameObjects.Container;

  private readonly base: Phaser.GameObjects.Graphics;
  private readonly artGraphics: Phaser.GameObjects.Graphics;
  private readonly artImage: Phaser.GameObjects.Image;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly allyText: Phaser.GameObjects.Text;
  private readonly effectIcons: Phaser.GameObjects.Graphics[];
  private readonly effectTexts: Phaser.GameObjects.Text[];

  constructor(scene: Phaser.Scene) {
    this.base = scene.add.graphics();
    this.artGraphics = scene.add.graphics();
    this.artImage = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.nameText = crispText(scene, 0, 0, '', smallStyle(NAME_COLOR, {
        align: 'center',
        maxLines: 2,
      }))
      .setOrigin(0.5);
    this.allyText = crispText(scene, 0, 0, '', smallStyle(NAME_COLOR)).setOrigin(0.5);
    this.effectIcons = EFFECTS.map(() => scene.add.graphics());
    this.effectTexts = EFFECTS.map(({ color }) =>
      crispText(scene, 0, 0, '', smallStyle(`#${color.toString(16)}`)).setOrigin(0, 0.5),
    );
    this.root = scene.add.container(0, 0, [
      this.base,
      this.artGraphics,
      this.artImage,
      this.nameText,
      this.allyText,
      ...this.effectIcons,
      ...this.effectTexts,
    ]);
    this.root.setVisible(false);
  }

  setPosition(x: number, y: number): void {
    this.root.setPosition(Math.round(x), Math.round(y));
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
  }

  isVisible(): boolean {
    return this.root.visible;
  }

  /** Rysuje kartę; (0, 0) to jej środek. */
  draw(played: PlayedCard, row: TableRow): void {
    const { card } = played;
    const { cardWidth: w, cardHeight: h, named, artSize } = row;
    const accent = FACTION_STYLES[card.faction].accent;

    this.base
      .clear()
      .fillStyle(CARD_FILL, 1)
      .fillRoundedRect(-w / 2, -h / 2, w, h, 6)
      .fillStyle(accent, 0.16)
      .fillRoundedRect(-w / 2, -h / 2, w, h, 6)
      .lineStyle(2, cardFrameColor(card), 1)
      .strokeRoundedRect(-w / 2, -h / 2, w, h, 6);

    // Od dołu: nazwa (1 albo 2 linie na środku swojego pola), sojusz, obrazek.
    const nameTop = named ? h / 2 - 2 - MINI_LINE * 2 : h / 2;
    this.nameText
      .setText(named ? fitTileLabel(cardName(card), NAME_WIDTH, MIN_BODY_SIZE).text : '')
      .setPosition(0, Math.round(nameTop + MINI_LINE));
    const ally = named && played.allyBonus && card.ally !== null ? card.ally : null;
    this.allyText
      .setText(ally === null ? '' : cardText('battle.allyNote', { n: ally.value }))
      .setColor(factionColor(card.faction))
      .setPosition(0, Math.round(nameTop - MINI_LINE / 2 + 1));
    const artBottom = ally === null ? nameTop : nameTop - MINI_LINE + 2;
    this.drawArt(played, Math.round((-h / 2 + 2 + artBottom) / 2), artSize, accent);

    this.drawEffects(played, w, -h / 2);
  }

  private drawArt(played: PlayedCard, y: number, size: number, accent: number): void {
    const { art, id } = played.card;
    this.artGraphics.clear();
    this.artImage.setVisible(art !== null);
    if (art !== null) {
      this.artImage.setTexture(cardArtTextureKey(art)).setScale(size / 16).setPosition(0, y);
    } else {
      this.artGraphics.setPosition(0, y);
      paintDrawnCardArt(this.artGraphics, id, size, accent);
    }
  }

  private drawEffects(played: PlayedCard, maxWidth: number, cardTop: number): void {
    const shown: number[] = [];
    EFFECTS.forEach(({ key }, index) => {
      const value = played[key];
      this.effectIcons[index]!.clear();
      this.effectTexts[index]!.setText(value > 0 ? String(value) : '');
      if (value > 0) shown.push(index);
    });
    const widths = shown.map((index) => ICON_SIZE + ICON_GAP + this.effectTexts[index]!.width);
    const rows = wrapEffects(widths, maxWidth, EFFECT_GAP);
    rows.forEach((row, rowIndex) => {
      const total = row.reduce((sum, item) => sum + widths[item]!, (row.length - 1) * EFFECT_GAP);
      const y = Math.round(cardTop - EFFECT_LINE * (rows.length - rowIndex) + EFFECT_LINE / 2);
      let x = Math.round(-total / 2);
      for (const item of row) {
        const index = shown[item]!;
        const { paint, color } = EFFECTS[index]!;
        paint(this.effectIcons[index]!.setPosition(x + ICON_SIZE / 2, y), ICON_SIZE, color);
        this.effectTexts[index]!.setPosition(x + ICON_SIZE + ICON_GAP, y);
        x += widths[item]! + EFFECT_GAP;
      }
    });
  }
}
