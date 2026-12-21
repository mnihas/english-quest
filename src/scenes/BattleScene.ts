import Phaser from 'phaser';
import rawEffects from '../data/effects.json';
import rawEnemies from '../data/enemies.json';
import rawSentences from '../data/sentences.json';
import rawWords from '../data/words.json';
import { HERO_TEXTURE, enemyTextureKey } from '../systems/assets';
import { answerQuestion, createBattle, currentEnemy, pickBattleQuestion } from '../systems/battle';
import type { BattleState } from '../systems/battle';
import { parseEnemies, pickEnemyHitLine, stripAudioTags } from '../systems/enemies';
import {
  parseEffects,
  pickComicWord,
  pickHitEffect,
  pickSpecialEffects,
} from '../systems/effects';
import type { Question } from '../systems/questions';
import { createRng } from '../systems/rng';
import type { Rng } from '../systems/rng';
import { estimateSpeechMs, isSpeechSupported, speakEnglish, speakPolish } from '../systems/speech';
import { SFX_KEYS, SFX_VOLUME, isMuted, toggleMuted } from '../systems/sfx';
import type { SfxName } from '../systems/sfx';
import type { EnemiesData, Enemy, EffectsData, SentencesData, WordsData } from '../systems/types';
import { HealthBar } from '../ui/healthBar';
import { Hearts } from '../ui/hearts';
import { HitEffectPlayer } from '../ui/hitEffects';
import { paintMutedIcon, paintPronounceIcon, paintSpeakerIcon } from '../ui/icons';
import { PixelButton } from '../ui/pixelButton';
import { readSafeAreaInsets } from '../ui/safeArea';
import { SpeechBubble } from '../ui/speechBubble';

const wordsData = rawWords as unknown as WordsData;
const sentencesData = rawSentences as unknown as SentencesData;
const ENEMIES = parseEnemies(rawEnemies as unknown as EnemiesData);
const EFFECTS = parseEffects(rawEffects as unknown as EffectsData);

const BACKGROUND = 0x14121f;
const FONT = '"Courier New", "Lucida Console", monospace';
const QUESTION_COLOR = '#ffffff';
const ENEMY_NAME_COLOR = '#ffd166';
const FEEDBACK_GOOD = '#8ef0b0';
const FEEDBACK_BAD = '#ffb3c0';

/** Bok kafelka Kenney — grafiki bohatera i wrogów mają 16×16 pikseli. */
const TILE_SIZE = 16;

/** Czas trwania odgłosów trafienia (ms) — głos wroga startuje dopiero po nich. */
const CORRECT_SFX_MS = 190;
const SPECIAL_SFX_MS = 325;
/** Chwila ciszy po odgłosie, żeby mowa nie zaczynała się w jego ostatniej nutce. */
const CRY_AFTER_SFX_MS = 30;

/**
 * Bezpiecznik dla mowy (ms): ile czekamy na sygnał, że mowa naprawdę ruszyła.
 * Na iOS bez polskiego głosu `speak()` kończy się ciszą i nie wysyła zdarzeń,
 * więc po tym czasie pokazujemy następne pytanie, zamiast czekać bez końca.
 */
const SPEECH_START_TIMEOUT_MS = 1200;

/** Rozdziały dostępne w PoC i rozdział, którego słówka mają wypadać najczęściej. */
const UNITS = [0, 1, 2, 3];
const CURRENT_UNIT = 3;

/**
 * Walka: bohater po lewej, wróg z paskiem życia po prawej, serca gracza w lewym
 * górnym rogu, pytanie u góry i cztery duże przyciski odpowiedzi na dole.
 *
 * Cała logika walki (obrażenia, serca, serie, powtórki) jest w `systems/battle.ts`.
 * Ta scena tylko woła tamte funkcje, rysuje wynik i odgrywa animacje.
 */
export class BattleScene extends Phaser.Scene {
  private rng!: Rng;
  private battle!: BattleState;
  private question: Question | null = null;
  private answering = false;

