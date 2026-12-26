import Phaser from 'phaser';
import type { AchievementAward } from '../systems/achievements';
import { createRng } from '../systems/rng';
import type { SaveData } from '../systems/save';
import { SFX_KEYS, SFX_VOLUME, isMuted } from '../systems/sfx';
import { text } from '../systems/texts';
import { OVERLAY_INPUT_DELAY_MS, inputReadyAt, isInputReady } from '../systems/timing';
import { VISITOR_DATA, visitorHat } from '../systems/visitor';
import type { VisitorHat } from '../systems/visitorArt';
import {
  DANCE_STEPS,
  DANCE_STEP_MS,
  danceStep,
  isDanceTime,
  pickDance,
  type DanceId,
} from '../systems/visitorDance';
import { withDance } from '../systems/visitorTrophies';
import { Sketch } from './sketch';
import { dancerTexture } from './visitorArtTextures';

/** Nad podsumowaniem gry i komunikatem o osiągnięciu. */
const DEPTH = 1700;
/** Najpierw wybrzmiewa fanfara wygranej. */
const INTRO_MS = 700;
const DANCER_SCALE = 7;
const FLOOR_COLUMNS = 8;
const FLOOR_ROWS = 2;
const TILE_WIDTH = 64;
const TILE_HEIGHT = 26;
const FLOOR_COLORS = [0x5a3f8f, 0x2f6f8f, 0x8f3f6a, 0x3f7f52] as const;
const NOTE_COLORS = [0xffd166, 0x8ef0b0, 0xff9ec4, 0x9ad4ff] as const;
/** Podłoga zmienia kolory spokojnie, raz na sekundę, żeby ekran nie migał. */
const STEPS_PER_FLOOR = 4;

export interface VisitorDanceOptions {
  readonly getSave: () => SaveData;
  readonly setSave: (save: SaveData) => void;
  /** Np. chowa Czekusia siedzącego na ekranie, żeby nie było dwóch. */
  readonly onStart?: () => void;
  readonly onEnd?: () => void;
}

/**
 * Taniec Czekusia (W-175): po udanej grze czasem zajmuje cały ekran na 4 sekundy.
 * Dotknięcie kończy go od razu. Scena woła `maybeShow()` na podsumowaniu.
 */
