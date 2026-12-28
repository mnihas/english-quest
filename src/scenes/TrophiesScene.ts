import Phaser from 'phaser';
import { layoutAchievements } from '../systems/achievementsLayout';
import { chapterName } from '../systems/chapterText';
import { stepChapter } from '../systems/chapters';
import { ALL_FINDS, chapterFinds, type VisitorFind } from '../systems/findsData';
import { DEFAULT_LANG } from '../systems/i18n';
import type { Rect } from '../systems/layout';
import { loadSave, type SaveData } from '../systems/save';
import { getChapter, getUiLang } from '../systems/settings';
import { isMuted } from '../systems/sfx';
import { text } from '../systems/texts';
import { visitorHat } from '../systems/visitor';
import {
  countFinds,
  findAbout,
  findFullName,
  findName,
  wordsToFind,
} from '../systems/visitorFinds';
import {
  TROPHY_KINDS,
  VISITOR_TROPHIES,
  countTrophies,
  hasTrophy,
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
  dance: '#ff9ec4',
};
/** Najwięcej jest pamiątek, po jednej z każdego miejsca. */
const COLUMNS = Math.max(
  ...TROPHY_KINDS.map((kind) => VISITOR_TROPHIES.filter((item) => item.kind === kind).length),
);
const NAME_HEIGHT = 30;
const FINDS_COLOR = '#ffd166';
/** Zguby jednego zestawu w 2 rzędach; ósme pole prowadzi do następnego zestawu. */
const FINDS_GRID = { rows: 2, columns: 4 };
/** Ile obrazków mieści pole „Zguby” na ekranie zdobyczy. */
const FINDS_PREVIEW = 7;
/** Skrajne wiersze rysunków są puste, więc mogą wejść pod ramkę pola albo nazwę. */
const EMPTY_EDGE = 4;

/**
 * Ekran „Zdobycze Czekusia” (W-174), otwierany z „Postępów”. Niezdobyte są ciemnym
 * kształtem z podpowiedzią, a zdobyty taniec można obejrzeć jeszcze raz.
 * Zguby z kopalni (W-196) mają własną stronę dla każdego zestawu.
 */
export class TrophiesScene extends Phaser.Scene {
  private save!: SaveData;
  private view!: Phaser.GameObjects.Container;
  private dance!: VisitorDance;
  private selected: VisitorTrophy | null = null;
  /** Zestaw, którego zguby widać; null = wszystkie zdobycze. */
  private findsChapter: number | null = null;
  private selectedFind: VisitorFind | null = null;

  constructor() {
    super('Trophies');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.selected = null;
    this.findsChapter = null;
    this.selectedFind = null;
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
    if (this.findsChapter !== null) {
      this.drawFinds(sketch, this.findsChapter);
      return;
    }
    const { width, height } = this.scale;
    const grid = { rows: TROPHY_KINDS.length + 1, columns: COLUMNS };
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
    this.drawFindsButton(sketch, l.labels.at(-1)!, l.tiles.at(-1)!);
    this.drawDetail(sketch, l.detail);
  }

  /** Czwarty rząd: jedno szerokie pole z ostatnio odkopanymi rzeczami. */
  private drawFindsButton(sketch: Sketch, label: Rect, tiles: readonly Rect[]): void {
    sketch.text(label.x, label.y, label.width - 6, label.height, text('trophies.finds'), {
      size: 26,
      color: FINDS_COLOR,
      wrap: true,
    });
    const { x, y, height } = tiles[0]!;
    const last = tiles.at(-1)!;
    const width = last.x + last.width - x;
    sketch.box(x, y, width, height, { fill: 0x2c264b, stroke: 0x8a7fd0, radius: 10 });
    const owned = ALL_FINDS.filter((find) => this.save.visitor.finds.includes(find.id));
    const shown = owned.length > 0 ? owned.slice(-FINDS_PREVIEW) : ALL_FINDS.slice(0, FINDS_PREVIEW);
    shown.forEach((find, index) => {
      const center = tiles[index]!.x + tiles[index]!.width / 2;
      const key = findTexture(this, find, owned.length > 0);
      this.placeImage(sketch, key, 3, center, y + (height - NAME_HEIGHT) / 2 + 3, height - NAME_HEIGHT);
    });
    const count = { n: owned.length, all: ALL_FINDS.length };
    sketch.text(
      x + 8,
      y + height - NAME_HEIGHT - 2,
      width - 16,
      NAME_HEIGHT - 4,
      text('trophies.finds.open', count),
      { size: 24, align: 'center' },
    );
    sketch.tap(x, y, width, height, () => this.openFinds(getChapter()));
  }

