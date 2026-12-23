import Phaser from 'phaser';
import { MAX_WORDS_PER_CARD } from '../systems/battle';
import { layoutChoiceButtons } from '../systems/layout';
import { cancelSpeech } from '../systems/speech';
import { text } from '../systems/texts';
import type { WordSpeechMode } from '../systems/speech';
import { BattleChoice } from './choicePanel';
import type { ChoiceOption } from './choicePanel';
import { paintSpeakerIcon } from './icons';
import { ModalPanel } from './modalPanel';
import { PixelButton } from './pixelButton';
import { crispText } from './textResolution';
import {
  MIN_BODY_SIZE,
  TEXT_COLORS,
  bodySize,
  bodyStyle,
  cardNameStyle,
  smallStyle,
  titleSize,
} from './textStyles';

export interface QuestionModalOptions {
  onAnswer: (index: number) => void;
  onHit: () => void;
  onRisk: () => void;
  onPronounce: (mode: WordSpeechMode) => void;
}

export interface QuestionView {
  readonly title: string;
  readonly prompt: string;
  readonly choices: readonly string[];
  readonly canListen: boolean;
  readonly wordIndex: number;
  readonly wordsCorrect: number;
}

export interface ChoiceView {
  readonly hit: ChoiceOption;
  readonly risk: ChoiceOption;
  readonly canListen: boolean;
  readonly wordIndex: number;
  readonly wordsCorrect: number;
}

export interface MissPairView {
  readonly text: string;
  readonly wordIndex: number;
  readonly wordsCorrect: number;
}

/**
 * Okienko pytania w walce: nazwa karty, kropki postępu, polskie słowo,
 * przyciski wymowy, cztery odpowiedzi i wybór „Uderz/Zagraj” albo „Ryzykuj” (W-85, W-87).
 *
 * Rysuje tylko wygląd i przyciski; ocenę odpowiedzi i turę prowadzi scena.
 */
export class QuestionModal {
  private readonly modal: ModalPanel;
  private readonly title: Phaser.GameObjects.Text;
  private readonly word: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly dots: Phaser.GameObjects.Graphics;
  private readonly answerButtons: PixelButton[];
  private readonly choiceButtons: BattleChoice;
  private readonly pronounceButton: PixelButton;
  private readonly slowPronounceButton: PixelButton;

  private currentPhase: 'question' | 'choice' | 'miss' = 'question';
  private active = false;
  private wordIndex = 0;
  private wordsCorrect = 0;
  private dotsX = 0;
  private dotsY = 0;

