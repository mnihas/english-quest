import Phaser from 'phaser';
import { GAMES } from '../systems/gameData';
import type { Rect } from '../systems/layout';
import { playLog } from '../systems/playLog';
import {
  REPORT_COLUMNS,
  REPORT_PERIODS,
  columnValue,
  lastDays,
  placeName,
  reportText,
  summarize,
} from '../systems/playReport';
import { layoutPlayStats } from '../systems/playStatsLayout';
import { text } from '../systems/texts';
import { copyText } from './copyText';
import { ModalPanel } from './modalPanel';
import { readSafeAreaInsets } from './safeArea';
import { Sketch, type TextOptions } from './sketch';

const GOLD = '#ffd166';
const MUTED = '#c9c1f0';
const BACKDROP_DEPTH = 1700;

/** Okienko „Statystyki gry” (W-193) otwierane z ustawień: tabela i „Kopiuj”. */
export class PlayStatsPanel {
  private readonly modal: ModalPanel;
  private readonly view: Phaser.GameObjects.Container;
  private period: number = REPORT_PERIODS[0];
  private copied: 'copied' | 'copyFailed' | null = null;
  private openState = false;

  constructor(private readonly scene: Phaser.Scene) {
    this.modal = new ModalPanel(scene, { backdropDepth: BACKDROP_DEPTH });
    this.view = scene.add.container(0, 0).setDepth(BACKDROP_DEPTH + 2);
  }

  open(): void {
    this.openState = true;
    this.copied = null;
    this.modal.show();
    this.layout();
  }

  close(): void {
    this.openState = false;
    this.modal.hide();
    this.view.removeAll(true);
  }

  layout(): void {
    if (!this.openState) return;
    const { width, height } = this.scene.scale;
    const l = layoutPlayStats(
      width,
      height,
      readSafeAreaInsets(),
      GAMES.length,
      REPORT_COLUMNS.length,
    );
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);
    this.view.removeAll(true);
    const sketch = new Sketch(this.scene, this.view);
    const write = (r: Rect, content: string, options: TextOptions): void => {
      sketch.text(r.x, r.y, r.width, r.height, content, options);
    };

    write(l.title, `${text('play.title')}: ${text('play.period', { n: this.period })}`, {
      size: 16,
      color: GOLD,
      align: 'center',
      title: true,
    });
    const rows = summarize(playLog.days(), lastDays(this.period, new Date()));
    const header = [text('play.place'), ...REPORT_COLUMNS.map((column) => text(`play.${column}`))];
    header.forEach((label, column) => {
      const cell = l.cells[0]![column]!;
      write({ ...cell, width: cell.width - 6 }, label.replace(' ', '\n'), {
        size: 20,
        color: MUTED,
        align: column === 0 ? 'left' : 'center',
        wrap: true,
      });
    });
    rows.forEach((row, index) => {
      const cells = l.cells[index + 1]!;
      const first = cells[0]!;
      if (index % 2 === 0) {
        sketch.box(first.x - 6, first.y, l.panel.width - 20, first.height, { fill: 0x2a2545, radius: 6 });
      }
      write(first, placeName(row.place), { size: 24 });
      REPORT_COLUMNS.forEach((column, at) => {
        const value = columnValue(row, column);
        write(cells[at + 1]!, String(value), {
          size: 24,
          align: 'center',
          color: value === 0 ? MUTED : '#ffffff',
        });
      });
    });
    write(l.note, text(this.copied === null ? 'play.note' : `play.${this.copied}`), {
      size: 22,
      color: this.copied === null ? MUTED : GOLD,
      align: 'center',
      wrap: true,
    });

    const button = (r: Rect, label: string, onClick: () => void): void => {
      sketch.button(r.x, r.y, r.width, r.height, label, onClick, { size: 24 });
    };
    const other = REPORT_PERIODS.find((period) => period !== this.period)!;
    button(l.period, text('play.show', { n: other }), () => {
      this.period = other;
      this.copied = null;
      this.layout();
    });
    button(l.copy, text('play.copy'), () => void this.copy());
    button(l.close, text('play.close'), () => this.close());
  }

  private async copy(): Promise<void> {
    const done = await copyText(reportText(playLog.days(), new Date()));
    this.copied = done ? 'copied' : 'copyFailed';
    this.layout();
  }
}
