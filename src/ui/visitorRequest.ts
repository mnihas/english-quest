import Phaser from 'phaser';
import { localizedText } from '../systems/i18n';
import { getEnemyLineLang, getUiLang } from '../systems/settings';
import { text } from '../systems/texts';
import { MEALS, type Wish } from '../systems/visitorMeals';
import { BELLY_WIDTH, drawBelly, foodTexture } from './visitorMeal';
import { speechBubble, speechRow } from './visitorBubble';
import { crispText } from './textResolution';
import { bodyStyle } from './textStyles';

/**
 * Dymek z prośbą Czekusia (W-200): co by zjadł, jakiej lekcji to wymaga i ile ma w brzuchu.
 * Dotknięcie prowadzi do tej gry albo lekcji. Bez prośby Czekuś jest najedzony i śpi.
 */
export function requestBubble(
  scene: Phaser.Scene,
  wish: Wish | null,
  bites: number,
  onTap: () => void,
): Phaser.GameObjects.Container {
  if (wish === null) return speechBubble(scene, [speechRow(scene, text('meal.asleep'))]);
  const rows = [speechRow(scene, MEALS.foods[wish.place].ask[getEnemyLineLang()])];
  if (wish.lock !== null) {
    const title = localizedText(wish.lock.lesson.title, getUiLang()) ?? '';
    rows.push(crispText(scene, 0, 0, text('meal.lessonFirst', { title }), bodyStyle(22, '#a52a35')));
  }
  const label = crispText(scene, 0, 0, text('meal.belly'), bodyStyle(22, '#5a4a8a'));
  rows.push(label);
  const bubble = speechBubble(scene, rows);
  const belly = scene.add.graphics();
  // Napis i pasek razem na środku ostatniego wiersza.
  const start = Math.round(-(label.width + 8 + BELLY_WIDTH) / 2);
  label.setX(start + label.width / 2);
  drawBelly(belly, start + Math.ceil(label.width) + 8, Math.round(label.y + label.height / 2 - 6), bites);
  const badge = scene.add.graphics();
  // Obrazek stoi obok dymka, żeby nie zasłonić zdania.
  const left = -bubble.width / 2 - 18;
  const top = -bubble.height - 6;
  badge.fillStyle(0x3f2631, 1).fillCircle(left, top + 8, 30);
  badge.fillStyle(0xffd166, 1).fillCircle(left, top + 8, 26);
  const food = scene.add.image(left, top + 8, foodTexture(scene, wish.place)).setScale(2.5);
  const zone = scene.add
    .zone(left - 30, top - 22, bubble.width + 48, bubble.height + 28)
    .setOrigin(0, 0)
    .setInteractive();
  zone.on(Phaser.Input.Events.POINTER_UP, onTap);
  bubble.add([belly, badge, food, zone]);
  return bubble;
}
