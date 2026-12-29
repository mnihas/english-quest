import Phaser from 'phaser';
import { TILE_SHEETS } from '../systems/assets';
import { gapFor } from '../systems/gap';
import type { GoodColor } from '../systems/bazaarData';
import { localizedText, type LocalizedText } from '../systems/i18n';
import type { SafeAreaInsets } from '../systems/layout';
import {
  MAX_STARS,
  findLesson,
  lessonSentence,
  type Lesson,
  type LessonActor,
  type LessonSprite,
  type LessonStep,
  type LessonTask,
  type Stars,
} from '../systems/school';
import { layoutLesson, layoutLessonAnswers, type LessonLayout } from '../systems/schoolLayout';
import { getUiLang } from '../systems/settings';
import { isMuted } from '../systems/sfx';
import {
  WORD_RATE_NORMAL,
  cancelSpeech,
  isSpeechSupported,
  speakEnglish,
} from '../systems/speech';
import { text } from '../systems/texts';
import { SECRET_POTATO, findPotato, type EarnedCard } from '../systems/potatoes';
import type { SaveData } from '../systems/save';
import { singleMushroomTexture } from './lessonTextures';
import { goodTexture } from './bazaarTextures';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';
import { PotatoStage, STARS_SPOT } from './potatoStage';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodyStyle, fitLineSize } from './textStyles';

const BACKDROP_DEPTH = 1600;
const CONTENT_DEPTH = 1602;
const BUTTON_DEPTH = 1603;

/** Towary narysowane dla bazaru: id z `bazaar.json` i kolor. */
const GOOD_SPRITES = {
  book: ['book', 'blue'],
  umbrella: ['umbrella', 'red'],
  iceCream: ['ice-cream', null],
  lemon: ['lemon', null],
  bag: ['bag', 'purple'],
  bagGreen: ['bag', 'green'],
  cap: ['cap', 'blue'],
  dog: ['dog', 'yellow'],
  cat: ['cat', 'pink'],
  ball: ['ball', 'red'],
  bread: ['bread', null],
  cheese: ['cheese', null],
  grapes: ['grapes', null],
  pizza: ['pizza', null],
  watch: ['watch', 'blue'],
} as const satisfies Partial<Record<LessonSprite, readonly [id: string, color: GoodColor | null]>>;

/** Klatki arkuszy Kenney dla postaci i rzeczy w lekcjach; grzyb ma własny obrazek (W-165). */
type GoodSprite = keyof typeof GOOD_SPRITES;
const SPRITES: Record<
  Exclude<LessonSprite, GoodSprite | 'mushroom'>,
  readonly [sheet: 'town' | 'dungeon', frame: number]
> = {
  hero: ['dungeon', 85],
  man: ['dungeon', 86],
  smith: ['dungeon', 88],
  chest: ['dungeon', 89],
  chestOpen: ['dungeon', 91],
  bat: ['dungeon', 120],
  ghost: ['dungeon', 121],
  spider: ['dungeon', 122],
  crab: ['dungeon', 110],
  girl: ['dungeon', 99],
  knight: ['dungeon', 96],
  sword: ['dungeon', 104],
  key: ['town', 117],
  bomb: ['town', 105],
  hammer: ['dungeon', 117],
};
const TREE_FRAME = 28;

function isGoodSprite(sprite: LessonSprite): sprite is GoodSprite {
  return sprite in GOOD_SPRITES;
}

function spriteTexture(scene: Phaser.Scene, sprite: LessonSprite): readonly [key: string, frame?: number] {
  if (sprite === 'mushroom') return [singleMushroomTexture(scene)];
  if (isGoodSprite(sprite)) {
    const [id, color] = GOOD_SPRITES[sprite];
    return [goodTexture(scene, id, color)];
  }
  const [sheet, frame] = SPRITES[sprite];
  return [TILE_SHEETS[sheet].key, frame];
}

