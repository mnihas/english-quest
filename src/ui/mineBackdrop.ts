import Phaser from 'phaser';
import { TILE_SHEETS } from '../systems/assets';
import { mineBiome, paintMineBackdrop, paintRock, type MineBiome } from '../systems/mineArt';
import type { MineLayout } from '../systems/mineLayout';
import { ART_SCALE } from '../systems/pixelBuffer';
import { ensureArtTexture } from './artTextures';
import { workshopArtTexture } from './workshopArtTextures';

const BACKDROP_TEXTURE = 'mine-backdrop';
const BARREL_FRAME = 82;
const CHEST_FRAME = 90;
const PICKAXE_FRAME = 115;
const PICKAXE_REST = 12;
const DUST_COUNT = 14;

/** Tekstura skały o dokładnym rozmiarze; każdy z czterech kształtów jest inny. */
export function rockTexture(
  scene: Phaser.Scene,
  width: number,
  height: number,
  level: number,
  golden: boolean,
  variant: number,
): string {
  const biome = mineBiome(level);
  const w = Math.ceil(width / ART_SCALE);
  const h = Math.ceil(height / ART_SCALE);
  const key = `mine-rock-${biome.id}-${golden ? 'gold' : 'ore'}-${String(variant)}-${String(w)}x${String(h)}`;
  return ensureArtTexture(scene, key, () => paintRock(w, h, biome, golden, 11 + variant * 7));
}

/**
 * Obraz kopalni za skałami (W-105): ściana z belkami i lampami, rekwizyty,
 * unoszące się iskry, kilof z zamachem i odłamki po dobrej odpowiedzi.
 * Losowość jest tylko ozdobna, więc nie używa ziarna gry.
 */
