import Phaser from 'phaser';
import { HERO_TEXTURE } from '../systems/assets';
import type { GameFrame } from '../systems/gameFrame';
import type { HarbourTime } from '../systems/harbourData';
import { ROD_TIP, SEA_LEVEL } from '../systems/harbourLayout';
import { ART_SCALE } from '../systems/pixelBuffer';

interface SkyColors {
  readonly bands: readonly [number, number, number, number];
  readonly sun: number;
  readonly cloud: number;
  readonly island: number;
}

/** Niebo pokazuje porę wyprawy: różowy ranek, jasny dzień i złoty wieczór. */
const SKIES: Readonly<Record<HarbourTime, SkyColors>> = {
  morning: {
    bands: [0x8fb8e8, 0xb9c8ee, 0xf0cfdc, 0xffe3cf],
    sun: 0xfff0d0,
    cloud: 0xfff4f6,
    island: 0x6f8fa0,
  },
  day: {
    bands: [0x5aa9e6, 0x7cc0ee, 0xa5d6f2, 0xffe0b0],
    sun: 0xfff3c4,
    cloud: 0xffffff,
    island: 0x5f8f6a,
  },
  evening: {
    bands: [0x4a4a8c, 0x8a5a9c, 0xe07a6a, 0xffb45e],
    sun: 0xffd98a,
    cloud: 0xf0b6c0,
    island: 0x4a4668,
  },
};

const SEA_BANDS = [0x2f86b8, 0x2a78a8, 0x256a98, 0x205c88, 0x1a4d76, 0x153f64] as const;
const ISLAND = [9, 21, 33, 42, 48, 42, 36, 45, 54, 48, 36, 24, 12, 6] as const;
const WEEDS: ReadonlyArray<readonly [number, number, number]> = [
  [330, 70, 0x2f8f5a],
  [352, 48, 0x3fae6a],
  [610, 84, 0x2f8f5a],
  [634, 54, 0x3fae6a],
  [900, 66, 0x2f8f5a],
];
const CLOUDS: ReadonlyArray<readonly [number, number, number]> = [
  [180, 40, 90],
  [420, 70, 120],
  [840, 30, 80],
];
const WAVE_STEP = 24;
const LINE_COLOR = 0xf2eeff;

/** Gdzie kończy się żyłka i czy pływa tam spławik (pole 960×540). */
export interface LineEnd {
  readonly x: number;
  readonly y: number;
  readonly float: boolean;
}

/** Przystań w tle: niebo, morze, pomost z szopą i bohater z wędką (UI.md 5.10). */
export class HarbourBackdrop {
  private readonly sky: Phaser.GameObjects.Graphics;
  private readonly live: Phaser.GameObjects.Graphics;
  private readonly pier: Phaser.GameObjects.Graphics;
  private readonly hero: Phaser.GameObjects.Image;
  private readonly tackle: Phaser.GameObjects.Graphics;
  private frame: GameFrame | null = null;
  private time: HarbourTime = 'day';

  constructor(scene: Phaser.Scene) {
    this.sky = scene.add.graphics();
    this.live = scene.add.graphics();
    this.pier = scene.add.graphics();
    this.hero = scene.add.image(0, 0, HERO_TEXTURE).setOrigin(0, 0).setScale(ART_SCALE);
    this.tackle = scene.add.graphics();
  }

  layout(frame: GameFrame, time: HarbourTime): void {
    this.frame = frame;
    this.time = time;
    this.paintSky(frame, time);
    this.paintPier(frame);
    this.hero.setPosition(frame.x + 150, frame.y + SEA_LEVEL - 87);
  }

  private paintSky(frame: GameFrame, time: HarbourTime): void {
    const { width, height, x, y } = frame;
    const sea = y + SEA_LEVEL;
    const colors = SKIES[time];
    const g = this.sky.clear();
    const band = Math.ceil(sea / colors.bands.length);
    colors.bands.forEach((color, index) => g.fillStyle(color).fillRect(0, index * band, width, band));
    const sunY = time === 'day' ? sea - 136 : sea - 76;
    g.fillStyle(colors.sun).fillRect(x + 700, sunY, 54, 54).fillRect(x + 691, sunY + 9, 72, 36);
    g.fillStyle(colors.island);
    ISLAND.forEach((size, index) => g.fillRect(x + 520 + index * 24, sea - size, 24, size));

    const step = Math.ceil((height - sea) / SEA_BANDS.length);
    SEA_BANDS.forEach((color, index) =>
      g.fillStyle(color).fillRect(0, sea + index * step, width, step),
    );
    // Smugi światła w wodzie.
    g.fillStyle(0xffffff, 0.08);
    for (let ray = 0; ray < 4; ray += 1) {
      const left = x + 300 + ray * 170;
      g.fillPoints(
        [
          { x: left, y: sea + 6 },
          { x: left + 50, y: sea + 6 },
          { x: left - 10, y: height },
          { x: left - 110, y: height },
        ].map((point) => new Phaser.Math.Vector2(point.x, point.y)),
        true,
      );
    }
    for (let px = 0; px < width; px += 12) {
      const wave = Math.sin((px - x) * 0.02) + Math.sin((px - x) * 0.047);
      const sand = 24 + Math.round(wave * 4) * 3;
      g.fillStyle(0xc9a26a).fillRect(px, height - sand, 12, sand);
      g.fillStyle(0xe6c78c).fillRect(px, height - sand, 12, 6);
    }
    for (const [px, up] of [[470, 40], [760, 32]] as const) {
      g.fillStyle(0x6a7488).fillRect(x + px, height - up - 15, 42, 18);
      g.fillStyle(0x8a94a8).fillRect(x + px + 6, height - up - 21, 27, 9);
    }
  }

