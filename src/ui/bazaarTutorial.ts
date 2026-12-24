import type Phaser from 'phaser';
import type { ShelfItem } from '../systems/bazaar';
import type { GoodColor, Regular } from '../systems/bazaarData';
import { BAZAAR_DATA } from '../systems/gameData';
import { text } from '../systems/texts';
import { drawGift, drawGood, drawPerson, drawTeaCup } from './bazaarTextures';
import { drawHearts } from './bazaarViews';
import { Sketch } from './sketch';
import { TutorialPanel } from './tutorialPanel';

const PAGES = 5;

function sample(id: string, color: GoodColor | null): ShelfItem {
  return { good: BAZAAR_DATA.goods.find((good) => good.id === id)!, color };
}

function person(id: string): Regular {
  return BAZAAR_DATA.regulars.find((regular) => regular.id === id)!;
}

/** Samouczek bazaru „Jak grać?” (W-149): pięć stron z rysunkami z gry. */
export class BazaarTutorial extends TutorialPanel {
  constructor(scene: Phaser.Scene, onClose: () => void) {
    super(scene, onClose, PAGES);
  }

  protected pageLabel(page: number): string {
    return text(`bazaar.tutorial.page${String(page + 1)}`);
  }

  protected paintPage(page: number, container: Phaser.GameObjects.Container): void {
    const sketch = new Sketch(this.scene, container);
    if (page === 0) this.paintNote(sketch);
    else if (page === 1) this.paintAsk(sketch, 'A red cap, please.', true);
    else if (page === 2) this.paintAsk(sketch, 'Have you got a green cap?', false);
    else if (page === 3) this.paintPatience(sketch);
    else this.paintGift(sketch);
  }

  private bubble(sketch: Sketch, x: number, width: number, label: string): void {
    sketch.box(x, -40, width, 60, { fill: 0xfff6e4, stroke: 0x3f2631, strokeWidth: 4, radius: 10 });
    sketch.text(x + 10, -40, width - 20, 58, label, { size: 28, color: '#2a1a24', align: 'center' });
  }

  private tile(sketch: Sketch, x: number, item: ShelfItem, chosen: boolean): void {
    sketch.box(x, -46, 92, 92, { fill: 0x2b2338, stroke: chosen ? 0xffd166 : 0x4a4270, strokeWidth: 4, radius: 8 });
    drawGood(sketch, item, x + 46, 0, 4);
  }

  private paintNote(sketch: Sketch): void {
    drawPerson(sketch, person('mrs-hill'), -280, 0, 5);
    this.bubble(sketch, -230, 300, 'My hands are cold.');
    this.addArrow(sketch.root, 'right', 84, 0, 60);
    this.tile(sketch, 160, sample('gloves', 'blue'), true);
  }

  private paintAsk(sketch: Sketch, label: string, have: boolean): void {
    drawPerson(sketch, person('tom'), -286, 0, 5);
    this.bubble(sketch, -238, 290, label);
    this.tile(sketch, 72, sample('cap', 'red'), have);
    this.tile(sketch, 172, sample('cap', 'blue'), false);
    if (have) return;
    sketch.box(72, 52, 192, 34, { fill: 0x2a2545, stroke: 0xffd166, strokeWidth: 4 });
    sketch.text(78, 52, 180, 32, "Sorry, I haven't.", { size: 24, align: 'center' });
  }

  private paintPatience(sketch: Sketch): void {
    for (const [y, part, coins] of [[-60, 0.9, 5], [6, 0.3, 2]] as const) {
      sketch.box(-280, y, 260, 26, { fill: 0x14121f, stroke: 0x8b7fd0 });
      sketch.box(-277, y + 3, 254 * part, 20, { fill: part > 0.5 ? 0x5ecb6b : 0xffb03d });
      for (let coin = 0; coin < coins; coin += 1) {
        sketch.box(4 + coin * 32, y, 26, 26, { fill: 0xffd166, stroke: 0xc8962e, radius: 13 });
      }
    }
    drawTeaCup(sketch, 240, -14, 6);
  }

  private paintGift(sketch: Sketch): void {
    const regular = person('ben');
    drawPerson(sketch, regular, -190, -16, 6);
    drawHearts(sketch, -240, 42, 3, 3, 28);
    this.addArrow(sketch.root, 'right', -90, 0, 80);
    drawGift(sketch, regular.gift, 60, 0, 6);
    drawGift(sketch, person('rose').gift, 180, 0, 6);
  }
}