const SENTENCE_SIZE = 40;
const NOTE_SIZE = 26;
/** Marginesy obu części zdania, żeby kolory stykały się bez przerwy. */
const TEXT_PAD = 2;
const BUBBLE_SIZE = 26;
const BUBBLE_INK = '#3f2631';
const MAX_ANSWERS = 4;
const MOVE_MS = 800;
const FADE_MS = 300;
/** Po dobrej odpowiedzi „Dalej” pojawia się z opóźnieniem, żeby drugie stuknięcie jej nie ominęło. */
const NEXT_DELAY_MS = 900;

type Stage =
  | { readonly kind: 'step'; readonly index: number }
  | { readonly kind: 'task'; readonly index: number }
  | { readonly kind: 'card'; readonly index: number }
  | { readonly kind: 'hello' }
  | { readonly kind: 'joke' }
  | { readonly kind: 'end' };

interface Actor {
  readonly root: Phaser.GameObjects.Container;
  readonly image: Phaser.GameObjects.Image;
  bubble: Phaser.GameObjects.Container | null;
}

export interface LessonResult {
  readonly stars: Stars;
  /** Lekcja z pomyłkami: klucz do gry dalej czeka (W-206). */
  readonly keyWaits: boolean;
  /** Nazwy gier otwartych kluczem. */
  readonly opened: readonly string[];
  /** Nowe i złote kartki z ziemniakami (W-203). */
  readonly cards: readonly EarnedCard[];
}

export interface GrammarLessonHandlers {
  readonly getSave: () => SaveData;
  /** Początek lekcji, także po „Jeszcze raz”. */
  readonly onStart: () => void;
  /** Lekcja ukończona do końca; zwraca wynik po zapisaniu. */
  readonly onFinish: (lessonId: string, clean: boolean) => LessonResult;
  readonly onClose: () => void;
}

/**
 * Animowana lekcja gramatyki (W-122, W-156): powitanie magicznego ziemniaka (W-202),
 * scenki z głosem, zadania, gwiazdki i kartka z ziemniakiem. Następny ekran dopiero po „Dalej”. „Pomiń” zamyka ją w każdej chwili. Treść jest
 * w `lessons.json`, więc nowa lekcja nie wymaga zmian tutaj.
 */
