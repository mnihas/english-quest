import type Phaser from 'phaser';
import { HERO_TEXTURE, TILE_SHEETS } from '../systems/assets';
import { HARBOUR_ZONES } from '../systems/harbourData';
import { text } from '../systems/texts';
import { FISH_SHADOW } from './harbourTextures';
import { ZONE_COLORS, drawFishImage } from './harbourTripViews';
import { paintSpeakerIcon } from './icons';
import { Sketch } from './sketch';
import { TutorialPanel } from './tutorialPanel';

const PAGES = 5;
const ZONE_SAMPLES = [
  { fish: 'perch', scale: 2, label: 'ham' },
  { fish: 'salmon', scale: 3, label: 'ham / jam' },
  { fish: 'shark', scale: 4, label: 'I like ham.' },
] as const;

/** Samouczek przystani „Jak grać?” (W-143): pięć stron z rysunkami z gry. */
export class HarbourTutorial extends TutorialPanel {
  constructor(scene: Phaser.Scene, onClose: () => void) {
    super(scene, onClose, PAGES);
  }

  protected pageLabel(page: number): string {
    return text(`harbour.tutorial.page${String(page + 1)}`);
  }

  protected paintPage(page: number, container: Phaser.GameObjects.Container): void {
    const sketch = new Sketch(this.scene, container);
    if (page === 0) this.paintListen(sketch);
    else if (page === 1) this.paintZones(sketch);
    else if (page === 2) this.paintReel(sketch);
    else if (page === 3) this.paintFirstTry(sketch);
    else this.paintBasket(sketch);
  }

  private speaker(sketch: Sketch, x: number, y: number, word: string): void {
    sketch.box(x, y, 190, 60, { fill: 0x2a2545, stroke: 0x8b7fd0, radius: 8 });
    const icon = this.scene.add.graphics({ x: x + 36, y: y + 30 });
    paintSpeakerIcon(icon, 44, 44);
    sketch.add(icon);
    sketch.text(x + 66, y, 116, 58, word, { size: 32, color: '#ffd166', align: 'center' });
  }

  private fish(sketch: Sketch, x: number, y: number, label: string, good: boolean): void {
    drawFishImage(sketch, 'salmon', x + 65, y + 28, 3, FISH_SHADOW);
    sketch.box(x, y + 58, 130, 40, { fill: 0x14121f, stroke: good ? 0x8ef0b0 : 0x5aa9e6, radius: 8 });
    sketch.text(x + 4, y + 58, 122, 38, label, { size: 28, color: '#ffffff', align: 'center' });
  }

  private paintListen(sketch: Sketch): void {
    sketch.box(-310, -84, 620, 168, { fill: 0x2a78a8, radius: 12 });
    this.speaker(sketch, -296, -30, 'jacket');
    this.addArrow(sketch.root, 'right', -84, 0, 70);
    this.fish(sketch, 6, -50, 'kurtka', true);
    this.fish(sketch, 160, -50, 'szalik', false);
  }

  private paintZones(sketch: Sketch): void {
    ZONE_SAMPLES.forEach(({ fish, scale, label }, index) => {
      const x = -314 + index * 214;
      const zone = HARBOUR_ZONES[index]!;
      sketch.box(x, -84, 200, 168, { fill: 0x2a78a8, radius: 12 });
      drawFishImage(sketch, fish, x + 100, -36, scale, FISH_SHADOW);
      sketch.text(x + 6, 8, 188, 32, text(`harbour.zone.${zone}`), {
        size: 28,
        color: ZONE_COLORS[zone],
        align: 'center',
      });
      sketch.text(x + 6, 42, 188, 32, label, { size: 26, color: '#ffffff', align: 'center' });
    });
  }

  private paintReel(sketch: Sketch): void {
    for (const [x, zoneY, hold] of [[-230, -74, true], [90, 14, false]] as const) {
      sketch.box(x, -84, 60, 168, { fill: 0x153f64, stroke: 0x8b7fd0 });
      sketch.box(x + 4, zoneY, 52, 62, { fill: 0x8ef0b0, radius: 6 });
      drawFishImage(sketch, 'salmon', x + 30, zoneY + 31, 1.5);
      this.addArrow(sketch.root, hold ? 'up' : 'down', x + 110, 0, 60);
      // Palec: pełny, gdy trzyma, i sam obrys, gdy puszcza.
      sketch.box(x + 150, -20, 40, 40, {
        stroke: 0xffd166,
        strokeWidth: 4,
        radius: 20,
        ...(hold ? { fill: 0xffd166 } : {}),
      });
    }
  }

  private paintFirstTry(sketch: Sketch): void {
    for (const [x, zone, scale] of [[-270, 100, 5], [70, 60, 3]] as const) {
      sketch.box(x, -84, 50, 168, { fill: 0x153f64, stroke: 0x8b7fd0 });
      sketch.box(x + 4, -zone / 2, 42, zone, { fill: 0x8ef0b0, radius: 6 });
      drawFishImage(sketch, 'salmon', x + 150, 0, scale);
    }
  }

  private paintBasket(sketch: Sketch): void {
    drawFishImage(sketch, 'salmon', -230, 0, 4);
    this.addArrow(sketch.root, 'right', -130, 0, 60);
    sketch.box(-70, -28, 56, 56, { fill: 0xffd166, stroke: 0xc8962e, strokeWidth: 5, radius: 28 });
    sketch.image(HERO_TEXTURE, 40, -34, 4);
    sketch.text(104, -60, 60, 40, '+1', { size: 32, color: '#ffb3c0' });
    sketch.image(TILE_SHEETS.town.key, 190, -34, 4, 115);
    sketch.text(254, -60, 60, 40, '+1', { size: 32, color: '#8ef0b0' });
  }
}
