import Phaser from 'phaser';
import { readSafeAreaInsets } from './safeArea';

const SHOW_MS = 4500;
const FADE_MS = 400;
const WAIT_STEP_MS = 200;
/** Nad okienkami podsumowań. */
const DEPTH = 2200;

export interface TopToast {
  readonly height: number;
  /** Rysuje pasek wokół punktu (0, 0) i podaje jego szerokość. */
  readonly build: (width: (content: number) => void) => Phaser.GameObjects.GameObject[];
  /** Pasek czeka, aż da false, np. do końca tańca Czekusia. */
  readonly isCovered: () => boolean;
  /** Przesunięcie w bok, gdy na środku stoi tytuł ekranu. */
  readonly offsetX: number;
  readonly onShow?: () => void;
}

const showing = new WeakMap<Phaser.Scene, Phaser.GameObjects.Container>();

/** Pasek u góry ekranu; następny czeka, aż poprzedni zniknie. */
export function showTopToast(scene: Phaser.Scene, toast: TopToast): void {
  if (toast.isCovered() || showing.get(scene)?.active === true) {
    scene.time.delayedCall(WAIT_STEP_MS, () => showTopToast(scene, toast));
    return;
  }
  const { height, build, offsetX, onShow } = toast;
  const panel = scene.add.graphics();
  const items = build((width) => {
    panel.fillStyle(0x1b1730, 1).fillRoundedRect(-width / 2, -height / 2, width, height, 10);
    panel.lineStyle(3, 0xffd166, 1).strokeRoundedRect(-width / 2, -height / 2, width, height, 10);
  });
  const root = scene.add
    .container(scene.scale.width / 2 + offsetX, readSafeAreaInsets().top + 8 + height / 2, [panel, ...items])
    .setDepth(DEPTH);
  showing.set(scene, root);
  onShow?.();
  scene.tweens.add({
    targets: root,
    alpha: 0,
    delay: SHOW_MS,
    duration: FADE_MS,
    onComplete: () => root.destroy(true),
  });
}