  private hero!: Phaser.GameObjects.Image;
  private enemy!: Phaser.GameObjects.Image;
  private enemyName!: Phaser.GameObjects.Text;
  private healthBar!: HealthBar;
  private hearts!: Hearts;
  private questionText!: Phaser.GameObjects.Text;
  private feedback!: Phaser.GameObjects.Text;
  private endText!: Phaser.GameObjects.Text;
  private cryBubble!: SpeechBubble;
  /** Animacje śmiesznych efektów po trafieniu (naleśnik, gwiazdki, dymek, odlot). */
  private hitEffects!: HitEffectPlayer;
  /** Ostatni okrzyk wroga — trzymany, żeby dymek przetrwał obrót ekranu. */
  private cryText: string | null = null;
  /** Ostatnia polska kwestia — żeby wróg nie powtórzył jej dwa razy z rzędu. */
  private lastHitLine: string | null = null;
  /** Numer bieżącej tury odpowiedzi — spóźnione timery i mowa go sprawdzają. */
  private turnId = 0;
  private turnPauseDone = true;
  private turnSpeechDone = true;
  private turnAdvanced = true;
  /** Pół boku wroga i odstęp z ostatniego `layout()` — potrzebne do ustawienia dymku. */
  private spriteHalf = 32;
  private layoutGap = 12;
  private cryFont = 16;
  private cryMaxWidth = 200;
  private speaker!: PixelButton;
  private muteButton!: PixelButton;
  private restartButton!: PixelButton;
  private buttons: PixelButton[] = [];

  constructor() {
    super('Battle');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.answering = false;

    // Filtr „nearest” = piksele zostają kwadratowe, bez wygładzania krawędzi.
    for (const key of [HERO_TEXTURE, ...ENEMIES.map((enemy) => enemyTextureKey(enemy.id))]) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }

    this.rng = createRng(readSeed());
    this.battle = createBattle({ enemies: ENEMIES });

    this.hero = this.add.image(0, 0, HERO_TEXTURE);
    this.enemy = this.add.image(0, 0, enemyTextureKey(currentEnemy(this.battle).id));

