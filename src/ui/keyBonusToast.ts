import type Phaser from 'phaser';
import { text } from '../systems/texts';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodyStyle } from './textStyles';
import { showTopToast } from './topToast';

/**
 * Pasek u góry: podwójna nagroda w pierwszej grze po otwarciu kluczem (W-185).
 * Pojawia się dopiero, gdy `isCovered` da false, np. po tańcu Czekusia.
 */
export function showKeyBonus(
  scene: Phaser.Scene,
  currency: 'ore' | 'coins',
  amount: number,
  isCovered: () => boolean = () => false,
  offsetX = 0,
): void {
  if (amount <= 0) return;
  showTopToast(scene, {
    height: 48,
    isCovered,
    offsetX,
    build: (panel) => {
      const style = bodyStyle(26, TEXT_COLORS.title, { align: 'center' });
      const label = crispText(scene, 0, 0, text(`keys.bonus.${currency}`, { n: amount }), style)
        .setOrigin(0.5)
        .setPadding(2);
      panel(Math.ceil(label.width) + 40);
      return [label];
    },
  });
}
