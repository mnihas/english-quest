import Phaser from 'phaser';
import { DEFAULT_LANG, localizedText } from '../systems/i18n';
import type { Rect } from '../systems/layout';
import {
  POTATO_CARDS,
  SECRET_POTATO,
  cardKind,
  cardVoiceFile,
  countCards,
  type PotatoCard,
} from '../systems/potatoes';
import { layoutPotatoes } from '../systems/potatoesLayout';
import { loadSave, type SaveData } from '../systems/save';
import { findLesson } from '../systems/school';
import { getUiLang } from '../systems/settings';
import { isMuted } from '../systems/sfx';
import { text } from '../systems/texts';
import { LineVoice } from '../ui/lineVoice';
import { potatoPicture } from '../ui/potatoArt';
import { readSafeAreaInsets } from '../ui/safeArea';
import { Sketch } from '../ui/sketch';
import { updateTextResolution } from '../ui/textResolution';

const BACKGROUND = 0x14121f;
const NAME_HEIGHT = 26;
const FRAME = 3;

/**
 * Album „Magiczne ziemniaki” (W-204), otwierany z „Postępów”. Zdobyte kartki mają tło,
 * złote złotą ramkę, a niezdobyte są ciemnym kształtem. Dotknięcie pokazuje i czyta zdanie.
 */
export class PotatoesScene extends Phaser.Scene {
  private save!: SaveData;
  private view!: Phaser.GameObjects.Container;
  private voice!: LineVoice;
  private selected: PotatoCard | null = null;

  constructor() {
    super('Potatoes');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.selected = null;
    this.save = loadSave();
    this.sound.mute = isMuted();
    this.view = this.add.container(0, 0);
    this.voice = new LineVoice(this);
    this.redraw();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.redraw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.redraw, this);
    });
  }

  private redraw(): void {
    updateTextResolution(this);
    this.view.removeAll(true);
    const sketch = new Sketch(this, this.view);
    const l = layoutPotatoes(this.scale.width, this.scale.height, readSafeAreaInsets());
    const { back, title, count } = l;
    sketch.button(back.x, back.y, back.width, back.height, text('achievements.back'), () =>
      this.scene.start('Stats'),
    );
    sketch.text(title.x, title.y, title.width, title.height, text('potatoes.title'), {
      size: 24,
      color: '#ffd166',
      align: 'center',
      title: true,
    });
    const { n, all, gold } = countCards(this.save.school);
    sketch.text(count.x, count.y, count.width, count.height, text('achievements.count', { n, all }), {
      size: 26,
      align: 'right',
    });
    POTATO_CARDS.forEach((item, index) => this.drawCard(sketch, l.tiles[index]!, item));
    const last = l.tiles[POTATO_CARDS.length]!;
    sketch.text(last.x, last.y, last.width, last.height, text('potatoes.gold', { n: gold, all }), {
      size: 26,
      color: '#ffd166',
      align: 'center',
    });
    this.drawDetail(sketch, l.detail);
  }

  private drawCard(sketch: Sketch, tile: Rect, item: PotatoCard): void {
    const { x, y, width, height } = tile;
    const kind = cardKind(this.save.school, item.id);
    const earned = kind !== 'none';
    sketch.box(x, y, width, height, { fill: earned ? 0x2c264b : 0x1b1730 });
    const area = {
      x: x + FRAME,
      y: y + FRAME,
      width: width - FRAME * 2,
      height: height - NAME_HEIGHT - FRAME,
    };
    for (const image of potatoPicture(this, item.id, area, 2, kind)) sketch.add(image);
    sketch.box(x, y, width, height, {
      stroke: kind === 'gold' ? 0xffd166 : earned ? 0x8b7fd0 : 0x4a4270,
      strokeWidth: kind === 'gold' ? 5 : FRAME,
    });
    if (item === this.selected) {
      sketch.box(x - 3, y - 3, width + 6, height + 6, { stroke: 0xffffff });
    }
    const name = earned ? (localizedText(item.short ?? item.name, getUiLang()) ?? '') : '???';
    sketch.text(x + 5, y + height - NAME_HEIGHT - 1, width - 10, NAME_HEIGHT - 4, name, {
      size: 22,
      color: kind === 'gold' ? '#ffd166' : earned ? '#ffffff' : '#b4abd8',
      align: 'center',
    });
    sketch.tap(x, y, width, height, () => {
      this.selected = item;
      // Rysowanie od nowa usuwa dotknięte pole, więc czekamy do końca zdarzenia.
      this.time.delayedCall(0, () => this.redraw());
      if (earned) this.voice.sayFile(cardVoiceFile(item.id));
      else this.voice.stop();
    });
  }

  private drawDetail(sketch: Sketch, { x, y, width, height }: Rect): void {
    sketch.box(x, y, width, height, { fill: 0x1b1730, stroke: 0xffd166, radius: 10 });
    const item = this.selected;
    const earned = item !== null && cardKind(this.save.school, item.id) !== 'none';
    if (item === null || !earned) {
      sketch.text(x + 12, y, width - 24, height, this.hint(item), {
        size: 26,
        color: '#c9c1f0',
        align: 'center',
      });
      return;
    }
    const polish = getUiLang() === DEFAULT_LANG;
    sketch.text(x + 16, y + (polish ? 4 : 0), width - 32, polish ? 28 : height, item.card.en, {
      size: 27,
      color: '#ffd166',
      align: 'center',
    });
    if (polish) {
      sketch.text(x + 16, y + 31, width - 32, 25, item.card.pl, { size: 23, align: 'center' });
    }
  }

  private hint(item: PotatoCard | null): string {
    if (item === null) return text('potatoes.hint');
    if (item.id === SECRET_POTATO) return text('potatoes.secret');
    const lesson = localizedText(findLesson(item.id).title, getUiLang()) ?? '';
    return text('potatoes.how', { lesson });
  }
}