  private openFinds(chapter: number | null): void {
    this.findsChapter = chapter;
    this.selectedFind = null;
    this.redrawLater();
  }

  /** Rysowanie od nowa usuwa dotknięte pole, więc czekamy do końca zdarzenia. */
  private redrawLater(): void {
    this.time.delayedCall(0, () => this.redraw());
  }

  private drawFinds(sketch: Sketch, chapter: number): void {
    const { width, height } = this.scale;
    const l = layoutAchievements(width, height, readSafeAreaInsets(), FINDS_GRID);
    const { back, title, count } = l;
    sketch.button(back.x, back.y, back.width, back.height, text('achievements.back'), () =>
      this.openFinds(null),
    );
    sketch.text(title.x, title.y, title.width, title.height, text('trophies.finds.title'), {
      size: 24,
      color: FINDS_COLOR,
      align: 'center',
      title: true,
    });
    const counts = countFinds(this.save.visitor, chapter);
    sketch.text(count.x, count.y, count.width, count.height, text('achievements.count', counts), {
      size: 26,
      align: 'right',
    });
    const name = l.labels[0]!;
    sketch.text(name.x, name.y, name.width - 6, name.height, chapterName(chapter), {
      size: 26,
      color: FINDS_COLOR,
      wrap: true,
    });
    const tiles = l.tiles.flat();
    chapterFinds(chapter).forEach((find, index) => this.drawFindTile(sketch, tiles[index]!, find));
    const next = tiles.at(-1)!;
    sketch.button(next.x, next.y, next.width, next.height, text('trophies.finds.next'), () =>
      this.openFinds(stepChapter(chapter, 1)),
    );
    this.drawFindDetail(sketch, l.detail, chapter);
  }

  private drawFindTile(sketch: Sketch, tile: Rect, find: VisitorFind): void {
    const earned = this.save.visitor.finds.includes(find.id);
    const name = earned ? findName(find) : '???';
    this.drawFrame(sketch, tile, name, earned, find === this.selectedFind);
    const space = tile.height - NAME_HEIGHT;
    const key = findTexture(this, find, earned);
    this.placeImage(sketch, key, 5, tile.x + tile.width / 2, tile.y + space / 2 + 3, space);
    sketch.tap(tile.x, tile.y, tile.width, tile.height, () => {
      this.selectedFind = find;
      this.redrawLater();
    });
  }

  private drawFindDetail(sketch: Sketch, detail: Rect, chapter: number): void {
    const find = this.selectedFind;
    if (find === null) {
      this.drawHint(sketch, detail, text('trophies.finds.hint'));
      return;
    }
    if (this.save.visitor.finds.includes(find.id)) {
      this.drawAbout(sketch, detail, findFullName(find), findAbout(find));
      return;
    }
    const words = wordsToFind(this.save.words, chapter, find);
    const how =
      words > 0 ? text('trophies.finds.words', { n: words }) : text('trophies.finds.dig');
    this.drawAbout(sketch, detail, '???', how);
  }