  private paintPier(frame: GameFrame): void {
    const { x } = frame;
    const sea = frame.y + SEA_LEVEL;
    const g = this.pier.clear();
    for (const px of [24, 108, 192]) {
      g.fillStyle(0x6a4028).fillRect(x + px, sea - 24, 18, 190);
      g.fillStyle(0x8a5a36).fillRect(x + px, sea - 24, 6, 190);
    }
    // Na szerokim ekranie pomost sięga lewej krawędzi.
    g.fillStyle(0xc98a4e).fillRect(0, sea - 42, x + 240, 18);
    g.fillStyle(0x8a5a36);
    for (let px = x + 210; px > 0; px -= 30) g.fillRect(px, sea - 42, 3, 18);
    g.fillStyle(0x6a4028).fillRect(0, sea - 24, x + 240, 6);

    g.fillStyle(0xa8623a).fillRect(x - 42, sea - 150, 108, 108);
    g.fillStyle(0x7c4427);
    for (let row = 0; row < 5; row += 1) g.fillRect(x - 42, sea - 150 + row * 21, 108, 3);
    g.fillStyle(0xe4572e).fillRect(x - 60, sea - 174, 144, 27);
    g.fillStyle(0xa83a20).fillRect(x - 60, sea - 153, 144, 6);
    g.fillStyle(0x4a2a1c).fillRect(x + 21, sea - 96, 30, 54);
    g.fillStyle(0x3a2418).fillRect(x + 84, sea - 69, 33, 27);
    g.fillStyle(0x8a5a36).fillRect(x + 87, sea - 66, 27, 21);
    g.fillStyle(0xc98a4e).fillRect(x + 87, sea - 66, 27, 6);
  }

  /** Ruch w każdej klatce: fale, chmury, wodorosty i żyłka. */
  update(timeMs: number, end: LineEnd | null): void {
    const { frame } = this;
    if (frame === null) return;
    const seconds = timeMs / 1000;
    const { width, height, x } = frame;
    const sea = frame.y + SEA_LEVEL;
    const g = this.live.clear();
    g.fillStyle(SKIES[this.time].cloud, 0.8);
    for (const [cx, cy, size] of CLOUDS) {
      const left = Math.round(x + cx + Math.sin(seconds * 0.12 + cx) * 24);
      g.fillRect(left, frame.y + cy, size, 15).fillRect(left + 15, frame.y + cy - 12, size - 45, 12);
    }
    for (let px = 0; px < width; px += WAVE_STEP) {
      const lift = Math.round(Math.sin(seconds * 2 + px * 0.05)) * 3;
      g.fillStyle((px / WAVE_STEP) % 2 === 1 ? 0x9fdcf0 : 0x6cc4e4);
      g.fillRect(px, sea + lift, WAVE_STEP, 6);
    }
    for (const [px, size, color] of WEEDS) {
      g.fillStyle(color);
      for (let up = 0; up < size; up += 6) {
        const sway = Math.round(Math.sin(up * 0.1 + seconds * 1.5)) * 3;
        g.fillRect(x + px + sway, height - 24 - up, 9, 7);
      }
    }
    this.paintTackle(frame, seconds, end);
  }

  private paintTackle(frame: GameFrame, seconds: number, end: LineEnd | null): void {
    const g = this.tackle.clear();
    const tip = { x: frame.x + ROD_TIP.x, y: frame.y + ROD_TIP.y };
    g.lineStyle(6, 0x6a4028).lineBetween(frame.x + 192, frame.y + SEA_LEVEL - 60, tip.x, tip.y);
    if (end === null) return;
    const bob = end.float ? Math.round(Math.sin(seconds * 2.4) * 2) : 0;
    const x = frame.x + end.x;
    const y = frame.y + end.y + bob;
    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(tip.x, tip.y),
      new Phaser.Math.Vector2((tip.x + x) / 2, frame.y + SEA_LEVEL - 70),
      new Phaser.Math.Vector2(x, y),
    );
    g.lineStyle(2, LINE_COLOR).strokePoints(curve.getPoints(16));
    if (!end.float) return;
    g.fillStyle(0xffffff).fillRect(x - 6, y - 9, 12, 6);
    g.fillStyle(0xe4572e).fillRect(x - 6, y - 3, 12, 9);
  }
}
