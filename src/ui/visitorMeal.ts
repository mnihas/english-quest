import type Phaser from 'phaser';
import type { SaveData } from '../systems/save';
import { getUiLang } from '../systems/settings';
import { text } from '../systems/texts';
import { visitorHat } from '../systems/visitor';
import { MEALS, feedVisitor, paintFood, type Meal } from '../systems/visitorMeals';
import type { MealPlace } from '../systems/visitorMealSave';
import { localDateKey } from '../systems/wordStages';
import { ensureArtTexture } from './artTextures';
import { playSfx } from './sfxPlayer';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodyStyle } from './textStyles';
import { showTopToast } from './topToast';
import { visitorTexture } from './visitorArtTextures';

const PENDING = 'visitorMeal';
const HEIGHT = 72;
const PAD = 16;
const BITE = 14;

export function foodTexture(scene: Phaser.Scene, place: MealPlace): string {
  return ensureArtTexture(scene, `visitor-food-${place}`, () => paintFood(MEALS.foods[place]));
}

/** Brzuch jako rząd kwadracików od punktu (x, y) w prawo. */
export function drawBelly(g: Phaser.GameObjects.Graphics, x: number, y: number, bites: number): void {
  for (let index = 0; index < MEALS.full; index += 1) {
    g.fillStyle(0x3f2631, 1).fillRect(x + index * (BITE + 4), y, BITE, BITE);
    g.fillStyle(index < bites ? 0x4fb559 : 0xfff6e4, 1);
    g.fillRect(x + index * (BITE + 4) + 2, y + 2, BITE - 4, BITE - 4);
  }
}
export const BELLY_WIDTH = MEALS.full * (BITE + 4) - 4;

/** Karmi Czekusia po udanej grze i pokazuje to na pasku u góry (W-201). */
export function serveMeal(
  scene: Phaser.Scene,
  place: MealPlace,
  save: SaveData,
  setSave: (save: SaveData) => void,
  show: { readonly isCovered?: () => boolean; readonly offsetX?: number } = {},
): void {
  const meal = feedVisitor(save, place, localDateKey(new Date()));
  if (meal === null) return;
  setSave(meal.save);
  showMeal(scene, meal, show);
}

/** Szkoła ma na górze okienko lekcji, więc posiłek pokazuje dopiero po jego zamknięciu. */
export function serveMealLater(scene: Phaser.Scene, save: SaveData): SaveData {
  const meal = feedVisitor(save, 'school', localDateKey(new Date()));
  if (meal === null) return save;
  scene.registry.set(PENDING, meal);
  return meal.save;
}

export function showPendingMeal(scene: Phaser.Scene, isCovered?: () => boolean): void {
  const meal = scene.registry.get(PENDING) as Meal | undefined;
  if (meal === undefined) return;
  scene.registry.remove(PENDING);
  showMeal(scene, meal, { isCovered });
}

function showMeal(
  scene: Phaser.Scene,
  { save, place, wished, bites, full, coins }: Meal,
  { isCovered = () => false, offsetX = 0 }: { isCovered?: () => boolean; offsetX?: number },
): void {
  const food = MEALS.foods[place].name[getUiLang()];
  showTopToast(scene, {
    height: HEIGHT,
    isCovered,
    offsetX,
    onShow: () => playSfx(scene, full ? 'win' : 'comic'),
    build: (panel) => {
      const first = crispText(scene, 0, 0, text(wished ? 'meal.wished' : 'meal.ate', { food }), bodyStyle(26, TEXT_COLORS.title));
      const second = crispText(
        scene,
        0,
        0,
        full ? text('meal.full', { n: coins }) : text('meal.belly'),
        bodyStyle(22, TEXT_COLORS.body),
      );
      const secondWidth = second.width + (full ? 0 : 10 + BELLY_WIDTH);
      const width = Math.ceil(PAD * 2 + 52 + 10 + Math.max(first.width, secondWidth) + 10 + 48);
      panel(width);
      const left = -width / 2 + PAD;
      const hat = visitorHat(save.visitor);
      const face = scene.add
        .image(left + 26, 2, visitorTexture(scene, hat, full ? 'closed' : 'open'))
        .setScale(2);
      const textX = Math.round(left + 62);
      first.setOrigin(0, 0.5).setPosition(textX, -14);
      second.setOrigin(0, 0.5).setPosition(textX, 15);
      const belly = scene.add.graphics();
      if (!full) drawBelly(belly, textX + Math.ceil(second.width) + 10, 9, bites);
      const snack = scene.add.image(width / 2 - PAD - 24, 0, foodTexture(scene, place)).setScale(3);
      // Jedzenie leci do pyszczka.
      scene.tweens.add({
        targets: snack,
        x: left + 26,
        y: 4,
        scale: 1,
        alpha: 0,
        delay: 900,
        duration: 700,
        ease: 'Quad.easeIn',
      });
      return [face, first, second, belly, snack];
    },
  });
}