export class GrammarLesson {
  private readonly modal: ModalPanel;
  /** Zdanie: początek, wyróżnione słowo i koniec. */
  private readonly parts: Phaser.GameObjects.Text[];
  private readonly note: Phaser.GameObjects.Text;
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly trees: Phaser.GameObjects.Image[];
  private readonly stage: Phaser.GameObjects.Container;
  private readonly potato: PotatoStage;
  private readonly starRow: Phaser.GameObjects.Container;
  private readonly skipButton: PixelButton;
  private readonly nextButton: PixelButton;
  private readonly againButton: PixelButton;
  private readonly doneButton: PixelButton;
  private readonly answerButtons: PixelButton[];
  private readonly actors = new Map<string, Actor>();
  private lesson: Lesson | null = null;
  private at: Stage = { kind: 'step', index: 0 };
  private clean = true;
  /** Lekcja dała klucz: zostaje samo „Gotowe”, żeby gracz od razu wrócił do otwartej gry. */
  private gaveKey = false;
  private cards: readonly EarnedCard[] = [];
  /** Widać „Jeszcze raz”: lekcja nie dała klucza ani kartki. */
  private canRepeat = false;
  /** Rośnie przy każdej zmianie sceny; spóźniony „Dalej” nie trafi do nowej. */
  private token = 0;
  private lastLayout: LessonLayout | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly handlers: GrammarLessonHandlers,
  ) {
    this.modal = new ModalPanel(scene, { backdropDepth: BACKDROP_DEPTH });
    this.parts = [TEXT_COLORS.question, TEXT_COLORS.title, TEXT_COLORS.question].map((color) =>
      crispText(scene, 0, 0, '', bodyStyle(SENTENCE_SIZE, color))
        .setOrigin(0, 0.5)
        .setPadding(TEXT_PAD)
        .setDepth(CONTENT_DEPTH),
    );
    this.note = crispText(scene, 0, 0, '', bodyStyle(NOTE_SIZE, TEXT_COLORS.version, { align: 'center' }))
      .setOrigin(0.5, 0.5)
      .setPadding(TEXT_PAD)
      .setDepth(CONTENT_DEPTH);
    this.ground = scene.add.graphics().setDepth(CONTENT_DEPTH);
    this.trees = [0, 1].map(() =>
      scene.add.image(0, 0, TILE_SHEETS.town.key, TREE_FRAME).setScale(4).setDepth(CONTENT_DEPTH),
    );
    this.stage = scene.add.container(0, 0).setDepth(CONTENT_DEPTH);
    this.potato = new PotatoStage(scene, handlers.getSave);
    this.potato.root.setDepth(CONTENT_DEPTH);
    this.starRow = scene.add.container(0, 0).setDepth(CONTENT_DEPTH);

    const button = (label: string, onClick: () => void): PixelButton => {
      const created = new PixelButton(scene, { label, onClick });
      created.root.setDepth(BUTTON_DEPTH);
      return created;
    };
    this.skipButton = button(text('mine.lesson.skip'), () => this.handlers.onClose());
    this.nextButton = button(text('mine.tutorial.next'), () => this.advance());
    this.againButton = button(text('mine.lesson.again'), () => this.start());
    this.doneButton = button(text('mine.lesson.done'), () => this.handlers.onClose());
    this.doneButton.setTone('accent');
    this.answerButtons = Array.from({ length: MAX_ANSWERS }, (_, index) =>
      button('', () => this.answer(index)),
    );
    this.setContentVisible(false);
  }

  isOpen(): boolean {
    return this.lesson !== null;
  }

  open(lessonId: string): void {
    if (this.lesson !== null) return;
    this.lesson = findLesson(lessonId);
    this.modal.show();
    this.setContentVisible(true);
    this.potato.preload(lessonId);
    this.start(true);
  }

  close(): void {
    if (this.lesson === null) return;
    this.lesson = null;
    this.token += 1;
    this.lastLayout = null;
    this.setActors({});
    this.potato.clear();
    this.starRow.removeAll(true);
    stopSpeech();
    this.modal.hide();
    this.setContentVisible(false);
  }

  layout(width: number, height: number, insets: SafeAreaInsets): void {
    if (this.lesson === null) return;
    const l = layoutLesson(width, height, insets);
    this.lastLayout = l;
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);

    const s = l.scene;
    const skyHeight = Math.round(s.height * 0.3);
    this.ground.clear();
    this.ground.fillStyle(0x8fd0ea, 1).fillRect(s.x, s.y, s.width, s.height);
    this.ground.fillStyle(0x84c669, 1).fillRect(s.x, s.y + skyHeight, s.width, s.height - skyHeight);
    this.ground.lineStyle(3, 0x8b7fd0, 1).strokeRect(s.x, s.y, s.width, s.height);
    this.trees.forEach((tree, index) => {
      tree.setPosition(s.x + s.width * (index === 0 ? 0.3 : 0.68), s.y + skyHeight + 12);
    });
    this.stage.setPosition(s.x, s.y + s.height);
    this.potato.root.setPosition(s.x, s.y);
    this.starRow.setPosition(s.x + STARS_SPOT.x, s.y + STARS_SPOT.y);
    this.placeTexts();

    place(this.skipButton, l.skip);
    place(this.nextButton, l.next);
    place(this.againButton, l.again);
    this.placeDone();
    this.placeAnswers();
  }

  private placeDone(): void {
    if (this.lastLayout === null) return;
    const { done, panel } = this.lastLayout;
    const x = panel.x + Math.round((panel.width - done.width) / 2);
    place(this.doneButton, this.canRepeat ? done : { ...done, x });
  }

  /** Po „Jeszcze raz” ziemniak nie wita się drugi raz. */
  private start(hello = false): void {
    this.handlers.onStart();
    this.clean = true;
    this.show(hello ? { kind: 'hello' } : { kind: 'step', index: 0 });
  }

  private advance(): void {
    if (this.lesson === null) return;
    const { at } = this;
    const { steps, tasks } = this.lesson;
    switch (at.kind) {
      case 'hello':
        this.show(this.potato.wantsJoke() ? { kind: 'joke' } : { kind: 'step', index: 0 });
        return;
      case 'joke':
        this.show({ kind: 'step', index: 0 });
        return;
      case 'step': {
        const index = at.index + 1;
        this.show(index < steps.length ? { kind: 'step', index } : { kind: 'task', index: 0 });
        return;
      }
      case 'task': {
        const index = at.index + 1;
        this.show(index < tasks.length ? { kind: 'task', index } : { kind: 'end' });
        return;
      }
      case 'end':
      case 'card': {
        const index = at.kind === 'end' ? 0 : at.index + 1;
        if (index < this.cards.length) this.show({ kind: 'card', index });
      }
    }
  }

  private show(at: Stage): void {
    const { lesson } = this;
    if (lesson === null) return;
    this.at = at;
    this.token += 1;
    stopSpeech();
    this.starRow.removeAll(true);
    this.potato.clear();
    const over = at.kind === 'end' || at.kind === 'card';
    this.skipButton.setVisible(!over);
    this.nextButton.setVisible(!over && at.kind !== 'task');
    this.againButton.setVisible(false);
    this.doneButton.setVisible(false);
    for (const button of this.answerButtons) button.setVisible(false);

    if (at.kind === 'hello' || at.kind === 'joke') {
      this.setActors({});
      this.potato[at.kind](lesson.id);
      this.setSentence('', localized(lesson.title), '');
      this.setNote(localized(findPotato(lesson.id).name));
      return;
    }
    if (at.kind === 'card') {
      const card = this.cards[at.index]!;
      this.potato.card(card);
      this.setSentence('', text(cardTitle(card)), '');
      this.setNote(text('potatoes.saved'));
      this.showEndButtons(at.index + 1 < this.cards.length);
      return;
    }
    if (at.kind === 'end') {
      this.setActors({});
      const { stars, keyWaits, opened, cards } = this.handlers.onFinish(lesson.id, this.clean);
      this.gaveKey = opened.length > 0;
      this.cards = cards;
      this.showEndButtons(cards.length > 0);
      this.potato.verdict(lesson.id, this.clean ? 'won' : 'again');
      this.showStars(stars);
      this.setSentence('', this.clean ? 'Well done!' : 'Almost!', '');
      this.setNote(
        opened.length > 0
          ? text('keys.opened', { games: opened.join(', ') })
          : text(keyWaits ? 'keys.waits' : `mine.lesson.stars${String(stars)}`),
      );
      return;
    }
    if (at.kind === 'task') {
      const task = lesson.tasks[at.index]!;
      this.setActors(task.actors);
      this.setSentence(task.before, gapFor(task.word), task.after);
      this.setNote(text('mine.lesson.question', { n: at.index + 1, max: lesson.tasks.length }));
      task.options.forEach((option, index) => {
        const button = this.answerButtons[index]!;
        button.setLabel(option);
        button.setTone('normal');
        button.setEnabled(true);
        button.setVisible(true);
      });
      this.placeAnswers();
      return;
    }
    const step = lesson.steps[at.index]!;
    this.setActors(step.actors);
    this.showWhole(step);
    this.setNote(localized(step.note));
    this.speak(lessonSentence(step));
  }

  /** Gdy czeka kartka, jest tylko „Dalej”; po ostatniej zostają przyciski końca lekcji. */
  private showEndButtons(more: boolean): void {
    this.nextButton.setVisible(more);
    this.canRepeat = !this.gaveKey && this.cards.length === 0;
    this.againButton.setVisible(this.canRepeat);
    this.doneButton.setVisible(!more);
    this.placeDone();
  }

  private currentTask(): LessonTask | null {
    return this.at.kind === 'task' ? (this.lesson?.tasks[this.at.index] ?? null) : null;
  }

  private answer(index: number): void {
    const task = this.currentTask();
    if (task === null) return;
    const button = this.answerButtons[index]!;
    if (task.options[index] !== task.word) {
      this.clean = false;
      button.setTone('wrong');
      button.setEnabled(false);
      this.setNote(localized(task.hint));
      return;
    }
    for (const other of this.answerButtons) other.setEnabled(false);
    button.setTone('correct');
    this.showWhole(task);
    this.setNote(text('mine.lesson.good'));
    this.speak(lessonSentence(task));
    // Zielona odpowiedź zostaje na chwilę, potem w jej miejscu czeka „Dalej”.
    const { token } = this;
    this.scene.time.delayedCall(NEXT_DELAY_MS, () => {
      if (token !== this.token) return;
      for (const other of this.answerButtons) other.setVisible(false);
      this.nextButton.setVisible(true);
    });
  }

  private speak(english: string): void {
    if (!isMuted()) speakEnglish(english, { rate: WORD_RATE_NORMAL });
  }

  /** Ta sama postać przechodzi na nowe miejsce, nowe się pojawiają, zbędne znikają. */
  private setActors(wanted: Readonly<Record<string, LessonActor>>): void {
    const { tweens } = this.scene;
    for (const [id, actor] of this.actors) {
      if (wanted[id] !== undefined) continue;
      tweens.killTweensOf([actor.root, actor.image]);
      actor.root.destroy(true);
      this.actors.delete(id);
    }
    for (const [id, item] of Object.entries(wanted)) {
      const [key, frame] = spriteTexture(this.scene, item.sprite);
      let actor = this.actors.get(id);
      if (actor === undefined) {
        const image = this.scene.add.image(0, 0, key, frame).setOrigin(0.5, 1);
        const root = this.scene.add
          .container(item.x, -item.y, [image])
          .setScale(item.scale)
          .setAlpha(0);
        this.stage.add(root);
        actor = { root, image, bubble: null };
        this.actors.set(id, actor);
        tweens.add({ targets: root, alpha: 1, duration: FADE_MS });
      } else {
        actor.image.setTexture(key, frame);
        tweens.killTweensOf([actor.root, actor.image]);
        actor.root.setAlpha(1);
        actor.image.setPosition(0, 0).setAngle(0).setScale(1).setFlipX(false);
        tweens.add({
          targets: actor.root,
          x: item.x,
          y: -item.y,
          scale: item.scale,
          duration: MOVE_MS,
          ease: 'Sine.easeInOut',
        });
      }
      this.animate(actor.image, item.move);
      actor.bubble?.destroy(true);
      actor.bubble = item.bubble === undefined ? null : this.makeBubble(item.bubble, item.scale);
      if (actor.bubble !== null) actor.root.add(actor.bubble);
    }
  }

  /** Dymek nad głową; skala odwrotna do postaci, żeby napis miał zawsze ten sam rozmiar. */
  private makeBubble(label: string, actorScale: number): Phaser.GameObjects.Container {
    const caption = crispText(
      this.scene, 0, -26, label, bodyStyle(BUBBLE_SIZE, BUBBLE_INK),
    ).setOrigin(0.5);
    const width = Math.ceil(caption.width) + 24;
    const shape = this.scene.add.graphics();
    shape.fillStyle(0xffffff, 1).lineStyle(3, 0x3f2631, 1);
    shape.fillRoundedRect(-width / 2, -44, width, 36, 8);
    shape.strokeRoundedRect(-width / 2, -44, width, 36, 8);
    shape.fillTriangle(-8, -10, 8, -10, 0, 0);
    return this.scene.add.container(0, -17, [shape, caption]).setScale(1 / actorScale);
  }

  private animate(image: Phaser.GameObjects.Image, move: LessonActor['move']): void {
    if (move === 'fly') {
      this.scene.tweens.add({
        targets: image,
        x: { from: -4, to: 4 },
        y: { from: 0, to: -2 },
        duration: 700,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else if (move === 'hop') {
      this.scene.tweens.add({
        targets: image,
        y: -7,
        duration: 260,
        yoyo: true,
        repeat: -1,
        repeatDelay: 500,
        ease: 'Quad.easeOut',
      });
    } else if (move === 'run') {
      this.scene.tweens.add({
        targets: image,
        x: { from: -12, to: 12 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        onYoyo: () => image.setFlipX(true),
        onRepeat: () => image.setFlipX(false),
      });
      this.scene.tweens.add({ targets: image, y: -2, duration: 110, yoyo: true, repeat: -1 });
    } else if (move === 'dance') {
      this.scene.tweens.add({
        targets: image,
        angle: { from: -14, to: 14 },
        duration: 320,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else if (move === 'sleep') {
      // Obrót wokół stóp kładzie postać na boku; przesunięcie zostawia ją w tym samym miejscu.
      image.setAngle(90).setPosition(-8, -8);
      this.scene.tweens.add({
        targets: image,
        scaleX: 1.06,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private showStars(stars: Stars): void {
    for (let index = 0; index < MAX_STARS; index += 1) {
      const earned = index < stars;
      const star = this.scene.add
        .star((index - (MAX_STARS - 1) / 2) * 100, 0, 5, 18, 40, earned ? 0xffd166 : 0x5a5180)
        .setStrokeStyle(5, 0x3f2631);
      this.starRow.add(star);
      if (!earned) continue;
      star.setScale(0);
      this.scene.tweens.add({
        targets: star,
        scale: 1,
        duration: 320,
        delay: 150 + index * 220,
        ease: 'Back.easeOut',
      });
    }
  }

  private showWhole(step: Pick<LessonStep, 'before' | 'word' | 'after'>): void {
    this.setSentence(step.before, step.word, step.after);
  }

  private setSentence(before: string, word: string, after: string): void {
    [before, word, after].forEach((part, index) => this.parts[index]!.setText(part));
    this.placeTexts();
  }

  private setNote(note: string): void {
    this.note.setText(note);
    this.placeTexts();
  }

  /** Części zdania stoją obok siebie, razem wyśrodkowane, w jednej linii. */
  private placeTexts(): void {
    if (this.lastLayout === null) return;
    const area = this.lastLayout.text;
    const whole = this.parts.map((part) => part.text).join('');
    const size = fitLineSize(whole, area.width, SENTENCE_SIZE);
    const widths = this.parts.map((part) => {
      part.setFontSize(size);
      return part.text === '' ? 0 : part.width - TEXT_PAD * 2;
    });
    let x = area.x + (area.width - widths.reduce((sum, width) => sum + width, 0)) / 2;
    this.parts.forEach((part, index) => {
      part.setPosition(Math.round(x) - TEXT_PAD, area.y + 24);
      x += widths[index]!;
    });
    this.note
      .setFontSize(fitLineSize(this.note.text, area.width, NOTE_SIZE))
      .setPosition(area.x + area.width / 2, area.y + 60);
  }

  private placeAnswers(): void {
    const task = this.currentTask();
    if (this.lastLayout === null || task === null) return;
    layoutLessonAnswers(this.lastLayout, task.options.length).forEach((area, index) =>
      place(this.answerButtons[index]!, area),
    );
  }

  private setContentVisible(visible: boolean): void {
    for (const item of [
      ...this.parts,
      this.note,
      this.ground,
      this.stage,
      this.starRow,
      ...this.trees,
    ]) {
      item.setVisible(visible);
    }
    if (visible) return;
    for (const button of [
      this.skipButton,
      this.nextButton,
      this.againButton,
      this.doneButton,
      ...this.answerButtons,
    ]) {
      button.setVisible(false);
    }
  }
}

function cardTitle({ id, gold }: EarnedCard): string {
  if (gold) return 'potatoes.newGold';
  return id === SECRET_POTATO ? 'potatoes.newSecret' : 'potatoes.new';
}

function place(button: PixelButton, area: LessonLayout['skip']): void {
  button.setRect(area.x + area.width / 2, area.y + area.height / 2, area.width, area.height, 26);
}

function localized(map: LocalizedText): string {
  return localizedText(map, getUiLang()) ?? '';
}

function stopSpeech(): void {
  if (isSpeechSupported()) cancelSpeech();
}
