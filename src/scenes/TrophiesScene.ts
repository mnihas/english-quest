import Phaser from 'phaser';
import { layoutAchievements } from '../systems/achievementsLayout';
import type { Rect } from '../systems/layout';
import { loadSave, type SaveData } from '../systems/save';
import { isMuted } from '../systems/sfx';
import { text } from '../systems/texts';
import { visitorHat } from '../systems/visitor';
import {
  TROPHY_KINDS,
  VISITOR_TROPHIES,
  countTrophies,
  hasTrophy,
  trophyFullName,
  type VisitorTrophy,
} from '../systems/visitorTrophies';
import { readSafeAreaInsets } from '../ui/safeArea';
import { Sketch } from '../ui/sketch';
import { updateTextResolution } from '../ui/textResolution';
import { dancerTexture, findTexture, souvenirTexture, visitorTexture } from '../ui/visitorArtTextures';
import { VisitorDance } from '../ui/visitorDance';

const BACKGROUND = 0x14121f;
const KIND_COLORS: Record<VisitorTrophy['kind'], string> = {
  hat: '#ff7a55',
  souvenir: '#8ef0b0',
  find: '#ffd166',
  dance: '#ff9ec4',
};
/** Najwięcej jest pamiątek, po jednej z każdego miejsca. */
const COLUMNS = Math.max(
  ...TROPHY_KINDS.map((kind) => VISITOR_TROPHIES.filter((item) => item.kind === kind).length),
);
const NAME_HEIGHT = 30;
/** Skrajne wiersze rysunków są puste, więc mogą wejść pod ramkę pola albo nazwę. */
const EMPTY_EDGE = 4;

/**
 * Ekran „Zdobycze Czekusia” (W-174), otwierany z „Postępów”. Niezdobyte są ciemnym
 * kształtem z podpowiedzią, a zdobyty taniec można obejrzeć jeszcze raz.
 */
export class TrophiesScene extends Phaser.Scene {
  private save!: SaveData;
  private view!: Phaser.GameObjects.Container;
  private dance!: VisitorDance;
  private selected: VisitorTrophy | null = null;

  constructor() {
    super('Trophies');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.selected = null;
    this.save = loadSave();
    this.sound.mute = isMuted();
    this.view = this.add.container(0, 0);
    this.dance = new VisitorDance(this, {
      getSave: () => this.save,
      setSave: (save) => {
        this.save = save;
      },
    });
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
    const { width, height } = this.scale;
    const grid = { rows: TROPHY_KINDS.length, columns: COLUMNS };
    const l = layoutAchievements(width, height, readSafeAreaInsets(), grid);
    const { back, title, count } = l;
    sketch.button(back.x, back.y, back.width, back.height, text('achievements.back'), () =>
      this.scene.start('Stats'),
    );
    sketch.text(title.x, title.y, title.width, title.height, text('trophies.title'), {
      size: 24,
      color: '#ffd166',
      align: 'center',
      title: true,
    });
    sketch.text(
      count.x,
      count.y,
      count.width,
      count.height,
      text('achievements.count', countTrophies(this.save.visitor)),
      { size: 26, align: 'right' },
    );
    TROPHY_KINDS.forEach((kind, row) => {
      const label = l.labels[row]!;
      sketch.text(label.x, label.y, label.width - 6, label.height, text(`trophies.${kind}`), {
        size: 26,
        color: KIND_COLORS[kind],
      });
      VISITOR_TROPHIES.filter((item) => item.kind === kind).forEach((item, column) => {
        this.drawTile(sketch, l.tiles[row]![column]!, item);
      });
    });
    this.drawDetail(sketch, l.detail);
  }

  private drawTile(sketch: Sketch, { x, y, width, height }: Rect, item: VisitorTrophy): void {
    const earned = hasTrophy(this.save.visitor, item);
    sketch.box(x, y, width, height, {
      fill: earned ? 0x2c264b : 0x1b1730,
      stroke: item === this.selected ? 0xffffff : earned ? 0xffd166 : 0x4a4270,
      radius: 10,
    });
    const space = height - NAME_HEIGHT;
    this.drawPicture(sketch, item, earned, x + width / 2, y + space / 2 + 3, space + EMPTY_EDGE);
    const name = earned ? text(`trophies.${item.kind}.${item.id}.name`) : '???';
    sketch.text(x + 4, y + height - NAME_HEIGHT - 2, width - 8, NAME_HEIGHT - 4, name, {
      size: 22,
      color: earned ? '#ffffff' : '#b4abd8',
      align: 'center',
    });
    sketch.tap(x, y, width, height, () => {
      this.selected = item;
      // Rysowanie od nowa usuwa dotknięte pole, więc czekamy do końca zdarzenia.
      this.time.delayedCall(0, () => {
        this.redraw();
        if (item.kind === 'dance' && earned) this.dance.show(item.dance);
      });
    });
  }

  private drawPicture(
    sketch: Sketch,
    item: VisitorTrophy,
    earned: boolean,
    centerX: number,
    centerY: number,
    maxHeight: number,
  ): void {
    const [key, maxScale] = ((): [string, number] => {
      switch (item.kind) {
        case 'hat':
          return [visitorTexture(this, item.prize.hat, 'open', earned), 3];
        case 'souvenir':
          return [souvenirTexture(this, item.place, earned), 4];
        case 'find':
          return [findTexture(this, item.find, earned), 3];
        case 'dance':
          return [dancerTexture(this, visitorHat(this.save.visitor), DANCE_PICTURE[item.dance], earned), 2];
      }
    })();
    const image = sketch.image(key, 0, 0, maxScale);
    // Cały piksel na piksel, ale nie wyżej niż miejsce nad nazwą.
    const scale = Math.max(1, Math.min(maxScale, Math.floor(maxHeight / image.height)));
    image.setScale(scale);
    image.setPosition(
      Math.round(centerX - (image.width * scale) / 2),
      Math.round(centerY - (image.height * scale) / 2),
    );
  }

  private drawDetail(sketch: Sketch, { x, y, width, height }: Rect): void {
    sketch.box(x, y, width, height, { fill: 0x1b1730, stroke: 0xffd166, radius: 10 });
    const item = this.selected;
    if (item === null) {
      sketch.text(x + 12, y, width - 24, height, text('trophies.hint'), {
        size: 26,
        color: '#c9c1f0',
        align: 'center',
      });
      return;
    }
    const earned = hasTrophy(this.save.visitor, item);
    const key = `trophies.${item.kind}.${item.id}`;
    sketch.text(x + 16, y + 4, width - 32, 28, earned ? trophyFullName(item.kind, item.id) : '???', {
      size: 26,
      color: '#ffd166',
    });
    const meetings = item.kind === 'hat' ? item.prize.meetings : 0;
    const n = Math.min(this.save.visitor.meetings, meetings);
    const about =
      item.kind === 'hat'
        ? text('trophies.hat.how', { n, all: meetings })
        : !earned && (item.kind === 'dance' || item.kind === 'find')
          ? text(`trophies.${item.kind}.how`)
          : text(`${key}.${earned ? 'about' : 'how'}`);
    sketch.text(x + 16, y + 30, width - 32, 26, about, { size: 24 });
  }
}

/** Poza na obrazku tańca. */
const DANCE_PICTURE = { wave: 'left', jump: 'up', spin: 'right' } as const;
