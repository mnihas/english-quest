import Phaser from 'phaser';
import rawSentences from '../data/sentences.json';
import rawWords from '../data/words.json';
import { ENEMY_TEXTURE, HERO_TEXTURE } from '../systems/assets';
import { pickQuestion } from '../systems/questions';
import type { Question } from '../systems/questions';
import { createRng } from '../systems/rng';
import type { Rng } from '../systems/rng';
import { isSpeechSupported, speakEnglish } from '../systems/speech';
import type { SentencesData, WordsData } from '../systems/types';
import { HealthBar } from '../ui/healthBar';
import { paintSpeakerIcon } from '../ui/icons';
import { PixelButton } from '../ui/pixelButton';

const wordsData = rawWords as unknown as WordsData;
const sentencesData = rawSentences as unknown as SentencesData;

const BACKGROUND = 0x14121f;
const FONT = '"Courier New", "Lucida Console", monospace';
const QUESTION_COLOR = '#ffffff';
const ENEMY_NAME_COLOR = '#ffd166';
const FEEDBACK_GOOD = '#8ef0b0';
const FEEDBACK_BAD = '#ffb3c0';

/** Bok kafelka Kenney — grafiki bohatera i wroga mają 16×16 pikseli. */
const TILE_SIZE = 16;

/** Nazwa i życie wroga — na razie na sztywno, w zadaniu 1.4 przyjdą z enemies.json. */
const ENEMY_NAME = 'Troll';
const ENEMY_MAX_HP = 12;

/** Rozdziały dostępne w PoC i rozdział, którego słówka mają wypadać najczęściej. */
const UNITS = [0, 1, 2, 3];
const CURRENT_UNIT = 3;

/** Ile czekamy po odpowiedzi: przy błędzie dłużej, żeby dziecko przeczytało poprawną. */
const CORRECT_PAUSE_MS = 700;
const WRONG_PAUSE_MS = 1800;

/**
 * Walka (na razie bez zasad): bohater po lewej, wróg z paskiem życia po prawej,
 * pytanie u góry i cztery duże przyciski odpowiedzi na dole.
 * Dotknięcie odpowiedzi pokazuje, czy jest dobra — obrażenia dołączą w zadaniu 1.3.
 */
export class BattleScene extends Phaser.Scene {
  private rng!: Rng;
  private question: Question | null = null;
  private answering = false;

  private hero!: Phaser.GameObjects.Image;
  private enemy!: Phaser.GameObjects.Image;
  private enemyName!: Phaser.GameObjects.Text;
  private healthBar!: HealthBar;
  private questionText!: Phaser.GameObjects.Text;
  private feedback!: Phaser.GameObjects.Text;
  private speaker!: PixelButton;
  private buttons: PixelButton[] = [];

  constructor() {
    super('Battle');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.answering = false;

    // Filtr „nearest” = piksele zostają kwadratowe, bez wygładzania krawędzi.
    for (const key of [HERO_TEXTURE, ENEMY_TEXTURE]) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }

    this.rng = createRng(readSeed());

    this.hero = this.add.image(0, 0, HERO_TEXTURE);
    this.enemy = this.add.image(0, 0, ENEMY_TEXTURE);

    this.enemyName = this.add
      .text(0, 0, ENEMY_NAME, {
        fontFamily: FONT,
        fontSize: '20px',
        color: ENEMY_NAME_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5, 1);

    this.healthBar = new HealthBar(this);
    this.healthBar.setValue(ENEMY_MAX_HP, ENEMY_MAX_HP);

    this.questionText = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '28px',
        color: QUESTION_COLOR,
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setPadding(4);

    this.feedback = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '20px',
        color: FEEDBACK_GOOD,
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5, 1)
      .setPadding(4)
      .setVisible(false);

    this.buttons = [0, 1, 2, 3].map(
      (index) =>
        new PixelButton(this, {
          label: '',
          onClick: () => this.answer(index),
        }),
    );

    this.speaker = new PixelButton(this, {
      icon: paintSpeakerIcon,
      onClick: () => {
        const text = this.spokenText();
        if (text !== null) speakEnglish(text);
      },
    });

