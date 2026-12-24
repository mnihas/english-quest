import type Phaser from 'phaser';
import { FORGE_ART, HERO_TEXTURE, TILE_SHEETS } from '../systems/assets';
import { FORGE_DATA } from '../systems/gameData';
import { text } from '../systems/texts';
import { forgeCardById } from './forgeAlbumView';
import { drawForgeCard } from './forgeCard';
import { Sketch } from './sketch';
import { TutorialPanel } from './tutorialPanel';

const PAGES = 5;

/** Samouczek kuźni „Jak grać?” (W-132): pięć stron z rysunkami z gry. */
export class ForgeTutorial extends TutorialPanel {
  constructor(scene: Phaser.Scene, onClose: () => void) {
    super(scene, onClose, PAGES);
  }

  protected pageLabel(page: number): string {
    return text(`forge.tutorial.page${String(page + 1)}`, {
      need: FORGE_DATA.qualities[0]!.hotNeeded,
      all: FORGE_DATA.sentencesPerForging + 1,
    });
  }

  protected paintPage(page: number, container: Phaser.GameObjects.Container): void {
    const sketch = new Sketch(this.scene, container);
    if (page === 0) this.paintWords(sketch);
    else if (page === 1) this.paintHeat(sketch);
    else if (page === 2) this.paintBellows(sketch);
    else if (page === 3) this.paintResults(sketch);
    else this.paintRack(sketch);
  }

  private tile(sketch: Sketch, x: number, y: number, width: number, label: string, glow = false): void {
    if (glow) sketch.box(x - 4, y - 4, width + 8, 58, { fill: 0xffd166 });
    sketch.box(x, y, width, 50, { fill: 0xa4aec4, stroke: 0x1a1220 });
    sketch.box(x + 3, y + 3, width - 6, 6, { fill: 0xc6cede });
    sketch.box(x + 3, y + 40, width - 6, 7, { fill: 0x5e667c });
    sketch.text(x, y - 1, width, 50, label, { size: 32, color: '#1a1220', align: 'center' });
  }

  private iron(sketch: Sketch, x: number, y: number, width: number, label: string, hot: boolean): void {
    sketch.box(x, y, width, 54, { fill: hot ? 0xffab3d : 0x4c5368, stroke: 0x1a1220 });
    sketch.box(x + 3, y + 3, width - 6, 7, { fill: hot ? 0xffd98a : 0x6b687c });
    sketch.text(x + 14, y, width - 20, 54, label, { size: 32, color: hot ? '#3a1a08' : '#e8e3ff' });
  }

  private paintWords(sketch: Sketch): void {
    sketch.box(-170, -78, 340, 46, { fill: 0x2b2338, stroke: 0xc98450 });
    sketch.text(-160, -78, 320, 46, 'Mam psa.', { size: 32, color: '#ffffff', align: 'center' });
    this.iron(sketch, -170, -24, 340, 'I have', true);
    this.tile(sketch, -170, 34, 90, 'dog.');
    this.tile(sketch, -45, 34, 80, 'a', true);
    sketch.image(HERO_TEXTURE, 210, 20, 4);
    sketch.image(TILE_SHEETS.dungeon.key, 256, 10, 3, 117);
  }

  private paintHeat(sketch: Sketch): void {
    this.iron(sketch, -300, -50, 250, 'I have a dog.', true);
    this.iron(sketch, 50, -50, 250, 'I have a', false);
    this.addArrow(sketch.root, 'right', -30, -23, 60);
    sketch.box(-300, 24, 250, 24, { fill: 0x14121f, stroke: 0x6b5bb0 });
    sketch.box(-296, 28, 170, 16, { fill: 0xffd166 });
    sketch.box(50, 24, 250, 24, { fill: 0x14121f, stroke: 0x6b5bb0 });
  }

  private paintBellows(sketch: Sketch): void {
    sketch.image(FORGE_ART.upgrades.key, -270, -60, 5, 0);
    this.addArrow(sketch.root, 'right', -130, 0, 70);
    this.iron(sketch, -40, -27, 270, 'I have a dog.', true);
  }

  private paintResults(sketch: Sketch): void {
    [true, true, false, true].forEach((hot, index) => {
      sketch.box(-290 + index * 62, -26, 50, 52, { fill: hot ? 0xff9a3d : 0x6b7a94, stroke: 0x14121f });
    });
    this.addArrow(sketch.root, 'right', -24, 0, 70);
    drawForgeCard(sketch, 80, -76, 110, 146, forgeCardById('kowadlo'), { quality: 1 });
  }

  private paintRack(sketch: Sketch): void {
    drawForgeCard(sketch, -250, -76, 110, 146, forgeCardById('kowadlo'), { quality: 1 });
    this.addArrow(sketch.root, 'right', -110, 0, 70);
    sketch.image(FORGE_ART.upgrades.key, -20, -60, 5, 2);
    this.addArrow(sketch.root, 'right', 120, 0, 70);
    sketch.image(HERO_TEXTURE, 215, -34, 4);
  }
}
