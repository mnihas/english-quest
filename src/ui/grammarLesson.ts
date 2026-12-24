import Phaser from 'phaser';
import { HERO_TEXTURE, TILE_SHEETS } from '../systems/assets';
import {
  LESSON_ANSWERS,
  LESSON_GAP,
  LESSON_QUESTIONS,
  LESSON_STEPS,
  lessonAnswer,
  lessonHintKey,
  lessonNoteKey,
  lessonRest,
  lessonSentence,
  type LessonScene,
  type LessonThing,
} from '../systems/grammarLesson';
import type { Demonstrative } from '../systems/mine';
import { layoutGrammarLesson, type GrammarLessonLayout } from '../systems/mineLayout';
import { cancelSpeech, isSpeechSupported } from '../systems/speech';
import { text } from '../systems/texts';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';
import type { SafeAreaInsets } from './safeArea';
import { speakThen } from './speakThen';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodySize, bodyStyle } from './textStyles';

const BACKDROP_DEPTH = 1600;
const CONTENT_DEPTH = 1602;
const BUTTON_DEPTH = 1603;

/** Klatki arkuszy Kenney dla przedmiotów lekcji. */
const THING_FRAMES: Record<LessonThing, { sheet: string; frame: number }> = {
  key: { sheet: TILE_SHEETS.town.key, frame: 117 },
  mushroom: { sheet: TILE_SHEETS.town.key, frame: 29 },
  sword: { sheet: TILE_SHEETS.dungeon.key, frame: 104 },
  bomb: { sheet: TILE_SHEETS.town.key, frame: 105 },
};
const TREE_FRAME = 28;

const THING_SCALE = 4;
/** Przedmiot daleko jest mniejszy, żeby odległość było widać od razu. */
const FAR_SCALE = 0.6;
const THING_GAP = 62;
const MOVE_MS = 900;
/** Najkrótszy czas scenki; dłuższa wymowa ją wydłuża. */
const STEP_MIN_MS = 2800;
const STEP_PAUSE_MS = 600;
const ANSWER_MIN_MS = 1500;

type Stage = { kind: 'step' | 'question'; index: number } | { kind: 'end' };

/**
 * Animowana lekcja this / that / these / those (W-122): cztery scenki z głosem,
 * które zmieniają się same, i trzy pytania. „Pomiń” zamyka ją w każdej chwili.
 */
