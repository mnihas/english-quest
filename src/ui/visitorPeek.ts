import Phaser from 'phaser';
import { voiceManifestUrl } from '../systems/assets';
import { createRng, type Rng } from '../systems/rng';
import type { SaveData } from '../systems/save';
import { isPeekTime, type PeekPlace } from '../systems/visitor';
import { getVoiceManifest } from '../systems/voices';
import { readSafeAreaInsets } from './safeArea';
import { VISITOR_SIZE, Visitor } from './visitor';

/** Nad ekranem gry, pod okienkami. */
const DEPTH = 900;
const SLIDE_MS = 350;
/** Tuż pod paskiem u góry ekranu. */
const TOP = 74;
const EDGE_GAP = 6;

export interface VisitorPeekOptions {
  readonly place: PeekPlace;
  readonly getSave: () => SaveData;
  readonly setSave: (save: SaveData) => void;
}

/**
 * Czekuś w minigrze (W-169): najwyżej raz na wizytę wysuwa się z prawego górnego
 * rogu, mówi coś śmiesznego i znika. Scena woła `maybeShow()` tylko wtedy, gdy nic nie
 * mierzy czasu i nikt nie mówi, a `leave()`, gdy gracz idzie dalej.
 */
export class VisitorPeek {
  private readonly rng: Rng = createRng(Date.now() >>> 0);
  private visitor: Visitor | null = null;
  private shown = false;
  private present = false;
  private x = 0;
  private slide: Phaser.Tweens.Tween | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: VisitorPeekOptions,
  ) {
    // Lista nagrań pobiera się od razu, żeby Czekuś nie czekał z pierwszym zdaniem.
    void getVoiceManifest(voiceManifestUrl());
    const leaveNow = (): void => this.leave(true);
    scene.scale.on(Phaser.Scale.Events.RESIZE, leaveNow);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.scale.off(Phaser.Scale.Events.RESIZE, leaveNow),
    );
  }

  maybeShow(): void {
    if (this.shown || !isPeekTime(this.rng, this.options.place)) return;
    this.shown = true;
    this.present = true;
    this.visitor = new Visitor(
      this.scene,
      {
        ...this.options,
        depth: DEPTH,
        // Pod postacią, bo obok jest pytanie.
        bubbleSide: 'bottom',
        canTalk: () => this.present,
        onQuiet: () => this.leave(),
      },
      this.rng,
    );
    this.move(this.hiddenX(), this.hiddenX() - VISITOR_SIZE - EDGE_GAP, () => this.visitor?.chat());
  }

  /** Chowa się; `now` od razu, bo zmienił się rozmiar ekranu. */
  leave(now = false): void {
    if (!this.present) return;
    this.present = false;
    this.visitor?.hideBubble();
    if (now) {
      this.slide?.stop();
      this.visitor?.setVisible(false);
      return;
    }
    this.move(this.x, this.hiddenX(), () => this.visitor?.setVisible(false));
  }

  private hiddenX(): number {
    return this.scene.scale.width - readSafeAreaInsets().right + VISITOR_SIZE / 2;
  }

  private move(from: number, to: number, onDone: () => void): void {
    const y = readSafeAreaInsets().top + TOP + VISITOR_SIZE;
    const place = (x: number): void => {
      this.x = x;
      this.visitor?.setPosition(x, y);
    };
    place(from);
    this.slide?.stop();
    this.slide = this.scene.tweens.addCounter({
      from,
      to,
      duration: SLIDE_MS,
      ease: 'Quad.easeOut',
      onUpdate: (tween) => place(tween.getValue() ?? to),
      onComplete: () => {
        place(to);
        onDone();
      },
    });
  }
}
