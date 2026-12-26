import type Phaser from 'phaser';
import type { Rect } from '../systems/layout';
import { PixelButton } from './pixelButton';
import { crispText } from './textResolution';

/** Napisy i przyciski okienek leżą nad panelem `ModalPanel` (1501). */
const TEXT_DEPTH = 1502;
const BUTTON_DEPTH = 1503;

/** Napis w okienku, wyśrodkowany w poziomie; na początku ukryty. */
export function panelText(
  scene: Phaser.Scene,
  style: Phaser.Types.GameObjects.Text.TextStyle,
  value = '',
  padding = 2,
): Phaser.GameObjects.Text {
  return crispText(scene, 0, 0, value, style)
    .setOrigin(0.5, 0)
    .setPadding(padding)
    .setDepth(TEXT_DEPTH)
    .setVisible(false);
}

/** Przycisk w okienku; na początku ukryty. */
export function panelButton(scene: Phaser.Scene, label: string, onClick: () => void): PixelButton {
  const button = new PixelButton(scene, { label, onClick });
  button.root.setDepth(BUTTON_DEPTH);
  button.setVisible(false);
  return button;
}

/** Ustawia napis na górze pola, na środku, i zawija go do szerokości pola. */
export function placeText(
  label: Phaser.GameObjects.Text,
  place: Rect,
  fontSize: number,
  wrapWidth = place.width,
): void {
  label
    .setFontSize(fontSize)
    .setWordWrapWidth(wrapWidth)
    .setPosition(place.x + place.width / 2, place.y);
}

/** Przycisk wypełnia pole. */
export function placeButton(button: PixelButton, place: Rect): void {
  button.setRect(place.x + place.width / 2, place.y + place.height / 2, place.width, place.height);
}