  constructor(scene: Phaser.Scene, options: QuestionModalOptions) {
    // --- Okno pytania: przyciemnione tło i panel z czterema odpowiedziami ---
    this.modal = new ModalPanel(scene);
    this.dots = scene.add.graphics().setDepth(1502).setVisible(false);

    this.title = crispText(scene, 0, 0, '', cardNameStyle(16, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    this.word = crispText(scene, 0, 0, '', bodyStyle(40, TEXT_COLORS.question, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(4)
      .setDepth(1502)
      .setVisible(false);

    this.hint = crispText(scene, 0, 0, text('battle.questionWord'), smallStyle('#c9c2ff', {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    this.answerButtons = [0, 1, 2, 3].map((index) => {
      const button = new PixelButton(scene, {
        label: '',
        onClick: () => options.onAnswer(index),
      });
      button.root.setDepth(1503);
      return button;
    });

    this.choiceButtons = new BattleChoice(
      scene,
      () => options.onHit(),
      () => options.onRisk(),
    );

    // Wymowa słówka w okienku odpowiedzi: normalnie i wolno (W-24).
    this.pronounceButton = new PixelButton(scene, {
      label: text('battle.listen'),
      icon: paintSpeakerIcon,
      onClick: () => options.onPronounce('normal'),
    });
    this.pronounceButton.root.setDepth(1503);
    this.pronounceButton.setVisible(false);

    this.slowPronounceButton = new PixelButton(scene, {
      label: text('battle.listenSlow'),
      icon: paintSpeakerIcon,
      onClick: () => options.onPronounce('slow'),
    });
    this.slowPronounceButton.root.setDepth(1503);
    this.slowPronounceButton.setVisible(false);
  }

  get phase(): 'question' | 'choice' | 'miss' {
    return this.currentPhase;
  }

  /** Pokazuje pytanie o kolejne słowo karty z czterema odpowiedziami. */
  showQuestion(view: QuestionView): void {
    this.currentPhase = 'question';
    this.active = true;
    this.wordIndex = view.wordIndex;
    this.wordsCorrect = view.wordsCorrect;

    this.title.setText(view.title);
    this.word.setText(view.prompt);
    this.modal.show();
    this.title.setVisible(true);
    this.word.setVisible(true);
    this.dots.setVisible(true);
    this.hint.setText(text('battle.questionWord')).setVisible(true);
    this.choiceButtons.hide();
    this.choiceButtons.setEnabled(false);

    for (let index = 0; index < this.answerButtons.length; index += 1) {
      const button = this.answerButtons[index]!;
      button.setVisible(true);
      button.setLabel(view.choices[index]!);
      button.setTone('normal');
      button.setEnabled(true);
    }

    // W-85: przy 1. słowie można słuchać przed odpowiedzią; przy 2. i 3.
    // przyciski wymowy pojawiają się dopiero po odpowiedzi (w fazie wyboru).
    this.setListenVisible(view.canListen);
  }

  /** Po trafionym słowie: dwa duże przyciski „Uderz/Zagraj” i „Ryzykuj” (W-85). */
  showChoice(view: ChoiceView): void {
    this.currentPhase = 'choice';
    this.wordIndex = view.wordIndex;
    this.wordsCorrect = view.wordsCorrect;

    this.hideAnswerButtons();
    this.hint.setVisible(false);
    this.choiceButtons.setEnabled(true);
    this.choiceButtons.show(view.hit, view.risk);
    this.setListenVisible(view.canListen);
    this.drawDots();
  }

  /** Po pudle: w okienku para „kurtka = jacket” przez min. 2 s (W-87). */
  showMissPair(view: MissPairView): void {
    this.currentPhase = 'miss';
    this.active = true;
    this.wordIndex = view.wordIndex;
    this.wordsCorrect = view.wordsCorrect;

    this.word.setText(view.text);
    this.hint.setVisible(false);
    this.hideAnswerButtons();
    this.choiceButtons.hide();
    this.choiceButtons.setEnabled(false);
    this.pronounceButton.setVisible(false);
    this.slowPronounceButton.setVisible(false);
    this.drawDots();
  }

  /** Chowa okienko, czyści kropki i ucina wymowę. */
  hide(): void {
    cancelSpeech();
    this.modal.hide();
    this.title.setVisible(false);
    this.word.setVisible(false);
    this.hint.setVisible(false);
    this.dots.setVisible(false).clear();
    this.pronounceButton.setVisible(false);
    this.slowPronounceButton.setVisible(false);
    this.choiceButtons.hide();
    this.choiceButtons.setEnabled(false);
    this.hideAnswerButtons();
    this.currentPhase = 'question';
    this.active = false;
  }

  /** Sprząta po scenie — nic z poprzedniej walki nie zostaje na ekranie. */
  destroy(): void {
    this.hide();
  }

  /** Wyłącza przyciski odpowiedzi po wybraniu odpowiedzi. */
  disableAnswers(): void {
    for (const button of this.answerButtons) button.setEnabled(false);
  }

  /** Włącza albo wyłącza wybór „Uderz/Ryzykuj”. */
  setChoiceEnabled(enabled: boolean): void {
    this.choiceButtons.setEnabled(enabled);
  }

  /** Chowa cztery przyciski odpowiedzi (po odpowiedzi, w nagrodzie i na końcu). */
  hideAnswerButtons(): void {
    for (const button of this.answerButtons) button.setVisible(false);
  }

  /** Układa okienko i wszystkie jego elementy w rozdzielczości sceny. */
  layout(
    centerX: number,
    width: number,
    height: number,
    usable: number,
    margin: number,
    gap: number,
  ): void {
    this.modal.setBackdropSize(width, height);

    const panelWidth = Math.min(usable - margin, 720);
    const panelHeight = Math.min(Math.round(height * 0.76), 470);
    const panelLeft = centerX - panelWidth / 2;
    const panelTop = Math.round((height - panelHeight) / 2);

    this.modal.drawPanel(panelLeft, panelTop, panelWidth, panelHeight);

    const pad = Math.max(12, Math.round(panelWidth * 0.04));
    const titleFont = titleSize(Phaser.Math.Clamp(Math.round(panelHeight * 0.055), 16, 24));
    this.title
      .setFontSize(titleFont)
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPosition(centerX, panelTop + pad);

    const titleHeight = Math.round(titleFont * 1.4);
    // Kropki postępu słów pod nazwą karty (W-85).
    this.dotsX = centerX;
    this.dotsY = panelTop + pad + titleHeight + 10;
    this.drawDots();

    const wordFont = this.currentPhase === 'miss'
      ? bodySize(36)
      : bodySize(Phaser.Math.Clamp(Math.round(panelHeight * 0.12), 28, 52));
    const wordTop = this.dotsY + 12 + Math.round(gap * 0.4);
    this.word
      .setFontSize(wordFont)
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPadding(Math.max(3, Math.round(wordFont * 0.1)))
      .setPosition(centerX, wordTop);

    const wordBottom = Math.round(this.word.getBounds().bottom);
    const hintFont = MIN_BODY_SIZE;
    this.hint
      .setFontSize(hintFont)
      .setPosition(centerX, wordBottom + Math.round(gap * 0.4));

    const hintBottom = Math.round(this.hint.getBounds().bottom);
    const buttonGap = Math.max(8, Math.round(gap * 0.8));
    const buttonsTop = panelTop + panelHeight - pad - Math.round(panelHeight * 0.32);

    // Dwa przyciski „Uderz”/„Ryzykuj” obok siebie (W-85).
    const choiceRects = layoutChoiceButtons(
      panelLeft + pad,
      buttonsTop,
      panelWidth - pad * 2,
      panelTop + panelHeight - pad - buttonsTop,
      16,
    );
    this.choiceButtons.setRects(choiceRects[0], choiceRects[1]);

    // Wymowa: dwa przyciski (normalnie i wolno) między podpowiedzią a odpowiedziami.
    const listenTop = hintBottom + 4;
    const listenHeight = Math.max(44, Math.min(48, buttonsTop - listenTop - 8));
    const listenY = Math.round(listenTop + Math.max(0, buttonsTop - listenTop - listenHeight) / 2 + listenHeight / 2);
    const listenWidth = Math.min(210, Math.round((panelWidth - pad * 2 - buttonGap) / 2));
    const listenTotal = listenWidth * 2 + buttonGap;
    const listenLeft = centerX - listenTotal / 2;
    this.pronounceButton.setRect(
      Math.round(listenLeft + listenWidth / 2),
      listenY,
      listenWidth,
      listenHeight,
      MIN_BODY_SIZE,
    );
    this.slowPronounceButton.setRect(
      Math.round(listenLeft + listenWidth + buttonGap + listenWidth / 2),
      listenY,
      listenWidth,
      listenHeight,
      MIN_BODY_SIZE,
    );
    const cellHeight = Math.max(
      44,
      Math.round((panelTop + panelHeight - pad - buttonsTop - buttonGap) / 2),
    );
    const cellWidth = Math.round((panelWidth - pad * 2 - buttonGap) / 2);
    const buttonFont = bodySize(
      Phaser.Math.Clamp(
        Math.round(Math.min(cellHeight * 0.34, cellWidth * 0.14)),
        20,
        28,
      ),
    );

    for (let index = 0; index < this.answerButtons.length; index += 1) {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = panelLeft + pad + column * (cellWidth + buttonGap) + cellWidth / 2;
      const y = buttonsTop + row * (cellHeight + buttonGap) + cellHeight / 2;
      this.answerButtons[index]!.setRect(x, y, cellWidth, cellHeight, buttonFont);
    }
  }

  private setListenVisible(visible: boolean): void {
    this.pronounceButton.setVisible(visible);
    this.pronounceButton.setEnabled(visible);
    this.slowPronounceButton.setVisible(visible);
    this.slowPronounceButton.setEnabled(visible);
  }

  /** Rysuje trzy kropki postępu słów pod nazwą karty. */
  private drawDots(): void {
    const graphics = this.dots;
    graphics.clear();
    if (!this.active) return;
    const dim = 0x4a4270;
    for (let index = 0; index < MAX_WORDS_PER_CARD; index += 1) {
      let color = dim;
      if (index < this.wordsCorrect) color = 0x8ef0b0;
      else if (
        (this.currentPhase === 'question' || this.currentPhase === 'miss') &&
        index === this.wordIndex
      ) {
        color = 0xffd166;
      }
      graphics.fillStyle(color, 1);
      graphics.fillCircle(this.dotsX + (index - 1) * 22, this.dotsY, 6);
    }
    graphics.setVisible(this.active);
  }
}