  private drawTile(sketch: Sketch, tile: Rect, item: VisitorTrophy): void {
    const earned = hasTrophy(this.save.visitor, item);
    const name = earned ? text(`trophies.${item.kind}.${item.id}.name`) : '???';
    this.drawFrame(sketch, tile, name, earned, item === this.selected);
    const { x, y, width, height } = tile;
    const space = height - NAME_HEIGHT;
    this.drawPicture(sketch, item, earned, x + width / 2, y + space / 2 + 3, space);
    sketch.tap(x, y, width, height, () => {
      this.selected = item;
      // Rysowanie od nowa usuwa dotknięte pole, więc czekamy do końca zdarzenia.
      this.time.delayedCall(0, () => {
        this.redraw();
        if (item.kind === 'dance' && earned) this.dance.show(item.dance);
      });
    });
  }

  private drawFrame(
    sketch: Sketch,
    { x, y, width, height }: Rect,
    name: string,
    earned: boolean,
    selected: boolean,
  ): void {
    sketch.box(x, y, width, height, {
      fill: earned ? 0x2c264b : 0x1b1730,
      stroke: selected ? 0xffffff : earned ? 0xffd166 : 0x4a4270,
      radius: 10,
    });
    sketch.text(x + 4, y + height - NAME_HEIGHT - 2, width - 8, NAME_HEIGHT - 4, name, {
      size: 22,
      color: earned ? '#ffffff' : '#b4abd8',
      align: 'center',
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
        case 'dance':
          return [dancerTexture(this, visitorHat(this.save.visitor), DANCE_PICTURE[item.dance], earned), 2];
      }
    })();
    this.placeImage(sketch, key, maxScale, centerX, centerY, maxHeight);
  }

  /** Obrazek na środku, piksel na piksel, w największej skali, która się mieści. */
  private placeImage(
    sketch: Sketch,
    key: string,
    maxScale: number,
    centerX: number,
    centerY: number,
    space: number,
  ): void {
    const image = sketch.image(key, 0, 0, maxScale);
    const fit = Math.floor((space + EMPTY_EDGE) / image.height);
    const scale = Math.max(1, Math.min(maxScale, fit));
    image.setScale(scale);
    image.setPosition(
      Math.round(centerX - (image.width * scale) / 2),
      Math.round(centerY - (image.height * scale) / 2),
    );
  }

  private drawHint(sketch: Sketch, { x, y, width, height }: Rect, hint: string): void {
    sketch.box(x, y, width, height, { fill: 0x1b1730, stroke: 0xffd166, radius: 10 });
    sketch.text(x + 12, y, width - 24, height, hint, {
      size: 26,
      color: '#c9c1f0',
      align: 'center',
    });
  }

  private drawAbout(sketch: Sketch, { x, y, width, height }: Rect, name: string, about: string): void {
    sketch.box(x, y, width, height, { fill: 0x1b1730, stroke: 0xffd166, radius: 10 });
    sketch.text(x + 16, y + 4, width - 32, 28, name, { size: 26, color: '#ffd166' });
    sketch.text(x + 16, y + 30, width - 32, 26, about, { size: 24 });
  }

  private drawDetail(sketch: Sketch, detail: Rect): void {
    const item = this.selected;
    if (item === null) {
      this.drawHint(sketch, detail, text('trophies.hint'));
      return;
    }
    const earned = hasTrophy(this.save.visitor, item);
    const key = `trophies.${item.kind}.${item.id}`;
    const meetings = item.kind === 'hat' ? item.prize.meetings : 0;
    const n = Math.min(this.save.visitor.meetings, meetings);
    const about =
      item.kind === 'hat'
        ? text('trophies.hat.how', { n, all: meetings })
        : item.kind === 'dance' && !earned
          ? text('trophies.dance.how')
          : text(`${key}.${earned ? 'about' : 'how'}`);
    this.drawAbout(sketch, detail, earned ? this.fullName(`${key}.name`) : '???', about);
  }

  /** Po polsku nazwa jest też po angielsku, żeby przy okazji zapamiętać słowo. */
  private fullName(key: string): string {
    const name = text(key);
    const english = text(key, undefined, 'en');
    return getUiLang() === DEFAULT_LANG && english !== name ? `${name} = ${english}` : name;
  }
}

/** Poza na obrazku tańca. */
const DANCE_PICTURE = { wave: 'left', jump: 'up', spin: 'right' } as const;