export class VisitorDance {
  private readonly rng = createRng(Date.now() >>> 0);
  private root: Phaser.GameObjects.Container | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: VisitorDanceOptions,
  ) {
    const close = (): void => this.close();
    scene.scale.on(Phaser.Scale.Events.RESIZE, close);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, close);
      this.stop();
    });
  }

  isOpen(): boolean {
    return this.root !== null;
  }

  /**
   * Losuje, czy Czekuś teraz zatańczy; `true`, gdy zaczął. Po nowym osiągnięciu
   * nie tańczy, żeby nie zasłonić komunikatu.
   */
  maybeShow(award?: AchievementAward): boolean {
    if (award !== undefined && award.earned.length > 0) return false;
    if (this.isOpen() || !isDanceTime(this.rng, VISITOR_DATA.danceOneIn)) return false;
    const save = this.options.getSave();
    const { visitor } = save;
    const dance = pickDance(visitor.dances, this.rng);
    const isNew = !visitor.dances.includes(dance);
    this.options.onStart?.();
    if (isNew) this.options.setSave({ ...save, visitor: withDance(visitor, dance) });
    this.show(dance, isNew, INTRO_MS);
    return true;
  }

  /** Pokazuje wybrany taniec, np. jeszcze raz na ekranie zdobyczy. */
  show(dance: DanceId, isNew = false, delayMs = 0): void {
    this.stop();
    const { scene } = this;
    const { width, height } = scene.scale;
    const root = scene.add.container(0, 0).setDepth(DEPTH);
    this.root = root;
    const sketch = new Sketch(scene, root);
    sketch.box(0, 0, width, height, { fill: 0x0d0b16, alpha: 0.94 });
    const readyAt = inputReadyAt(scene.time.now, OVERLAY_INPUT_DELAY_MS);
    sketch.tap(0, 0, width, height, () => {
      // Rysunek znika dopiero po obsłudze dotknięcia, żeby nie trafiło w to, co pod nim.
      if (isInputReady(scene.time.now, readyAt)) scene.time.delayedCall(0, () => this.close());
    });

    const centerX = Math.round(width / 2);
    const floorY = Math.round(height * 0.72);
    const floor = scene.add.graphics();
    sketch.add(floor);
    const hat = visitorHat(this.options.getSave().visitor);
    const dancer = sketch.add(scene.add.image(centerX, floorY, dancerTexture(scene, hat, 'down')));
    dancer.setOrigin(0.5, 1).setScale(DANCER_SCALE);
    const notes = scene.add.graphics();
    sketch.add(notes);

    const title = isNew ? text('dance.new') : text('dance.title');
    const line = { size: 28, align: 'center' as const };
    sketch.text(0, 34, width, 40, title, { ...line, size: 24, color: '#ffd166', title: true });
    sketch.text(0, 78, width, 34, text(`trophies.dance.${dance}.name`), line);
    sketch.text(0, height - 48, width, 30, text('dance.skip'), {
      ...line,
      size: 22,
      color: '#b4abd8',
    });

    const place = (index: number): void => {
      this.moveDancer(dancer, hat, dance, index, centerX, floorY);
      if (index % STEPS_PER_FLOOR === 0) this.drawFloor(floor, index / STEPS_PER_FLOOR, centerX, floorY);
      this.drawNotes(notes, index, centerX, floorY);
    };
    place(0);
    this.timer = scene.time.delayedCall(delayMs, () => {
      this.playMusic();
      let index = 0;
      // Jeden zegar z powtórzeniami nie gubi rytmu muzyki na wolniejszym telefonie.
      this.timer = scene.time.addEvent({
        delay: DANCE_STEP_MS,
        repeat: DANCE_STEPS - 1,
        callback: () => {
          index += 1;
          if (index < DANCE_STEPS) place(index);
          else this.close();
        },
      });
    });
  }

  close(): void {
    if (!this.isOpen()) return;
    this.stop();
    this.options.onEnd?.();
  }

  private stop(): void {
    this.timer?.remove();
    this.timer = null;
    if (this.root === null) return;
    this.root.destroy();
    this.root = null;
    this.scene.sound.stopByKey(SFX_KEYS.dance);
  }

  private playMusic(): void {
    const { scene } = this;
    if (isMuted() || !scene.cache.audio.exists(SFX_KEYS.dance)) return;
    scene.sound.play(SFX_KEYS.dance, { volume: SFX_VOLUME, loop: true });
  }

  private moveDancer(
    dancer: Phaser.GameObjects.Image,
    hat: VisitorHat,
    dance: DanceId,
    index: number,
    centerX: number,
    floorY: number,
  ): void {
    const step = danceStep(dance, index);
    dancer
      .setTexture(dancerTexture(this.scene, hat, step.pose))
      .setFlipX(step.flip)
      .setAngle(step.angle)
      .setPosition(centerX + step.shift * DANCER_SCALE, floorY - step.lift * DANCER_SCALE);
  }

  private drawFloor(
    floor: Phaser.GameObjects.Graphics,
    turn: number,
    centerX: number,
    floorY: number,
  ): void {
    floor.clear();
    const left = centerX - (FLOOR_COLUMNS * TILE_WIDTH) / 2;
    const top = floorY - TILE_HEIGHT / 2;
    for (let row = 0; row < FLOOR_ROWS; row += 1) {
      for (let column = 0; column < FLOOR_COLUMNS; column += 1) {
        floor.fillStyle(FLOOR_COLORS[(column + row + turn) % FLOOR_COLORS.length]!, 1);
        floor.fillRect(
          left + column * TILE_WIDTH + 2,
          top + row * TILE_HEIGHT + 2,
          TILE_WIDTH - 4,
          TILE_HEIGHT - 4,
        );
      }
    }
  }

  /** Pikselowe nutki lecą w górę po obu stronach. */
  private drawNotes(
    notes: Phaser.GameObjects.Graphics,
    index: number,
    centerX: number,
    floorY: number,
  ): void {
    notes.clear();
    NOTE_COLORS.forEach((color, note) => {
      const side = note % 2 === 0 ? -1 : 1;
      const rise = ((index + note * 3) % 12) * 16;
      const x = centerX + side * (190 + (note >> 1) * 50 + (index % 2) * 8);
      const y = floorY - 40 - rise;
      notes.fillStyle(color, 1);
      notes.fillRect(x, y, 6, 30);
      notes.fillRect(x + 6, y, 12, 6);
      notes.fillRect(x - 12, y + 24, 18, 12);
    });
  }
}
