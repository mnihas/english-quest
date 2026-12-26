import type Phaser from 'phaser';
import { text } from '../systems/texts';
import { readSafeAreaInsets } from './safeArea';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodyStyle } from './textStyles';

const SHOW_MS = 4500;
const FADE_MS = 400;
const HEIGHT = 48;
/** Nad okienkami podsumowań. */
const DEPTH = 2200;

const WAIT_STEP_MS = 200;

/**
 * Pasek u góry: podwójna nagroda w pierwszej grze po otwarciu kluczem (W-185).
 * Pojawia się dopiero, gdy `isCovered` da false, np. po tańcu Czekusia.
 */
export function showKeyBonus(
  scene: Phaser.Scene,
  currency: 'ore' | 'coins',
  amount: number,
  isCovered: () => boolean = () => false,
  /** Przesunięcie w bok, gdy na środku stoi tytuł ekranu. */
  offsetX = 0,
): void {
  if (amount <= 0) return;
  if (isCovered()) {
    scene.time.delayedCall(WAIT_STEP_MS, () => showKeyBonus(scene, currency, amount, isCovered, offsetX));
    return;
  }
  const label = crispText(
    scene,
    0,
    0,
    text(`keys.bonus.${currency}`, { n: amount }),
    bodyStyle(26, TEXT_COLORS.title, { align: 'center' }),
  )
    .setOrigin(0.5)
    .setPadding(2);
  const width = Math.ceil(label.width) + 40;
  const panel = scene.add.graphics();
  panel.fillStyle(0x1b1730, 1).fillRoundedRect(-width / 2, -HEIGHT / 2, width, HEIGHT, 10);
  panel.lineStyle(3, 0xffd166, 1).strokeRoundedRect(-width / 2, -HEIGHT / 2, width, HEIGHT, 10);
  const toast = scene.add
    .container(scene.scale.width / 2 + offsetX, readSafeAreaInsets().top + 8 + HEIGHT / 2, [panel, label])
    .setDepth(DEPTH);
  scene.tweens.add({
    targets: toast,
    alpha: 0,
    delay: SHOW_MS,
    duration: FADE_MS,
    onComplete: () => toast.destroy(true),
  });
}