export class MineBackdrop {
  private readonly image: Phaser.GameObjects.Image;
  private readonly glows: Phaser.GameObjects.Ellipse[] = [];
  private readonly props: Phaser.GameObjects.Image[];
  private readonly pickaxe: Phaser.GameObjects.Image;
  private readonly promptBoard: Phaser.GameObjects.Graphics;
  private readonly statusPanel: Phaser.GameObjects.Graphics;
  private readonly dust: Phaser.GameObjects.Rectangle[] = [];
  private biome: MineBiome = mineBiome(1);
  private paintedKey = '';
  private pickaxeLevel = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.image = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setScale(ART_SCALE).setDepth(0);
    for (let index = 0; index < 2; index += 1) {
      const glow = scene.add.ellipse(0, 0, 190, 170, 0xffffff, 0.1).setDepth(1);
      this.glows.push(glow);
      scene.tweens.add({
        targets: glow,
        scale: 1.12,
        alpha: 0.6,
        duration: 760 + index * 190,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    const sheet = TILE_SHEETS.dungeon.key;
    this.props = [BARREL_FRAME, CHEST_FRAME].map((frame) =>
      scene.add.image(0, 0, sheet, frame).setOrigin(0.5, 1).setScale(ART_SCALE + 1).setDepth(3),
    );
    this.pickaxe = scene.add
      .image(0, 0, TILE_SHEETS.town.key, PICKAXE_FRAME)
      .setOrigin(0.5, 0.9)
      .setScale(5)
      .setAngle(PICKAXE_REST)
      .setDepth(6);
    this.promptBoard = scene.add.graphics().setDepth(4);
    this.statusPanel = scene.add.graphics().setDepth(4);
    for (let index = 0; index < DUST_COUNT; index += 1) {
      const mote = scene.add.rectangle(0, 0, 3, 3, 0xffffff).setAlpha(0).setDepth(2);
      this.dust.push(mote);
    }
  }

  /** Kolor kilofa kupionego w warsztacie; poziom 0 to dawny kafelek Kenney (W-111). */
  setPickaxeLevel(level: number): void {
    const safe = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
    if (safe === this.pickaxeLevel && this.pickaxe.texture.key !== '__DEFAULT') return;
    this.pickaxeLevel = safe;
    if (safe <= 0) {
      this.pickaxe.setTexture(TILE_SHEETS.town.key, PICKAXE_FRAME);
    } else {
      this.pickaxe.setTexture(workshopArtTexture(this.scene, 'pickaxe', Math.min(3, safe)));
    }
  }

  /** Dopasowuje obraz do ekranu i krainy; maluje go od nowa tylko po zmianie. */
  layout(l: MineLayout, level: number, showStatus: boolean): void {
    this.biome = mineBiome(level);
    const top = l.topBar.height;
    const ground = l.hero.y + l.hero.height - 4;
    const lamps = [
      { x: l.hero.x + l.hero.width + 14, y: top + 62 },
      { x: l.width - 86, y: top + 74 },
    ];
    const key = [this.biome.id, l.width, l.height, top, ground, l.hero.x].join('-');
    if (key !== this.paintedKey) {
      this.paintedKey = key;
      // Stary obraz zwalniamy, żeby po obracaniu ekranu nie zostawały w pamięci.
      this.image.setTexture('__DEFAULT');
      if (this.scene.textures.exists(BACKDROP_TEXTURE)) this.scene.textures.remove(BACKDROP_TEXTURE);
      ensureArtTexture(this.scene, BACKDROP_TEXTURE, () =>
        paintMineBackdrop({
          width: Math.ceil(l.width / ART_SCALE) + 1,
          height: Math.ceil(l.height / ART_SCALE),
          top: top / ART_SCALE,
          ground: ground / ART_SCALE,
          lamps: lamps.map((lamp) => ({ x: lamp.x / ART_SCALE, y: lamp.y / ART_SCALE })),
          biome: this.biome,
        }),
      );
      this.image.setTexture(BACKDROP_TEXTURE);
      this.startDust(l.width, top, ground);
    }
    lamps.forEach((lamp, index) => {
      this.glows[index]!.setPosition(lamp.x, lamp.y).setFillStyle(this.biome.light, 0.13);
    });
    this.props[0]!.setPosition(l.elevator.x - 52, l.height - 14);
    this.props[1]!.setPosition(l.elevator.x + l.elevator.width + 52, l.height - 14);
    this.pickaxe.setPosition(l.hero.x + l.hero.width - 4, l.hero.y + l.hero.height - 14);

    this.statusPanel.clear();
    if (!showStatus) return;
    this.statusPanel.fillStyle(0x14121f, 0.82);
    this.statusPanel.fillRoundedRect(
      l.left.x - 4,
      l.levelLine.y - 2,
      l.left.width + 4,
      l.cracksLine.y + l.cracksLine.height - l.levelLine.y + 4,
      8,
    );
  }

  /** Drewniana tablica za polskim słowem, dopasowana do długości napisu. */
  drawPromptBoard(centerX: number, y: number, width: number, height: number): void {
    const g = this.promptBoard;
    const w = Math.round(width);
    const x = Math.round(centerX - w / 2);
    const h = Math.round(height);
    g.clear();
    g.fillStyle(0x1a1220, 1).fillRect(x - 4, y - 4, w + 8, h + 8);
    g.fillStyle(0x6b4029, 1).fillRect(x, y, w, h);
    g.fillStyle(0x9a5f3a, 1).fillRect(x, y, w, 4);
    g.fillStyle(0x4a2a1b, 1).fillRect(x, y + h - 4, w, 4);
    for (const nail of [x + 6, x + w - 11]) {
      g.fillStyle(0xd5dcea, 1).fillRect(nail, y + 9, 5, 5).fillRect(nail, y + h - 14, 5, 5);
    }
  }

  setPromptVisible(visible: boolean): void {
    this.promptBoard.setVisible(visible);
  }

  /** Zamach kilofem i odłamki rozbitej skały; `golden` sypie złotem. */
  smash(x: number, y: number, golden: boolean): void {
    this.swing();
    const colors = golden
      ? [0xffd166, 0xfff6d0, 0xffd166]
      : [this.biome.rock[0], this.biome.rock[1], this.biome.ore[0]];
    for (let index = 0; index < (golden ? 26 : 18); index += 1) {
      const size = Phaser.Math.Between(2, 5) * ART_SCALE;
      const chip = this.scene.add
        .rectangle(x, y, size, size, colors[index % colors.length] ?? 0xffffff)
        .setDepth(1100);
      const angle = Math.random() * Math.PI * 2;
      const reach = Phaser.Math.Between(50, 130);
      this.scene.tweens.add({
        targets: chip,
        x: x + Math.cos(angle) * reach,
        y: y + Math.sin(angle) * reach * 0.7 + 50,
        angle: Phaser.Math.Between(-240, 240),
        alpha: { from: 1, to: 0 },
        duration: Phaser.Math.Between(380, 640),
        ease: 'Quad.easeOut',
        onComplete: () => chip.destroy(),
      });
    }
  }

  /** Zamach kilofem bez odłamków (zła skała). */
  swing(): void {
    this.scene.tweens.killTweensOf(this.pickaxe);
    this.pickaxe.setAngle(-35);
    this.scene.tweens.add({
      targets: this.pickaxe,
      angle: 85,
      duration: 110,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.scene.tweens.add({ targets: this.pickaxe, angle: PICKAXE_REST, duration: 220 });
      },
    });
  }

  private startDust(width: number, top: number, ground: number): void {
    this.dust.forEach((mote, index) => {
      this.scene.tweens.killTweensOf(mote);
      const x = Phaser.Math.Between(40, Math.max(41, Math.floor(width) - 40));
      const y = Phaser.Math.Between(Math.floor((top + ground) / 2), Math.floor(ground));
      mote.setFillStyle(this.biome.light).setPosition(x, y).setAlpha(0);
      this.scene.tweens.add({
        targets: mote,
        x: x + Phaser.Math.Between(-30, 30),
        y: y - 150,
        alpha: { from: 0.75, to: 0 },
        duration: Phaser.Math.Between(3200, 5600),
        delay: index * 340,
        repeat: -1,
      });
    });
  }
}