    this.enemyName = this.add
      .text(0, 0, currentEnemy(this.battle).name, {
        fontFamily: FONT,
        fontSize: '20px',
        color: ENEMY_NAME_COLOR,
        fontStyle: 'bold',
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setPadding(2);

    this.healthBar = new HealthBar(this);
    this.healthBar.setValue(this.battle.enemyHp, currentEnemy(this.battle).hp);

    this.hearts = new Hearts(this, this.battle.playerMaxHp);
    this.hearts.setValue(this.battle.playerHp);

    this.cryBubble = new SpeechBubble(this);
    this.cryText = null;
    this.lastHitLine = null;
    this.hitEffects = new HitEffectPlayer(this);
    this.turnId = 0;
    this.turnPauseDone = true;
    this.turnSpeechDone = true;
    this.turnAdvanced = true;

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

    this.endText = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '32px',
        color: FEEDBACK_GOOD,
        align: 'center',
        lineSpacing: 12,
      })
      .setOrigin(0.5)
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
      icon: paintPronounceIcon,
      onClick: () => {
        const text = this.spokenText();
        if (text !== null) speakEnglish(text);
      },
    });

    this.restartButton = new PixelButton(this, {
      label: 'Jeszcze raz',
      onClick: () => this.scene.restart(),
    });
    this.restartButton.setVisible(false);

    // Dźwięk jest wyciszony tylko wtedy, gdy gracz sam go wyciszył —
    // stan trzyma `systems/sfx.ts`, więc przetrwa restart sceny.
    this.sound.mute = isMuted();
    this.muteButton = new PixelButton(this, {
      icon: isMuted() ? paintMutedIcon : paintSpeakerIcon,
      onClick: () => {
        const muted = toggleMuted();
        this.sound.mute = muted;
        this.muteButton.setIcon(muted ? paintMutedIcon : paintSpeakerIcon);
      },
    });

    this.nextQuestion();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.tweens.killAll();
      this.hitEffects.clear();
      if (isSpeechSupported()) window.speechSynthesis.cancel();
    });
  }

  /**
   * Bierze kolejne pytanie: najpierw z kolejki powtórek, potem losowe.
   * Gdy walka jest skończona, pokazuje jej wynik zamiast pytania.
   */
  private nextQuestion(): void {
    if (this.battle.status !== 'ongoing') {
      this.finishBattle();
      return;
    }

    const picked = pickBattleQuestion(
      this.rng,
      {
        words: wordsData.words,
        sentences: sentencesData.sentences,
        units: UNITS,
        currentUnit: CURRENT_UNIT,
      },
      this.battle,
    );

    this.battle = picked.battle;
    this.question = picked.question;
    this.answering = false;
    this.hideCry();
    this.hitEffects.clear();
    this.feedback.setVisible(false);
    this.questionText.setText(picked.question.prompt).setVisible(true);
    this.showEnemy();

    for (let index = 0; index < this.buttons.length; index += 1) {
      const button = this.buttons[index]!;
      button.setVisible(true);
      button.setLabel(picked.question.choices[index]!);
      button.setTone('normal');
      button.setEnabled(true);
    }

    this.layout();
  }

  /** Ustawia grafikę, nazwę i pasek życia bieżącego wroga. */
  private showEnemy(): void {
    const enemy = currentEnemy(this.battle);
    this.enemy.setTexture(enemyTextureKey(enemy.id));
    this.enemy.setAlpha(1);
    this.enemyName.setText(enemy.name);
    this.healthBar.setValue(this.battle.enemyHp, enemy.hp);
  }

  /**
   * Po trafieniu wróg mówi polską kwestię z `hitLinesPl`: pokazuje ją w dymku
   * nad głową i wypowiada swoim głosem (piskliwie małe potwory, grubo i wolno troll).
   * Angielskie okrzyki z `cries` zostają w danych, ale nie są już wypowiadane —
   * dymek i mowa niosą tylko polską kwestię. Mowa startuje po odgłosie trafienia,
   * a następne pytanie czeka na jej koniec (`markSpeechDone`).
   */
  private sayEnemyCry(enemy: Enemy, special: boolean, turn: number): void {
    const picked = pickEnemyHitLine(this.rng, enemy, this.lastHitLine);
    this.lastHitLine = picked;
    // Tag emocji na początku (np. "[sad]") to polecenie dla Seed-TTS, nie tekst dla dziecka.
    const line = stripAudioTags(picked);
    this.cryText = line;
    this.showCry();

    const delay = (special ? SPECIAL_SFX_MS : CORRECT_SFX_MS) + CRY_AFTER_SFX_MS;
    this.time.delayedCall(delay, () => {
      if (turn !== this.turnId) return;
      if (isMuted()) {
        this.markSpeechDone(turn);
        return;
      }

      // `started` mówi, czy iOS naprawdę zaczął czytać. Bez tego zdarzenia
      // (brak polskiego głosu, zablokowana mowa) nie ma na co czekać.
      let started = false;
      const startedSpeech = speakPolish(line, {
        pitch: enemy.voicePitch,
        rate: enemy.voiceRate,
        voice: enemy.voice,
        onStart: () => {
          started = true;
        },
        onEnd: () => this.markSpeechDone(turn),
      });
      // Gdy przeglądarka nie ma mowy, nie ma na co czekać.
      if (!startedSpeech) {
        this.markSpeechDone(turn);
        return;
      }

      this.time.delayedCall(SPEECH_START_TIMEOUT_MS, () => {
        if (!started) this.markSpeechDone(turn);
      });
      // Bezpiecznik: jeśli mowa ruszyła, ale nie zgłosi końca, i tak idziemy dalej.
      this.time.delayedCall(estimateSpeechMs(line, enemy.voiceRate), () =>
        this.markSpeechDone(turn),
      );
    });
  }

  /** Rysuje dymek przy pysku wroga, na wysokości jego głowy. */
  private showCry(): void {
    if (this.cryText === null) return;
    const anchorX = this.enemy.x - this.spriteHalf - this.layoutGap;
    const bottomY = this.enemy.y - Math.round(this.spriteHalf * 0.3);
    this.cryBubble.show(this.cryText, anchorX, bottomY, this.cryFont, this.cryMaxWidth);
  }

  private hideCry(): void {
    this.cryText = null;
    this.cryBubble.hide();
  }

  /** Rozlicza odpowiedź w `battle.ts` i pokazuje jej skutek na ekranie. */
  private answer(index: number): void {
    const question = this.question;
    if (question === null || this.answering || this.battle.status !== 'ongoing') return;
    this.answering = true;

    const enemy = currentEnemy(this.battle);
    const isCorrect = index === question.correctIndex;
    const result = answerQuestion(this.battle, question, isCorrect);
    this.battle = result.battle;

    // Nowa tura: pytanie wróci dopiero, gdy minie pauza i skończy się mowa wroga.
    const turn = this.turnId + 1;
    this.turnId = turn;
    this.turnPauseDone = false;
    this.turnSpeechDone = !isCorrect || isMuted() || !isSpeechSupported();
    this.turnAdvanced = false;

    for (const button of this.buttons) button.setEnabled(false);
    this.buttons[index]!.setTone(isCorrect ? 'correct' : 'wrong');
    if (!isCorrect) this.buttons[question.correctIndex]!.setTone('correct');

    // Po pokonaniu wroga pasek zostaje na zerze do końca pauzy — nowy wróg
    // pojawia się dopiero przy następnym pytaniu.
    this.healthBar.setValue(result.enemyDefeated ? 0 : this.battle.enemyHp, enemy.hp);
    this.hearts.setValue(this.battle.playerHp);

    if (isCorrect) {
      if (result.enemyDefeated) {
        this.feedback
          .setText(`Pokonałeś: ${enemy.name}!`)
          .setColor(FEEDBACK_GOOD);
      } else {
        this.feedback
          .setText(result.special ? 'Cios specjalny! −2 życia' : 'Dobrze!')
          .setColor(FEEDBACK_GOOD);
      }
    } else {
      const correctAnswer = question.choices[question.correctIndex]!;
      const translation = question.kind === 'gap' ? `\n${question.pl}` : '';
      this.feedback
        .setText(`Nie tym razem. Poprawnie: „${correctAnswer}”.${translation}`)
        .setColor(FEEDBACK_BAD);
    }
    this.feedback.setVisible(true);

    this.playSfx(!isCorrect ? 'wrong' : result.special || result.enemyDefeated ? 'special' : 'correct');

    if (isCorrect) {
      this.playAttack(this.hero, this.enemy, result.special);
      this.playHitEffect(result.special);
      this.sayEnemyCry(enemy, result.special, turn);
    } else {
      this.playAttack(this.enemy, this.hero, false);
    }

    this.time.delayedCall(result.pauseMs, () => {
      if (turn !== this.turnId) return;
      this.turnPauseDone = true;
      this.tryAdvanceTurn();
    });
  }

  /** Kończy turę tylko wtedy, gdy minęła pauza i mowa wroga już się skończyła. */
  private tryAdvanceTurn(): void {
    if (this.turnAdvanced || !this.turnPauseDone || !this.turnSpeechDone) return;
    if (!this.sys.isActive()) return;
    this.turnAdvanced = true;
    this.nextQuestion();
  }

  /** Zgłasza koniec mowy w danej turze; spóźnione zdarzenia starych tur są ignorowane. */
  private markSpeechDone(turn: number): void {
    if (turn !== this.turnId) return;
    this.turnSpeechDone = true;
    this.tryAdvanceTurn();
  }

  /**
   * Losuje efekt (albo dwa różne przy ciosie specjalnym), rysuje go na wrogu
   * i gra jego dźwięk. Efekty są tylko ozdobą: nie opóźniają tury, a scena
   * usuwa je przy następnym pytaniu (`hitEffects.clear()`).
   */
  private playHitEffect(special: boolean): void {
    const ids = special
      ? pickSpecialEffects(this.rng, EFFECTS.effects)
      : [pickHitEffect(this.rng, EFFECTS.effects)];
    const comicWord = ids.includes('comic') ? pickComicWord(this.rng, EFFECTS.comicWords) : '';

    this.hitEffects.play(ids, this.enemy, {
      baseScale: this.enemy.scaleX,
      headX: this.enemy.x,
      headY: this.enemy.y - this.spriteHalf - 12,
      fontSize: this.cryFont,
      comicWord,
    });

    // Dźwięki efektów grają chwilę po głównym odgłosie trafienia, żeby się nie zlewały.
    ids.forEach((id, index) => this.playSfx(id, 40 + index * 90));
  }

  /** Odgrywa krótki efekt, o ile gracz nie wyciszył dźwięku. */
  private playSfx(name: SfxName, delayMs = 0): void {
    if (isMuted()) return;

    const start = (): void => {
      if (!this.cache.audio.exists(SFX_KEYS[name])) return;
      this.sound.play(SFX_KEYS[name], { volume: SFX_VOLUME });
    };

    if (delayMs > 0) {
      this.time.delayedCall(delayMs, start);
    } else {
      start();
    }
  }

  /** Prosta animacja ciosu: podskok w stronę przeciwnika i mignięcie trafionego. */
  private playAttack(
    attacker: Phaser.GameObjects.Image,
    defender: Phaser.GameObjects.Image,
    special: boolean,
  ): void {
    this.tweens.killTweensOf(attacker);
    this.tweens.killTweensOf(defender);

    const startX = attacker.x;
    const startY = attacker.y;
    const direction = defender.x >= startX ? 1 : -1;
    const reach = special ? 34 : 22;
    const lift = special ? 26 : 18;
    const duration = special ? 140 : 110;

    this.tweens.add({
      targets: attacker,
      x: startX + direction * reach,
      y: startY - lift,
      duration,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        attacker.setPosition(startX, startY);
      },
    });

    // Trafiony na chwilę znika — widać, że cios doszedł.
    this.tweens.add({
      targets: defender,
      alpha: 0.15,
      duration: 70,
      yoyo: true,
      repeat: special ? 3 : 2,
      delay: Math.round(duration * 0.6),
      onComplete: () => {
        defender.setAlpha(1);
      },
    });
  }

  /** Koniec runy: chowamy pytanie i przyciski, pokazujemy wynik i „Jeszcze raz”. */
  private finishBattle(): void {
    const won = this.battle.status === 'won';
    const correct = this.battle.correctAnswers;

    this.playSfx(won ? 'win' : 'wrong');

    this.question = null;
    this.questionText.setVisible(false);
    this.feedback.setVisible(false);
    this.hideCry();
    this.hitEffects.clear();
    this.speaker.setVisible(false);
    for (const button of this.buttons) button.setVisible(false);

    this.endText
      .setText(`${won ? 'Wygrana!' : 'Przegrana...'}\nPoprawne odpowiedzi: ${String(correct)}`)
      .setColor(won ? FEEDBACK_GOOD : FEEDBACK_BAD)
      .setVisible(true);

    this.restartButton.setLabel('Jeszcze raz');
    this.restartButton.setTone('normal');
    this.restartButton.setVisible(true);
    this.restartButton.setEnabled(true);

    this.layout();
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

    // iPhone rysuje grę pod notchem i paskiem gestów, więc wszystkie elementy
    // muszą mieścić się w bezpiecznym obszarze (reszta urządzeń ma zera).
    const safe = readSafeAreaInsets();
    const left = margin + safe.left;
    const right = width - margin - safe.right;
    const usable = Math.max(1, right - left);

    // --- Górny rząd: serca po lewej, przyciski wymowy i wyciszenia po prawej ---
    // Oba przyciski mają dokładnie ten sam rozmiar i leżą w jednej linii,
    // wyrównanej w pionie ze sercami.
    const topInset = Math.max(16, margin) + safe.top;
    const controlSize = Phaser.Math.Clamp(Math.round(unit * 0.1), 48, 68);
    let heartsPixel = Phaser.Math.Clamp(Math.round(unit * 0.014), 3, 8);

    // Na wąskim ekranie serca muszą się zmieścić obok przycisków.
    const controlsWidth = controlSize * 2 + gap;
    while (
      heartsPixel > 3 &&
      this.hearts.widthFor(heartsPixel) > usable - controlsWidth - gap
    ) {
      heartsPixel -= 1;
    }

    const heartsHeight = this.hearts.heightFor(heartsPixel);
    const topBandHeight = Math.max(heartsHeight, controlSize);
    const bandCenterY = topInset + Math.round(topBandHeight / 2);

    this.hearts.setRect(left, bandCenterY - Math.round(heartsHeight / 2), heartsPixel);

    const rightEdge = right;
    this.muteButton.setRect(
      rightEdge - Math.round(controlSize / 2),
      bandCenterY,
      controlSize,
      controlSize,
    );
    this.speaker.setRect(
      rightEdge - controlSize - gap - Math.round(controlSize / 2),
      bandCenterY,
      controlSize,
      controlSize,
    );

    // --- Pytanie (pod górnym rzędem serc i przycisków) ---
    const spoken = this.spokenText();
    const questionWidth = usable;
    let questionFont = Phaser.Math.Clamp(Math.round(unit * 0.058), 22, 54);
    const minQuestionFont = Math.max(16, Math.round(questionFont * 0.6));
    const maxQuestionLines = 2;

    // Margines wewnętrzny rośnie razem z czcionką: Phaser liczy wysokość płótna tekstu
    // z metryk liter, więc bez niego podkreślniki i góra wersalików bywają obcinane.
    const applyQuestionFont = (): void => {
      this.questionText
        .setFontSize(questionFont)
        .setWordWrapWidth(questionWidth)
        .setPadding(Math.max(3, Math.round(questionFont * 0.12)));
    };

    applyQuestionFont();
    // Długie zdanie zwęża czcionkę pytania do dwóch linii, zamiast odbierać
    // miejsce wrogowi — sprite'y mają zostać duże.
    while (
      questionFont > minQuestionFont &&
      this.questionText.getWrappedText().length > maxQuestionLines
    ) {
      questionFont = Math.max(minQuestionFont, questionFont - 2);
      applyQuestionFont();
    }

    const questionTop = topInset + topBandHeight + Math.round(gap * 0.6);

    this.questionText.setPosition(Math.round(left + usable / 2), questionTop);

    const contentBottom = Math.round(this.questionText.getBounds().bottom);

    this.speaker.setVisible(spoken !== null && this.battle.status === 'ongoing');

    // --- Cztery duże przyciski odpowiedzi (siatka 2×2) ---
    const answerGap = Math.max(10, Math.round(unit * 0.025));
    const gridWidth = Math.min(usable, landscape ? 820 : 640);
    const cellWidth = Math.round((gridWidth - answerGap) / 2);
    const cellHeight = Math.max(
      56,
      Math.min(Math.round(height * 0.16), 120, Math.round(cellWidth * 0.42)),
    );
    const gridLeft = Math.round(left + (usable - gridWidth) / 2);
    const gridTop = height - safe.bottom - margin - (cellHeight * 2 + answerGap);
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
      .setWordWrapWidth(usable)
      .setPosition(Math.round(left + usable / 2), gridTop - gap);
    const feedbackReserve = Math.round(feedbackFont * 2.6);

    // --- Bohater i wróg między pytaniem a odpowiedziami ---
    // Układ od góry: nazwa wroga, pasek życia, dopiero pod nimi sprite. Cały blok
    // liczymy od dolnej krawędzi pytania, więc długie zdanie zawinięte na iPhonie
    // nie wchodzi już na nazwę ani na pasek życia.
    const charTop = contentBottom + gap * 2;
    const charBottom = gridTop - gap - feedbackReserve;

    const barWidth = Math.round(Math.min(unit * 0.36, 240));
    const barHeight = Phaser.Math.Clamp(Math.round(unit * 0.03), 16, 26);
    const nameFont = Phaser.Math.Clamp(Math.round(unit * 0.032), 14, 24);

    const nameHeight = Math.round(nameFont * 1.25);
    const labelHeight = nameHeight + Math.round(gap * 0.3) + barHeight;
    const spriteSpace = Math.max(
      2 * TILE_SIZE,
      charBottom - charTop - labelHeight - gap,
    );

    // Tylko całkowita wielokrotność kafelka — ułamkowa skala psuje pixel-art.
    const spriteScale = Math.max(
      2,
      Math.floor(Math.min(spriteSpace, unit * 0.32) / TILE_SIZE),
    );
    const spriteSize = TILE_SIZE * spriteScale;
    const halfSprite = spriteSize / 2;

    // Cały blok (nazwa + pasek + sprite) wyśrodkowany w pasie między pytaniem a odpowiedziami.
    const blockHeight = labelHeight + gap + spriteSize;
    const blockTop = Math.round(
      charTop + Math.max(0, (charBottom - charTop - blockHeight) / 2),
    );
    const nameBottom = blockTop + nameHeight;
    const barY = nameBottom + Math.round(gap * 0.3);
    const spriteTop = barY + barHeight + gap;
    const centerY = Math.round(spriteTop + halfSprite);
    const heroX = Math.round(left + usable * (landscape ? 0.24 : 0.26));
    const enemyX = Math.round(left + usable * (landscape ? 0.76 : 0.74));

    this.hero.setScale(spriteScale).setPosition(heroX, centerY);
    this.enemy.setScale(spriteScale).setPosition(enemyX, centerY);

    // --- Pasek życia pod nazwą, nad wrogiem ---
    const barX = Phaser.Math.Clamp(
      enemyX - Math.round(barWidth / 2),
      left,
      Math.max(left, right - barWidth),
    );

    this.enemyName
      .setFontSize(nameFont)
      .setPosition(barX + Math.round(barWidth / 2), nameBottom);
    this.healthBar.setRect(barX, barY, barWidth, barHeight);

    // --- Dymek okrzyku: przy głowie wroga, rośnie w lewo, żeby nie zasłaniać paska ---
    this.spriteHalf = halfSprite;
    this.layoutGap = gap;
    this.cryFont = Phaser.Math.Clamp(Math.round(unit * 0.026), 13, 22);
    this.cryMaxWidth = Math.round(Math.min(unit * 0.42, usable - 24));
    if (this.cryText !== null) this.showCry();

    // --- Napis kończący runę i przycisk „Jeszcze raz” ---
    this.endText
      .setFontSize(Phaser.Math.Clamp(Math.round(unit * 0.07), 24, 56))
      .setWordWrapWidth(usable)
      .setPosition(Math.round(left + usable / 2), Math.round(height * 0.42));

    const restartWidth = Math.round(Math.min(usable, 360));
    const restartHeight = Math.max(64, Math.round(unit * 0.11));
    this.restartButton.setRect(
      Math.round(left + usable / 2),
      Math.round(height * 0.62),
      restartWidth,
      restartHeight,
      Phaser.Math.Clamp(Math.round(unit * 0.045), 18, 32),
    );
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
