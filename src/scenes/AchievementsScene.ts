import Phaser from 'phaser';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_GROUPS,
  achievementProgress,
  awardAchievements,
  countAchievements,
  type Achievement,
  type AchievementAward,
  type AchievementGroup,
} from '../systems/achievements';
import { layoutAchievements } from '../systems/achievementsLayout';
import type { Rect } from '../systems/layout';
import { loadSave, writeSave, type SaveData } from '../systems/save';
import { text } from '../systems/texts';
import { localDateKey } from '../systems/wordStages';
import { drawAchievementIcon } from '../ui/achievementIcon';
import { readSafeAreaInsets } from '../ui/safeArea';
import { playSfx } from '../ui/sfxPlayer';
import { Sketch } from '../ui/sketch';
import { updateTextResolution } from '../ui/textResolution';

const BACKGROUND = 0x14121f;
const GROUP_COLORS: Record<AchievementGroup, string> = {
  arena: '#ff7a55',
  mine: '#8ef0b0',
  forge: '#ffd166',
  learning: '#5aa9e6',
};
const ICON_SCALE = 3;
const ICON_SIZE = 16 * ICON_SCALE;

/**
 * Ekran „Osiągnięcia” (W-136), otwierany z „Postępów”. Zdobyte są kolorowe,
 * pozostałe szare z paskiem postępu; dotknięcie pokazuje, jak je zdobyć.
 */
export class AchievementsScene extends Phaser.Scene {
  private save!: SaveData;
  private award!: AchievementAward;
  private view!: Phaser.GameObjects.Container;
  private selected: Achievement | null = null;

  constructor() {
    super('Achievements');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.selected = null;
    // Postęp sprzed tej funkcji albo z przerwanej gry: nagrodę dajemy tutaj.
    this.award = awardAchievements(loadSave(), localDateKey(new Date()));
    this.save = this.award.save;
    if (this.award.earned.length > 0) {
      writeSave(this.save);
      playSfx(this, 'stars');
    }
    this.view = this.add.container(0, 0);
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
    const l = layoutAchievements(this.scale.width, this.scale.height, readSafeAreaInsets());

    const { back, title, count } = l;
    sketch.button(back.x, back.y, back.width, back.height, text('achievements.back'), () =>
      this.scene.start('Stats'),
    );
    sketch.text(title.x, title.y, title.width, title.height, text('achievements.title'), {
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
      text('achievements.count', countAchievements(this.save)),
      { size: 26, align: 'right' },
    );

    ACHIEVEMENT_GROUPS.forEach((group, row) => {
      const label = l.labels[row]!;
      sketch.text(
        label.x,
        label.y,
        label.width - 6,
        label.height,
        text(`achievements.group.${group}`),
        { size: 28, color: GROUP_COLORS[group] },
      );
      ACHIEVEMENTS.filter((item) => item.group === group).forEach((item, column) => {
        const tile = l.tiles[row]?.[column];
        if (tile !== undefined) this.drawTile(sketch, tile, item);
      });
    });
    this.drawDetail(sketch, l.detail);
  }

  private drawTile(sketch: Sketch, tile: Rect, item: Achievement): void {
    const { x, y, width, height } = tile;
    const { n, all, earned } = achievementProgress(this.save, item);
    if (item === this.selected) {
      sketch.box(x - 3, y - 3, width + 6, height + 6, {
        stroke: 0xffffff,
        strokeWidth: 3,
        radius: 13,
      });
    }
    sketch.box(x, y, width, height, {
      fill: earned ? 0x241f3d : 0x1b1730,
      stroke: earned ? 0xffd166 : 0x4a4270,
      radius: 10,
    });
    const barWidth = width - 24;
    const barY = y + height - 14;
    sketch.box(x + 12, barY, barWidth, 9, { fill: 0x0d0b16 });
    const filled = Math.round((barWidth * n) / all);
    if (filled > 0) {
      sketch.box(x + 12, barY, filled, 9, { fill: earned ? 0x8ef0b0 : 0x8b7fd0 });
    }
    const iconTop = y + Math.max(4, Math.round((height - 38 - ICON_SIZE) / 2));
    drawAchievementIcon(
      sketch,
      item,
      Math.round(x + (width - ICON_SIZE) / 2),
      iconTop,
      ICON_SCALE,
      earned,
    );
    sketch.text(x + 4, y + height - 38, width - 8, 22, text(`achievements.${item.id}.name`), {
      size: 20,
      color: earned ? '#ffffff' : '#b4abd8',
      align: 'center',
    });
    sketch.tap(x, y, width, height, () => {
      this.selected = item;
      // Rysowanie od nowa usuwa dotknięte pole, więc czekamy do końca zdarzenia.
      this.time.delayedCall(0, () => this.redraw());
    });
  }

  private drawDetail(sketch: Sketch, bar: Rect): void {
    const { x, y, width, height } = bar;
    sketch.box(x, y, width, height, { fill: 0x1b1730, stroke: 0xffd166, radius: 10 });
    const item = this.selected;
    if (item === null) {
      const { earned, ore } = this.award;
      const fresh = earned.length > 0;
      const message = fresh
        ? `${text('achievements.newMany', { n: earned.length })}   ${text('achievements.ore', { n: ore })}`
        : text('achievements.hint');
      sketch.text(x + 12, y, width - 24, height, message, {
        size: 26,
        color: fresh ? '#8ef0b0' : '#c9c1f0',
        align: 'center',
      });
      return;
    }
    const { n, all, earned } = achievementProgress(this.save, item);
    drawAchievementIcon(sketch, item, x + 12, y + 6, ICON_SCALE, earned);
    sketch.text(x + 74, y + 4, width - 90, 28, text(`achievements.${item.id}.name`), {
      size: 26,
      color: '#ffd166',
    });
    sketch.text(x + 74, y + 30, width - 90, 26, text(`achievements.${item.id}.goal`), { size: 24 });
    sketch.text(
      x + 74,
      y + 4,
      width - 90,
      28,
      earned ? text('achievements.earned') : text('achievements.progress', { n, all }),
      { size: 24, color: '#8ef0b0', align: 'right' },
    );
    sketch.text(
      x + 74,
      y + 30,
      width - 90,
      26,
      text('achievements.reward', { n: item.reward }),
      { size: 24, color: '#ffd166', align: 'right' },
    );
  }
}