    this.nextQuestion();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      if (isSpeechSupported()) window.speechSynthesis.cancel();
    });
  }

  /** Losuje nowe pytanie i odblokowuje przyciski odpowiedzi. */
  private nextQuestion(): void {
    const question = pickQuestion(this.rng, {
      words: wordsData.words,
      sentences: sentencesData.sentences,
      units: UNITS,
      currentUnit: CURRENT_UNIT,
    });

    this.question = question;
    this.answering = false;
    this.feedback.setVisible(false);
    this.questionText.setText(question.prompt);

    for (let index = 0; index < this.buttons.length; index += 1) {
      const button = this.buttons[index]!;
      button.setLabel(question.choices[index]!);
      button.setTone('normal');
      button.setEnabled(true);
    }

    this.layout();
  }

  /** Reakcja na dotknięcie odpowiedzi — na razie tylko pokazuje wynik. */
  private answer(index: number): void {
    const question = this.question;
    if (question === null || this.answering) return;
    this.answering = true;

    const isCorrect = index === question.correctIndex;
    const correctAnswer = question.choices[question.correctIndex]!;

    for (const button of this.buttons) button.setEnabled(false);
    this.buttons[index]!.setTone(isCorrect ? 'correct' : 'wrong');
    if (!isCorrect) this.buttons[question.correctIndex]!.setTone('correct');

    if (isCorrect) {
      this.feedback.setText('Dobrze!').setColor(FEEDBACK_GOOD);
    } else {
      const translation = question.kind === 'gap' ? `\n${question.pl}` : '';
      this.feedback
        .setText(`Nie tym razem. Poprawnie: „${correctAnswer}”.${translation}`)
        .setColor(FEEDBACK_BAD);
    }
    this.feedback.setVisible(true);

    this.time.delayedCall(isCorrect ? CORRECT_PAUSE_MS : WRONG_PAUSE_MS, () => {
      this.nextQuestion();
    });
  }

  /**
   * Tekst do przeczytania na głos albo `null`, gdy przycisk głośnika ma się nie pokazywać.
   * Tylko pytania EN→PL: przy zdaniu z luką wymowa zdradziłaby odpowiedź,
   * a przy PL→EN dziecko ma samo przypomnieć sobie angielskie słowo.
   */
  private spokenText(): string | null {
    if (this.question === null || !isSpeechSupported()) return null;
    return this.question.kind === 'en-pl' ? this.question.en : null;
  }

  /** Układa ekran od nowa: pion (iPhone), poziom (iPad), zmiana rozmiaru okna. */
  private layout(): void {
    const width = this.scale.width;
    const height = this.scale.height;
    const unit = Math.min(width, height);
    const landscape = width >= height;
    const margin = Math.max(16, Math.round(unit * 0.035));
    const gap = Math.max(10, Math.round(unit * 0.022));

    // --- Pytanie i przycisk głośnika ---
    const spoken = this.spokenText();
    const speakerSize = Phaser.Math.Clamp(Math.round(unit * 0.11), 56, 84);
    const speakerReserve = spoken !== null && landscape ? speakerSize + gap : 0;
    const questionWidth = width - margin * 2 - speakerReserve;
    const questionFont = Phaser.Math.Clamp(Math.round(unit * 0.058), 22, 54);

    // Margines wewnętrzny rośnie razem z czcionką: Phaser liczy wysokość płótna tekstu
    // z metryk liter, więc bez niego podkreślniki i góra wersalików bywają obcinane.
    const textPadding = Math.max(3, Math.round(questionFont * 0.12));

    // Pytanie nie może dotykać górnej krawędzi ekranu.
    const topInset = Math.max(24, margin);

    this.questionText
      .setFontSize(questionFont)
      .setWordWrapWidth(questionWidth)
      .setPadding(textPadding)
      .setPosition(Math.round(margin + questionWidth / 2), topInset);

    let contentBottom = Math.round(this.questionText.getBounds().bottom);

    this.speaker.setVisible(spoken !== null);
    if (spoken !== null) {
      const speakerX = width - margin - Math.round(speakerSize / 2);
      const speakerY = landscape
        ? Math.round((margin + contentBottom) / 2)
        : contentBottom + gap + Math.round(speakerSize / 2);
      this.speaker.setRect(speakerX, speakerY, speakerSize, speakerSize);
      if (!landscape) contentBottom = speakerY + Math.round(speakerSize / 2);
    }

    // --- Cztery duże przyciski odpowiedzi (siatka 2×2) ---
    const answerGap = Math.max(10, Math.round(unit * 0.025));
    const gridWidth = Math.min(width - margin * 2, landscape ? 820 : 640);
    const cellWidth = Math.round((gridWidth - answerGap) / 2);
    const cellHeight = Math.max(
      56,
      Math.min(Math.round(height * 0.16), 120, Math.round(cellWidth * 0.42)),
    );
    const gridLeft = Math.round((width - gridWidth) / 2);
    const gridTop = height - margin - (cellHeight * 2 + answerGap);
    const buttonFont = Phaser.Math.Clamp(
      Math.round(Math.min(cellHeight * 0.3, cellWidth * 0.13)),
      15,
      30,
    );

    for (let index = 0; index < this.buttons.length; index += 1) {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = gridLeft + column * (cellWidth + answerGap) + Math.round(cellWidth / 2);
      const y = gridTop + row * (cellHeight + answerGap) + Math.round(cellHeight / 2);
      this.buttons[index]!.setRect(x, y, cellWidth, cellHeight, buttonFont);
    }

    // --- Komunikat po odpowiedzi (miejsce zarezerwowane, żeby nic nie skakało) ---
    const feedbackFont = Phaser.Math.Clamp(Math.round(unit * 0.038), 16, 30);
    this.feedback
      .setFontSize(feedbackFont)
      .setWordWrapWidth(width - margin * 2)
      .setPosition(Math.round(width / 2), gridTop - gap);
    const feedbackReserve = Math.round(feedbackFont * 2.6);

    // --- Bohater i wróg między pytaniem a odpowiedziami ---
    const charTop = contentBottom + gap * 2;
    const charBottom = gridTop - gap - feedbackReserve;
    const bandHeight = Math.max(96, charBottom - charTop);
    const centerY = Math.round((charTop + charBottom) / 2);

    // Tylko całkowita wielokrotność kafelka — ułamkowa skala psuje pixel-art.
    const spriteScale = Math.max(
      2,
      Math.floor(Math.min(bandHeight * 0.85, unit * 0.32) / TILE_SIZE),
    );
    const halfSprite = (TILE_SIZE * spriteScale) / 2;
    const heroX = Math.round(width * (landscape ? 0.24 : 0.26));
    const enemyX = width - heroX;

    this.hero.setScale(spriteScale).setPosition(heroX, centerY);
    this.enemy.setScale(spriteScale).setPosition(enemyX, centerY);

    // --- Pasek życia tuż nad wrogiem ---
    const barWidth = Math.round(Math.min(unit * 0.36, 240));
    const barHeight = Phaser.Math.Clamp(Math.round(unit * 0.03), 16, 26);
    const barX = Phaser.Math.Clamp(
      enemyX - Math.round(barWidth / 2),
      margin,
      Math.max(margin, width - margin - barWidth),
    );
    const barY = centerY - halfSprite - gap - barHeight;
    const nameFont = Phaser.Math.Clamp(Math.round(unit * 0.032), 14, 24);

    this.enemyName
      .setFontSize(nameFont)
      .setPosition(barX + Math.round(barWidth / 2), barY - Math.round(nameFont * 0.35));
    this.healthBar.setRect(barX, barY, barWidth, barHeight);
  }
}

/**
 * Ziarno losowania. Można je podać w adresie (`?seed=123`), żeby powtórzyć
 * te same pytania przy szukaniu błędów.
 */
function readSeed(): number {
  const fromUrl = new URLSearchParams(window.location.search).get('seed');
  if (fromUrl !== null) {
    const parsed = Number(fromUrl);
    if (Number.isFinite(parsed)) return Math.floor(parsed) >>> 0;
  }
  return Date.now() >>> 0;
}