export class GrammarLesson {
  private readonly modal: ModalPanel;
  private readonly sentence: Phaser.GameObjects.Text;
  private readonly sentenceWord: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly trees: Phaser.GameObjects.Image[];
  private readonly hero: Phaser.GameObjects.Image;
  private readonly things: Phaser.GameObjects.Container;
  private readonly thingImages: Phaser.GameObjects.Image[];
  private readonly skipButton: PixelButton;
  private readonly nextButton: PixelButton;
  private readonly againButton: PixelButton;
  private readonly doneButton: PixelButton;
  private readonly answerButtons: PixelButton[];
  private stage: Stage = { kind: 'step', index: 0 };
  private current: LessonScene = LESSON_STEPS[0]!;
  private openState = false;
  /** Rośnie przy każdej zmianie sceny; stara wymowa ani czas nie ruszą nowej. */
  private token = 0;
  private lastLayout: GrammarLessonLayout | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onClose: () => void,
  ) {
    this.modal = new ModalPanel(scene, { backdropDepth: BACKDROP_DEPTH });
    this.sentence = crispText(scene, 0, 0, '', bodyStyle(40, TEXT_COLORS.question))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(CONTENT_DEPTH);
    this.sentenceWord = crispText(scene, 0, 0, '', bodyStyle(40, TEXT_COLORS.title))
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(CONTENT_DEPTH);
    this.note = crispText(scene, 0, 0, '', bodyStyle(26, TEXT_COLORS.version, { align: 'center' }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(CONTENT_DEPTH);
    this.ground = scene.add.graphics().setDepth(CONTENT_DEPTH);
    this.trees = [0, 1].map(() =>
      scene.add.image(0, 0, TILE_SHEETS.town.key, TREE_FRAME).setScale(4).setDepth(CONTENT_DEPTH),
    );
    this.thingImages = [0, 1, 2].map(() => scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 1));
    this.things = scene.add.container(0, 0, this.thingImages).setDepth(CONTENT_DEPTH);
    this.hero = scene.add.image(0, 0, HERO_TEXTURE).setScale(6).setOrigin(0.5, 1).setDepth(CONTENT_DEPTH);

    const button = (label: string, onClick: () => void): PixelButton => {
      const created = new PixelButton(scene, { label, onClick });
      created.root.setDepth(BUTTON_DEPTH);
      return created;
    };
    this.skipButton = button(text('mine.lesson.skip'), () => this.onClose());
    this.nextButton = button(text('mine.tutorial.next'), () => this.advance());
    this.againButton = button(text('mine.lesson.again'), () => this.start());
    this.doneButton = button(text('mine.tutorial.done'), () => this.onClose());
    this.doneButton.setTone('accent');
    this.answerButtons = LESSON_ANSWERS.map((answer, index) =>
      button(answer, () => this.answer(answer, index)),
    );
    this.setContentVisible(false);
  }

  open(): void {
    if (this.openState) return;
    this.openState = true;
    this.modal.show();
    this.setContentVisible(true);
    this.start();
  }

  close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.token += 1;
    this.lastLayout = null;
    this.scene.tweens.killTweensOf(this.things);
    stopSpeech();
    this.modal.hide();
    this.setContentVisible(false);
  }

  layout(width: number, height: number, insets: SafeAreaInsets): void {
    if (!this.openState) return;
    const l = layoutGrammarLesson(width, height, insets);
    this.lastLayout = l;
    this.modal.setBackdropSize(width, height);
    this.modal.drawPanel(l.panel.x, l.panel.y, l.panel.width, l.panel.height);

    const s = l.scene;
    const skyHeight = Math.round(s.height * 0.3);
    this.ground.clear();
    this.ground.fillStyle(0x8fd0ea, 1).fillRect(s.x, s.y, s.width, s.height);
    this.ground.fillStyle(0x84c669, 1).fillRect(s.x, s.y + skyHeight, s.width, s.height - skyHeight);
    this.ground.fillStyle(0x5f9f4a, 1);
    this.ground.fillEllipse(l.near.x, l.near.y, 210, 20);
    this.ground.fillEllipse(l.far.x, l.far.y, 130, 14);
    this.ground.lineStyle(3, 0x8b7fd0, 1).strokeRect(s.x, s.y, s.width, s.height);
    this.trees.forEach((tree, index) => {
      tree.setPosition(s.x + s.width * (index === 0 ? 0.42 : 0.6), s.y + skyHeight + 12);
    });
    this.hero.setPosition(l.hero.x, l.hero.y);
    this.scene.tweens.killTweensOf(this.things);
    this.placeThings(false);
    this.placeSentence();
    this.note
      .setFontSize(bodySize(26))
      .setPosition(l.text.x + l.text.width / 2, l.text.y + 44);

    const place = (button: PixelButton, r: GrammarLessonLayout['skip']): void =>
      button.setRect(r.x + r.width / 2, r.y + r.height / 2, r.width, r.height, 26);
    place(this.skipButton, l.skip);
    place(this.nextButton, l.next);
    place(this.againButton, l.again);
    place(this.doneButton, l.done);
    this.answerButtons.forEach((button, index) => place(button, l.answers[index]!));
  }

  private start(): void {
    this.show({ kind: 'step', index: 0 });
  }

  private advance(): void {
    if (!this.openState || this.stage.kind === 'end') return;
    const { kind, index } = this.stage;
    const count = kind === 'step' ? LESSON_STEPS.length : LESSON_QUESTIONS.length;
    if (index + 1 < count) this.show({ kind, index: index + 1 });
    else if (kind === 'step') this.show({ kind: 'question', index: 0 });
    else this.show({ kind: 'end' });
  }

  private show(stage: Stage): void {
    const animate = stage.kind === 'step' && stage.index > 0;
    this.stage = stage;
    this.token += 1;
    stopSpeech();
    this.skipButton.setVisible(stage.kind !== 'end');
    this.nextButton.setVisible(stage.kind === 'step');
    this.againButton.setVisible(stage.kind === 'end');
    this.doneButton.setVisible(stage.kind === 'end');
    for (const button of this.answerButtons) {
      button.setTone('normal');
      button.setEnabled(true);
      button.setVisible(stage.kind === 'question');
    }

    if (stage.kind === 'end') {
      this.setSentence('Well done!', '');
      this.note.setText(text('mine.lesson.end'));
      return;
    }
    const item = (stage.kind === 'step' ? LESSON_STEPS : LESSON_QUESTIONS)[stage.index]!;
    this.setThings(item, animate);
    if (stage.kind === 'question') {
      this.setSentence(LESSON_GAP, lessonRest(item));
      this.note.setText(
        text('mine.lesson.question', { n: stage.index + 1, max: LESSON_QUESTIONS.length }),
      );
      return;
    }
    this.setSolvedSentence(item);
    this.note.setText(text(lessonNoteKey(item)));
    this.speakAndWait(lessonSentence(item), STEP_MIN_MS, () => this.advance());
  }

  private answer(answer: Demonstrative, index: number): void {
    if (!this.openState || this.stage.kind !== 'question') return;
    const button = this.answerButtons[index]!;
    const hint = lessonHintKey(this.current, answer);
    if (hint !== null) {
      button.setTone('wrong');
      button.setEnabled(false);
      this.note.setText(text(hint));
      return;
    }
    for (const other of this.answerButtons) other.setEnabled(false);
    button.setTone('correct');
    this.setSolvedSentence(this.current);
    this.note.setText(text(lessonNoteKey(this.current)));
    this.speakAndWait(lessonSentence(this.current), ANSWER_MIN_MS, () => this.advance());
  }

  /** Idzie dalej, gdy skończy się i wymowa, i najkrótszy czas scenki (także bez głosu). */
  private speakAndWait(english: string, minMs: number, onDone: () => void): void {
    const token = this.token;
    let waiting = 2;
    const ready = (): void => {
      waiting -= 1;
      if (waiting > 0 || token !== this.token) return;
      this.scene.time.delayedCall(STEP_PAUSE_MS, () => {
        if (token === this.token) onDone();
      });
    };
    this.scene.time.delayedCall(minMs, ready);
    speakThen(this.scene, english, ready);
  }

  private setThings(item: LessonScene, animate: boolean): void {
    this.current = item;
    const { sheet, frame } = THING_FRAMES[item.thing];
    this.thingImages.forEach((image, index) => {
      image
        .setTexture(sheet, frame)
        .setScale(THING_SCALE)
        .setX((index - 1) * THING_GAP)
        .setVisible(item.plural || index === 1);
    });
    this.scene.tweens.killTweensOf(this.things);
    this.placeThings(animate);
  }

  private placeThings(animate: boolean): void {
    if (this.lastLayout === null) return;
    const far = this.current.proximity === 'far';
    const target = far ? this.lastLayout.far : this.lastLayout.near;
    const scale = far ? FAR_SCALE : 1;
    if (!animate) {
      this.things.setPosition(target.x, target.y).setScale(scale);
      return;
    }
    this.scene.tweens.add({
      targets: this.things,
      x: target.x,
      y: target.y,
      scale,
      duration: MOVE_MS,
      ease: 'Sine.easeInOut',
    });
  }

  private setSolvedSentence(item: LessonScene): void {
    const full = lessonSentence(item);
    const length = lessonAnswer(item).length;
    this.setSentence(full.slice(0, length), full.slice(length));
  }

  private setSentence(word: string, rest: string): void {
    this.sentenceWord.setText(word);
    this.sentence.setText(rest);
    this.placeSentence();
  }

  /** Słowo i reszta zdania to dwa napisy (dwa kolory), razem wyśrodkowane. */
  private placeSentence(): void {
    if (this.lastLayout === null) return;
    const area = this.lastLayout.text;
    const padding = 4;
    const wordWidth = this.sentenceWord.width - padding;
    const restWidth = this.sentence.text === '' ? 0 : this.sentence.width - padding;
    const left = area.x + (area.width - wordWidth - restWidth) / 2;
    this.sentenceWord.setPosition(Math.round(left), area.y);
    this.sentence.setPosition(Math.round(left + wordWidth), area.y);
  }

  private setContentVisible(visible: boolean): void {
    for (const item of [
      this.sentence,
      this.sentenceWord,
      this.note,
      this.ground,
      this.hero,
      this.things,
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

function stopSpeech(): void {
  if (isSpeechSupported()) cancelSpeech();
}
