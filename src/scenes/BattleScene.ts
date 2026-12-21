import Phaser from 'phaser';
import rawDeck from '../data/deck.json';
import rawEffects from '../data/effects.json';
import rawEnemies from '../data/enemies.json';
import rawWords from '../data/words.json';
import {
  HERO_TEXTURE,
  enemyTextureKey,
  voiceAudioKey,
  voiceFileUrl,
  voiceManifestUrl,
} from '../systems/assets';
import { beginTurn, createBattle, currentEnemy, playCard } from '../systems/battle';
import type { BattleState } from '../systems/battle';
import {
  HAND_LIMIT,
  HAND_SIZE,
  addCard,
  createDeck,
  deckLists,
  discardFromHand,
  discardHand,
  drawCards,
  pickRewardCards,
  playFromHand,
} from '../systems/deck';
import type { DeckState, HandCard } from '../systems/deck';
import { recordAnswer } from '../systems/difficulty';
import type { WordProgressMap } from '../systems/difficulty';
import { parseEnemies } from '../systems/enemies';
import {
  parseEffects,
  pickComicWord,
  pickHitEffect,
  pickSpecialEffects,
} from '../systems/effects';
import { questionById } from '../systems/questions';
import type { Question } from '../systems/questions';
import { createRng } from '../systems/rng';
import type { Rng } from '../systems/rng';
import { loadSave, updateRecords, writeSave } from '../systems/save';
import type { SaveData } from '../systems/save';
import { createTable, recordPlay, resetTurn } from '../systems/table';
import type { TableState } from '../systems/table';
import type { BattleSummary } from '../systems/summary';
import {
  cancelSpeech,
  estimateSpeechMs,
  isSpeechSupported,
  speakEnglish,
  speakPolish,
} from '../systems/speech';
import { areEnemyBubblesEnabled } from '../systems/settings';
import { SFX_KEYS, SFX_VOLUME, isMuted, toggleMuted } from '../systems/sfx';
import type { SfxName } from '../systems/sfx';
import { text } from '../systems/texts';
import type {
  DeckCard,
  DeckData,
  EnemiesData,
  EffectsData,
  Enemy,
  Word,
  WordsData,
} from '../systems/types';
import {
  buildEnemyVoiceLines,
  emptyVoiceManifest,
  getVoiceManifest,
  pickVoiceLine,
  voiceFileFor,
} from '../systems/voices';
import type { EnemyVoiceLine, VoiceManifest } from '../systems/voices';
import { HealthBar } from '../ui/healthBar';
import { Hearts } from '../ui/hearts';
import { HitEffectPlayer } from '../ui/hitEffects';
import { CardView } from '../ui/cardView';
import type { CardFace } from '../ui/cardView';
import { CardMiniature } from '../ui/cardMiniature';
import { DeckOverlay } from '../ui/deckOverlay';
import { factionColor } from '../ui/factions';
import { spawnFloatingText } from '../ui/floatingText';
import { HintBubble } from '../ui/hintBubble';
import { paintMutedIcon, paintPronounceIcon, paintSpeakerIcon } from '../ui/icons';
import { PixelButton } from '../ui/pixelButton';
import { readSafeAreaInsets } from '../ui/safeArea';
import { SpeechBubble } from '../ui/speechBubble';

const wordsData = rawWords as unknown as WordsData;
const ENEMIES = parseEnemies(rawEnemies as unknown as EnemiesData);
const EFFECTS = parseEffects(rawEffects as unknown as EffectsData);
const DECK_DATA = rawDeck as unknown as DeckData;
const CARDS = DECK_DATA.cards;
const STARTING_DECK = DECK_DATA.startingDeck;

/** Słowa do kart: rozdział 3 podręcznika; powtórki pilnuje difficulty.ts. */
const CARD_WORDS = wordsData.words.filter((word) => word.unit === 3);
const WORDS_BY_ID = new Map<string, Word>(CARD_WORDS.map((word) => [word.id, word]));

const BACKGROUND = 0x14121f;
const FONT = '"Courier New", "Lucida Console", monospace';
const QUESTION_COLOR = '#ffffff';
const ENEMY_NAME_COLOR = '#ffd166';
const FEEDBACK_GOOD = '#8ef0b0';
const FEEDBACK_BAD = '#ffb3c0';
const FEEDBACK_CRIT = '#ffd166';
const STATUS_COLOR = '#c9c2ff';

/** Bok kafelka Kenney — grafiki bohatera i wrogów mają 16×16 pikseli. */
const TILE_SIZE = 16;

/** Najwięcej kart zagranych w jednej turze (miniatury na stole). */
const MAX_TABLE_CARDS = 8;

/** Czas trwania odgłosów trafienia (ms) — głos wroga startuje dopiero po nich. */
const CORRECT_SFX_MS = 190;
const SPECIAL_SFX_MS = 325;
/** Chwila ciszy po odgłosie, żeby mowa nie zaczynała się w jego ostatniej nutce. */
const CRY_AFTER_SFX_MS = 30;

/**
 * Bezpiecznik dla mowy (ms): ile czekamy na sygnał, że mowa naprawdę ruszyła.
 * Na iOS bez polskiego głosu `speak()` kończy się ciszą i nie wysyła zdarzeń,
 * więc po tym czasie pokazujemy następną kartę, zamiast czekać bez końca.
 */
const SPEECH_START_TIMEOUT_MS = 1200;

/**
 * Ile czekamy na pobranie i zdekodowanie nagrania głosu, zanim wrócimy
 * do mowy przeglądarki. Bez tego wolna sieć zawiesiłaby turę.
 */
const VOICE_LOAD_TIMEOUT_MS = 4000;

/** Co teraz robi ekran: pokazuje rękę, czeka na odpowiedź, daje nagrodę albo kończy runę. */
type BattleMode = 'hand' | 'answer' | 'reward' | 'end';

/**
 * Walka: bohater po lewej, wróg z paskiem życia po prawej, serca gracza w lewym
 * górnym rogu, karty akcji na dole i cztery odpowiedzi po dotknięciu karty.
 *
 * Cała logika walki (obrażenia, combo, tarcza, talia) jest w `systems/`.
 * Ta scena tylko woła tamte funkcje, rysuje wynik i odgrywa animacje.
 */
export class BattleScene extends Phaser.Scene {
  private rng!: Rng;
  private battle!: BattleState;
  private deck!: DeckState;
  private save!: SaveData;
  private progress: WordProgressMap = {};
  private question: Question | null = null;
  private activeCard: HandCard | null = null;
  private answering = false;
  private mode: BattleMode = 'hand';
  private questionShownAt = 0;
  private runStartedAt = 0;
  private rewardCards: readonly DeckCard[] = [];
  private rewardPicked = false;
  /** Czy po zakończeniu pauzy pokazać wybór karty (wróg pokonany, runa trwa). */
  private pendingReward = false;

  private hero!: Phaser.GameObjects.Image;
  private enemy!: Phaser.GameObjects.Image;
  private enemyName!: Phaser.GameObjects.Text;
  private healthBar!: HealthBar;
  private hearts!: Hearts;
  private questionText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private feedback!: Phaser.GameObjects.Text;
  private endText!: Phaser.GameObjects.Text;
  private cryBubble!: SpeechBubble;
  /** Animacje śmiesznych efektów po trafieniu (naleśnik, gwiazdki, dymek, odlot). */
  private hitEffects!: HitEffectPlayer;
  /** Ostatni okrzyk wroga — trzymany, żeby dymek przetrwał obrót ekranu. */
  private cryText: string | null = null;
  /** Klucz ostatniej kwestii — żeby wróg nie powtórzył jej dwa razy z rzędu. */
  private lastVoiceKey: string | null = null;
  /** Nagranie, które właśnie gra (żeby wyciszenie mogło je uciąć). */
  private activeVoice: Phaser.Sound.BaseSound | null = null;
  /** Manifest nagrań po pobraniu w tle; `null`, dopóki jeszcze go nie ma. */
  private voiceManifest: VoiceManifest | null = null;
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
  private answerButtons: PixelButton[] = [];
  private cardViews: CardView[] = [];
  /** Miniatury kart zagranych w tej turze. */
  private miniatures: CardMiniature[] = [];
  private table!: TableState;
  private turnText!: Phaser.GameObjects.Text;
  private deckButton!: PixelButton;
  private deckOverlay!: DeckOverlay;
  /** Podsumowanie walki pokazywane na ekranie nagrody. */
  private pendingSummary: BattleSummary | null = null;
  private turnEnding = false;
  /** Indeks i pozycja karty, którą gracz właśnie wybrał (dla animacji przelotu). */
  private activeCardIndex = 0;
  private activeCardSource = { x: 0, y: 0 };
  /** Miejsce dolnego panelu i rzędu miniatur, liczone w `layout()`. */
  private panelTop = 0;
  private tableRowY = 0;
  private tableCenterX = 0;
  private tableMaxWidth = 0;
  /** Dymek pierwszej nauki (3 strzałki) i dymek po przytrzymaniu karty. */
  private tutorialHint!: HintBubble;
  private cardTip!: HintBubble;
  private tutorialTimers: Phaser.Time.TimerEvent[] = [];
  private tutorialStep = -1;
  private tutorialActive = false;
  /** Karta, do której wskazują pierwsze podpowiedzi (taka z mieczem i sojusznikiem). */
  private tutorialCardIndex = 0;
  /** Czy podpowiedzi były już pokazane w tej sesji (żeby nie wracały po każdej ręce). */
  private tutorialShown = false;
  private cardTipTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('Battle');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    this.answering = false;
    this.mode = 'hand';
    this.question = null;
    this.activeCard = null;
    this.rewardCards = [];
    this.rewardPicked = false;
    this.pendingReward = false;
    this.tutorialTimers = [];
    this.tutorialStep = -1;
    this.tutorialActive = false;
    this.tutorialShown = false;
    this.tutorialCardIndex = 0;
    this.cardTipTimer = null;
    this.table = createTable();
    this.pendingSummary = null;
    this.turnEnding = false;
    this.activeCardIndex = 0;
    this.activeCardSource = { x: 0, y: 0 };
    this.panelTop = 0;

    // Filtr „nearest” = piksele zostają kwadratowe, bez wygładzania krawędzi.
    for (const key of [HERO_TEXTURE, ...ENEMIES.map((enemy) => enemyTextureKey(enemy.id))]) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }

    this.rng = createRng(readSeed());
    this.save = loadSave();
    this.progress = this.save.words;
    this.battle = createBattle({ enemies: ENEMIES });
    this.deck = createDeck(CARDS, STARTING_DECK, this.rng);
    this.runStartedAt = this.time.now;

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
    this.lastVoiceKey = null;
    this.activeVoice = null;
    this.voiceManifest = null;
    this.hitEffects = new HitEffectPlayer(this);

    // Manifest nagrań pobieramy w tle, żeby start walki nie czekał na pliki
    // głosów. Same MP3 wchodzą dopiero przy pierwszym odtworzeniu.
    void getVoiceManifest(voiceManifestUrl()).then((manifest) => {
      this.voiceManifest = manifest;
    });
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

    // Combo i tarcza — jedna linia pod sercami, żeby nie zabierać miejsca kartom.
    this.statusText = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '16px',
        color: STATUS_COLOR,
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setPadding(2);

    // Licznik bieżącej tury: obrażenia i tarcza zdobyte od początku tury.
    this.turnText = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#ffd166',
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setVisible(false);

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

    this.answerButtons = [0, 1, 2, 3].map(
      (index) =>
        new PixelButton(this, {
          label: '',
          onClick: () => this.answer(index),
        }),
    );

    // Karty w ręce i karty do wyboru po walce korzystają z tych samych widoków.
    // Tyle widoków, ile pozwala limit ręki — karta bez widoku byłaby niewidoczna.
    this.cardViews = Array.from({ length: HAND_LIMIT }, (_unused, index) => {
      return new CardView(this, {
        onPlay: () => this.onCardButton(index),
        onLongPress: () => this.showCardHint(index),
      });
    });
    this.miniatures = Array.from({ length: MAX_TABLE_CARDS }, () => new CardMiniature(this));
    this.tutorialHint = new HintBubble(this);
    this.cardTip = new HintBubble(this);

    this.speaker = new PixelButton(this, {
      icon: paintPronounceIcon,
      onClick: () => {
        const spoken = this.spokenText();
        if (spoken !== null) speakEnglish(spoken);
      },
    });

    this.deckButton = new PixelButton(this, {
      label: text('battle.deckButton'),
      onClick: () => this.openDeck(),
    });

    this.deckOverlay = new DeckOverlay(this);

    this.restartButton = new PixelButton(this, {
      label: text('battle.restart'),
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
        // Wyciszenie dotyczy też głosów: ucina nagranie i mowę w połowie.
        if (muted) this.hushVoices();
      },
    });

    this.startTurn();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.tweens.killAll();
      this.hitEffects.clear();
      if (this.activeVoice !== null) {
        this.activeVoice.stop();
        this.activeVoice = null;
      }
      cancelSpeech();
    });
  }

  /** Nowa tura: czyści frakcje z poprzedniej tury i dobiera 3 karty. */
  private startTurn(): void {
    if (this.battle.status !== 'ongoing') {
      this.finishBattle();
      return;
    }

    this.pendingReward = false;
    this.turnEnding = false;
    this.pendingSummary = null;
    this.battle = beginTurn(this.battle);
    this.table = resetTurn(this.table);
    this.hideMiniatures();
    this.updateTurnText();
    const result = drawCards(this.deck, HAND_SIZE, this.rng, {
      words: CARD_WORDS,
      progress: this.progress,
    });
    this.deck = result.deck;
    this.showHand();
  }

  /** Pokazuje rękę kart i czeka, aż gracz dotknie jednej z nich. */
  private showHand(): void {
    this.mode = 'hand';
    this.answering = false;
    this.question = null;
    this.activeCard = null;
    this.hideAnswerButtons();
    this.hideCry();
    this.hideCardTip();
    this.hitEffects.clear();
    this.feedback.setVisible(false);
    this.questionText
      .setText(text('battle.playHint'))
      .setColor(QUESTION_COLOR)
      .setVisible(true);
    this.deckButton.setVisible(true);
    this.deckButton.setEnabled(true);
    this.showEnemy();
    this.renderHand();
    this.updateStatus();
    this.updateTurnText();
    this.layout();
    this.maybeStartTutorial();
  }

  /** Chowa rękę i pokazuje cztery odpowiedzi na słówko wybranej karty. */
  private showQuestion(question: Question, handCard: HandCard): void {
    this.mode = 'answer';
    this.answering = false;
    this.question = question;
    this.activeCard = handCard;
    this.questionShownAt = this.time.now;
    const source = this.cardViews[this.activeCardIndex];
    this.activeCardSource = source === undefined
      ? { x: this.scale.width / 2, y: this.scale.height }
      : { x: source.root.x, y: source.root.y };
    this.cancelTutorial();
    this.hideCardTip();
    this.deckOverlay.hide();
    this.hideCards();
    this.feedback.setVisible(false);
    this.questionText
      .setText(question.prompt)
      .setColor(QUESTION_COLOR)
      .setVisible(true);

    for (let index = 0; index < this.answerButtons.length; index += 1) {
      const button = this.answerButtons[index]!;
      button.setVisible(true);
      button.setLabel(question.choices[index]!);
      button.setTone('normal');
      button.setEnabled(true);
    }

    this.updateStatus();
    this.layout();
  }

  /** Ustawia grafikę, nazwę i pasek życia bieżącego wroga. */
  private showEnemy(): void {
    const enemy = currentEnemy(this.battle);
    this.enemy.setTexture(enemyTextureKey(enemy.id));
    this.enemy.setAlpha(1);
    this.enemy.setVisible(true);
    this.enemyName.setText(enemy.name);
    this.enemyName.setVisible(true);
    this.healthBar.setValue(this.battle.enemyHp, enemy.hp);
    this.healthBar.setVisible(true);
  }

  /** Rysuje karty z ręki (polskie słowo na środku, nazwa u góry). */
  private renderHand(): void {
    const faces: CardFace[] = this.deck.hand.map((handCard) => {
      const word = WORDS_BY_ID.get(handCard.wordId);
      return {
        card: handCard.card,
        headline: word === undefined ? handCard.wordId : word.pl,
        caption: handCard.card.name,
      };
    });

    this.renderCards(faces, (card) =>
      this.battle.playedFactions.includes(card.faction),
    );
  }

  /** Karty nagrody: na środku nazwa karty, u góry nazwa drużyny. */
  private renderReward(): void {
    const faces: CardFace[] = this.rewardCards.map((card) => ({
      card,
      headline: card.name,
      caption: text(`faction.${card.faction}`),
    }));

    this.renderCards(faces, () => false);
  }

  private renderCards(
    faces: readonly CardFace[],
    isAllyActive: (card: DeckCard) => boolean,
  ): void {
    for (let index = 0; index < this.cardViews.length; index += 1) {
      const view = this.cardViews[index]!;
      const face = faces[index];
      if (face === undefined) {
        view.setVisible(false);
        continue;
      }

      view.setFace(face);
      view.setAllyActive(isAllyActive(face.card));
      view.setVisible(true);
      view.setEnabled(true);
    }
  }

  private hideCards(): void {
    for (const view of this.cardViews) view.setVisible(false);
  }

  /** Przytrzymanie karty: jeden krótki dymek z wyjaśnieniem. */
  private showCardHint(index: number): void {
    const card =
      this.mode === 'reward'
        ? this.rewardCards[index]
        : this.deck.hand[index]?.card;
    const view = this.cardViews[index];
    if (card === undefined || view === undefined || !view.isVisible()) return;

    this.cancelTutorial();
    this.hideCardTip();
    const unit = Math.min(this.scale.width, this.scale.height);
    const fontSize = Phaser.Math.Clamp(Math.round(unit * 0.03), 13, 20);
    const maxWidth = Math.min(this.scale.width * 0.8, 420);
    const anchor = view.getAnchor('word');

    this.cardTip.show(
      text(`card.hint.${card.id}`),
      anchor.x,
      anchor.y,
      view.getTop() - 10,
      fontSize,
      maxWidth,
    );
    this.cardTipTimer = this.time.delayedCall(3000, () => this.hideCardTip());
  }

  private hideCardTip(): void {
    if (this.cardTipTimer !== null) {
      this.cardTipTimer.remove(false);
      this.cardTipTimer = null;
    }
    this.cardTip.hide();
  }

  /** Dokłada miniaturę zagranej karty i aktualizuje licznik tury. */
  private addPlayedCard(
    card: DeckCard,
    allyBonus: boolean,
    source: { x: number; y: number },
    result: ReturnType<typeof playCard>,
  ): number {
    const index = this.table.played.length;
    this.table = recordPlay(this.table, card, allyBonus, result.damage, result.shieldGained);

    const mini = this.miniatures[index];
    if (mini !== undefined) {
      mini.setCard(card, allyBonus);
      mini.setVisible(true);
      mini.root.setPosition(source.x, source.y);
      mini.root.setScale(0.6);
      mini.root.setAlpha(1);
    }

    this.updateTurnText();
    this.layoutTable(true);
    return index;
  }

  /** Wylatujące napisy: obrażenia nad wrogiem, efekty przy bohaterze i ręce. */
  private showCardPopups(
    result: ReturnType<typeof playCard>,
    card: DeckCard,
    miniIndex: number,
  ): void {
    const unit = Math.min(this.scale.width, this.scale.height);
    const fontSize = Phaser.Math.Clamp(Math.round(unit * 0.032), 15, 26);

    if (result.damage > 0) {
      spawnFloatingText(this, {
        x: this.enemy.x,
        y: this.enemy.y - this.spriteHalf - 16,
        label: text('battle.popupDamage', { n: result.damage }),
        color: '#ffd166',
        fontSize: fontSize + 4,
      });
    }

    if (result.shieldGained > 0) {
      spawnFloatingText(this, {
        x: this.hero.x - 24,
        y: this.hero.y - this.spriteHalf - 6,
        label: text('battle.popupShield', { n: result.shieldGained }),
        color: '#aad4ff',
        fontSize,
        delayMs: 80,
      });
    }

    if (result.healed > 0) {
      spawnFloatingText(this, {
        x: this.hero.x + 24,
        y: this.hero.y - this.spriteHalf - 6,
        label: text('battle.popupHeart', { n: result.healed }),
        color: '#ff9fb0',
        fontSize,
        delayMs: 120,
      });
    }

    if (result.drawCount > 0) {
      spawnFloatingText(this, {
        x: this.scale.width / 2,
        y: this.panelTop - 12,
        label: text('battle.popupDraw', { n: result.drawCount }),
        color: '#c9c2ff',
        fontSize,
        delayMs: 160,
      });
    }

    if (result.allyBonus && card.ally !== null) {
      const mini = this.miniatures[miniIndex];
      spawnFloatingText(this, {
        x: mini?.root.x ?? this.scale.width / 2,
        y: (mini?.root.y ?? this.tableRowY) - 34,
        label: text('battle.popupAlly', { n: card.ally.value }),
        color: factionColor(card.faction),
        fontSize,
        delayMs: 60,
      });
    }
  }

  /** Ustawia miniatury w rzędzie między bohaterem a wrogiem. */
  private layoutTable(animate: boolean): void {
    const count = this.table.played.length;
    if (count === 0) {
      this.hideMiniatures();
      return;
    }

    const unit = Math.min(this.scale.width, this.scale.height);
    const gap = Phaser.Math.Clamp(Math.round(unit * 0.012), 6, 12);
    const maxRowWidth = Math.min(this.tableMaxWidth, 760);
    const baseWidth = Phaser.Math.Clamp(Math.round(unit * 0.11), 68, 110);
    const fitWidth = Math.floor((maxRowWidth - gap * (count - 1)) / count);
    const width = Math.max(42, Math.min(baseWidth, fitWidth));
    const height = Math.max(30, Math.round(width * 0.8));
    const totalWidth = count * width + (count - 1) * gap;
    const startX = this.tableCenterX - totalWidth / 2 + width / 2;

    for (let index = 0; index < this.miniatures.length; index += 1) {
      const mini = this.miniatures[index]!;
      if (index >= count) {
        mini.setVisible(false);
        continue;
      }

      const played = this.table.played[index]!;
      const slotX = startX + index * (width + gap);
      const fromX = mini.root.x;
      const fromY = mini.root.y;
      const wasVisible = mini.isVisible();

      mini.setCard(played.card, played.allyBonus);
      mini.setRect(slotX, this.tableRowY, width, height);

      if (animate && wasVisible) {
        this.tweens.killTweensOf(mini.root);
        mini.root.setPosition(fromX, fromY);
        this.tweens.add({
          targets: mini.root,
          x: slotX,
          y: this.tableRowY,
          scale: { from: mini.root.scaleX, to: 1 },
          duration: 260,
          ease: 'Quad.easeOut',
        });
      } else {
        mini.root.setScale(1);
      }
    }
  }

  private hideMiniatures(): void {
    for (const mini of this.miniatures) {
      this.tweens.killTweensOf(mini.root);
      mini.setVisible(false);
      mini.root.setScale(1).setAlpha(1);
    }
  }

  /** Licznik „Ta tura: obrażenia…, tarcza…” nad stołem. */
  private updateTurnText(): void {
    const visible = this.table.played.length > 0 && this.mode !== 'end';
    this.turnText
      .setText(
        text('battle.turnStats', {
          damage: this.table.stats.damage,
          shield: this.table.stats.shield,
        }),
      )
      .setVisible(visible);
  }

  /** Koniec tury: miniatury zjeżdżają na stos odrzuconych, potem nowa ręka. */
  private finishTurn(): void {
    if (this.turnEnding) return;
    this.turnEnding = true;

    const playing = this.miniatures.filter((mini) => mini.isVisible());
    if (playing.length === 0) {
      this.table = resetTurn(this.table);
      this.updateTurnText();
      this.startTurn();
      return;
    }

    const targetX = this.deckButton.root.x;
    const targetY = this.deckButton.root.y;
    for (const mini of playing) {
      this.tweens.killTweensOf(mini.root);
      this.tweens.add({
        targets: mini.root,
        x: targetX,
        y: targetY,
        scale: 0.35,
        alpha: 0.2,
        duration: 300,
        ease: 'Quad.easeIn',
      });
    }

    this.time.delayedCall(320, () => {
      if (!this.sys.isActive()) return;
      this.hideMiniatures();
      this.table = resetTurn(this.table);
      this.updateTurnText();
      this.turnEnding = false;
      this.startTurn();
    });
  }

  /** Okienko „Talia” z trzema listami kart. */
  private openDeck(): void {
    if (this.mode !== 'hand' || this.deckOverlay.isOpen()) return;
    this.cancelTutorial();
    this.hideCardTip();
    this.deckOverlay.show(deckLists(this.deck));
  }

  /**
   * Pierwsze trzy podpowiedzi w pierwszej walce pierwszej runy.
   * Pokazują się po kolei, każda ze strzałką do innego miejsca na karcie.
   */
  private maybeStartTutorial(): void {
    if (this.tutorialShown || this.save.tutorialSeen || this.battle.enemyIndex !== 0) {
      return;
    }
    this.tutorialShown = true;
    this.tutorialActive = true;
    this.tutorialCardIndex = this.pickTutorialCard();
    this.showTutorialStep(0);
  }

  /** Wybiera kartę z mieczem i sojusznikiem, żeby strzałki wskazywały na istniejące ikony. */
  private pickTutorialCard(): number {
    const withDamageAndAlly = this.deck.hand.findIndex(
      (handCard) =>
        handCard.card.ally !== null &&
        handCard.card.damage +
          (handCard.card.effect?.type === 'damage' ? handCard.card.effect.value : 0) >
          0,
    );
    if (withDamageAndAlly >= 0) return withDamageAndAlly;

    const withDamage = this.deck.hand.findIndex(
      (handCard) =>
        handCard.card.damage +
          (handCard.card.effect?.type === 'damage' ? handCard.card.effect.value : 0) >
        0,
    );
    return withDamage >= 0 ? withDamage : 0;
  }

  private showTutorialStep(step: number): void {
    if (!this.tutorialActive) return;
    this.tutorialStep = step;
    this.refreshTutorialHint();

    this.tutorialTimers.push(
      this.time.delayedCall(4000, () => {
        if (!this.tutorialActive || this.tutorialStep !== step) return;
        if (step < 2) {
          this.showTutorialStep(step + 1);
        } else {
          this.tutorialHint.hide();
          this.tutorialActive = false;
          this.tutorialStep = -1;
        }
      }),
    );
  }

  private refreshTutorialHint(): void {
    if (!this.tutorialActive || this.tutorialStep < 0) return;

    const view = this.cardViews[this.tutorialCardIndex];
    if (view === undefined || !view.isVisible()) {
      this.cancelTutorial();
      return;
    }

    const kinds = ['word', 'damage', 'ally'] as const;
    const keys = ['tutorial.card', 'tutorial.damage', 'tutorial.ally'] as const;
    const kind = kinds[this.tutorialStep];
    const key = keys[this.tutorialStep];
    if (kind === undefined || key === undefined) return;

    const anchor = view.getAnchor(kind);
    const unit = Math.min(this.scale.width, this.scale.height);
    const fontSize = Phaser.Math.Clamp(Math.round(unit * 0.03), 13, 20);
    const maxWidth = Math.min(this.scale.width * 0.8, 420);
    this.tutorialHint.show(
      text(key),
      anchor.x,
      anchor.y,
      view.getTop() - 10,
      fontSize,
      maxWidth,
    );
  }

  private cancelTutorial(): void {
    for (const timer of this.tutorialTimers) timer.remove(false);
    this.tutorialTimers = [];
    this.tutorialActive = false;
    this.tutorialStep = -1;
    this.tutorialHint.hide();
  }

  /** Zapisuje, że dziecko widziało podpowiedzi (żeby nie wracały w kolejnych runach). */
  private markTutorialSeen(): void {
    if (this.save.tutorialSeen) return;
    this.save = { ...this.save, tutorialSeen: true };
    this.persistSave();
  }

  /** Zapisuje zapis z bieżącym postępem słówek. */
  private persistSave(): void {
    this.save = { ...this.save, words: this.progress };
    writeSave(this.save);
  }

  private hideAnswerButtons(): void {
    for (const button of this.answerButtons) button.setVisible(false);
  }

  /** Dotknięcie karty: w walce zagrywa kartę, po walce bierze nagrodę. */
  private onCardButton(index: number): void {
    if (this.mode === 'reward') {
      this.pickReward(index);
      return;
    }
    if (this.mode !== 'hand' || this.answering) return;

    const handCard = this.deck.hand[index];
    if (handCard === undefined) return;
    this.activeCardIndex = index;

    const question = questionById(
      this.rng,
      { words: CARD_WORDS, sentences: [] },
      handCard.wordId,
      handCard.kind,
    );
    if (question === null) {
      // Słowo zniknęło z danych — karta przepada, ale gra idzie dalej.
      this.deck = discardFromHand(this.deck, handCard.uid);
      this.afterCard();
      return;
    }

    this.showQuestion(question, handCard);
  }

  /** Rozlicza odpowiedź: obrażenia, efekty karty, tarczę i serię. */
  private answer(index: number): void {
    const question = this.question;
    const handCard = this.activeCard;
    if (
      question === null ||
      handCard === null ||
      this.answering ||
      this.mode !== 'answer' ||
      this.battle.status !== 'ongoing'
    ) {
      return;
    }
    this.answering = true;

    const enemy = currentEnemy(this.battle);
    const isCorrect = index === question.correctIndex;
    const answerMs = this.time.now - this.questionShownAt;
    const result = playCard(this.battle, {
      card: handCard.card,
      correct: isCorrect,
      answerMs,
    });
    this.battle = result.battle;
    this.progress = recordAnswer(this.progress, handCard.wordId, isCorrect);

    // Karta schodzi z ręki, a efekt „dobierz” od razu dokłada karty do ręki.
    // Limit ręki, tasowanie odrzuconych i pilnowanie kart siedzą w systems/deck.ts.
    const played = playFromHand(
      this.deck,
      handCard.uid,
      isCorrect ? result.drawCount : 0,
      this.rng,
      { words: CARD_WORDS, progress: this.progress },
    );
    this.deck = played.deck;

    this.pendingReward = result.enemyDefeated && result.status === 'ongoing';
    if (result.enemyDefeated) {
      this.pendingSummary = result.summary;
      // Pierwsza walka pierwszej runy: po pokonaniu wroga podpowiedzi nie wrócą.
      if (!this.save.tutorialSeen) this.markTutorialSeen();
    }

    if (isCorrect) {
      const miniIndex = this.addPlayedCard(
        handCard.card,
        result.allyBonus,
        this.activeCardSource,
        result,
      );
      this.showCardPopups(result, handCard.card, miniIndex);
    }
    this.updateTurnText();

    // Nowa tura: karty wrócą dopiero, gdy minie pauza i skończy się mowa wroga.
    const turn = this.turnId + 1;
    this.turnId = turn;
    this.turnPauseDone = false;
    this.turnSpeechDone = !isCorrect || isMuted();
    this.turnAdvanced = false;

    for (const button of this.answerButtons) button.setEnabled(false);
    this.answerButtons[index]!.setTone(isCorrect ? 'correct' : 'wrong');
    if (!isCorrect) this.answerButtons[question.correctIndex]!.setTone('correct');

    // Po pokonaniu wroga pasek zostaje na zerze do końca pauzy — nowy wróg
    // pojawia się dopiero przy następnej ręce.
    this.healthBar.setValue(result.enemyDefeated ? 0 : this.battle.enemyHp, enemy.hp);
    this.hearts.setValue(this.battle.playerHp);

    this.showAnswerFeedback(result, question, enemy, isCorrect);
    this.updateStatus();

    this.playSfx(
      !isCorrect ? 'wrong' : result.enemyDefeated || result.critic ? 'special' : 'correct',
    );

    const strongHit = result.critic || result.comboMultiplier >= 3;
    if (isCorrect) {
      this.playAttack(this.hero, this.enemy, strongHit);
      this.playHitEffect(strongHit);
      this.sayEnemyCry(enemy, strongHit, turn);
    } else {
      this.playAttack(this.enemy, this.hero, false);
    }

    this.time.delayedCall(result.pauseMs, () => {
      if (turn !== this.turnId) return;
      this.turnPauseDone = true;
      this.tryAdvanceTurn();
    });
  }

  /** Układa komunikat po odpowiedzi: trafienie, efekt karty albo poprawna odpowiedź. */
  private showAnswerFeedback(
    result: ReturnType<typeof playCard>,
    question: Question,
    enemy: Enemy,
    isCorrect: boolean,
  ): void {
    if (!isCorrect) {
      const correctAnswer = question.choices[question.correctIndex]!;
      const lines = [text('battle.wrong', { answer: correctAnswer })];
      lines.push(
        result.shieldAbsorbed ? text('battle.shieldAbsorb') : text('battle.enemyHit'),
      );
      this.feedback.setText(lines.join('\n')).setColor(FEEDBACK_BAD);
      this.feedback.setVisible(true);
      return;
    }

    const line = result.enemyDefeated
      ? text('battle.enemyDefeated', { name: enemy.name })
      : result.critic
        ? text('battle.critic')
        : text('battle.correct');

    this.feedback
      .setText(line)
      .setColor(result.critic ? FEEDBACK_CRIT : FEEDBACK_GOOD);
    this.feedback.setVisible(true);

    if (result.critic) {
      this.tweens.add({
        targets: this.feedback,
        scale: { from: 1.2, to: 1 },
        duration: 260,
        ease: 'Quad.easeOut',
      });
    }
  }

  /** Kończy turę tylko wtedy, gdy minęła pauza i mowa wroga już się skończyła. */
  private tryAdvanceTurn(): void {
    if (this.turnAdvanced || !this.turnPauseDone || !this.turnSpeechDone) return;
    if (!this.sys.isActive()) return;
    this.turnAdvanced = true;
    this.afterCard();
  }

  /** Po karcie: nagroda, następna karta z ręki albo nowa tura. */
  private afterCard(): void {
    if (this.battle.status === 'won' || this.battle.status === 'lost') {
      this.finishBattle();
      return;
    }
    if (this.pendingReward) {
      this.pendingReward = false;
      this.showReward();
      return;
    }
    if (this.deck.hand.length === 0) {
      this.finishTurn();
      return;
    }
    this.showHand();
  }

  /** Zgłasza koniec mowy w danej turze; spóźnione zdarzenia starych tur są ignorowane. */
  private markSpeechDone(turn: number): void {
    if (turn !== this.turnId) return;
    this.turnSpeechDone = true;
    this.tryAdvanceTurn();
  }

  /**
   * Po trafieniu wróg mówi losową kwestię: angielski okrzyk z `cries`
   * (w dymku tekst i polskie tłumaczenie z `criesPl`) albo polską kwestię
   * z `hitLinesPl`. Kwestia sprzed chwili się nie powtarza.
   *
   * Najpierw leci nagranie z `voices.json`; gdy pliku brak, wracamy do mowy
   * przeglądarki. Głos startuje po odgłosie trafienia, a następna karta
   * czeka na jego koniec (`markSpeechDone`).
   */
  private sayEnemyCry(enemy: Enemy, special: boolean, turn: number): void {
    const line = pickVoiceLine(this.rng, buildEnemyVoiceLines(enemy), this.lastVoiceKey);
    this.lastVoiceKey = line.key;
    // Tag emocji (np. "[sad]") to polecenie dla Seed-TTS, nie tekst dla dziecka.
    this.cryText =
      line.translation === null ? line.text : `${line.text}\n(${line.translation})`;
    this.showCry();

    const delay = (special ? SPECIAL_SFX_MS : CORRECT_SFX_MS) + CRY_AFTER_SFX_MS;
    this.time.delayedCall(delay, () => {
      if (turn !== this.turnId) return;
      if (isMuted()) {
        this.markSpeechDone(turn);
        return;
      }
      // Manifest prawie zawsze jest już pobrany (startuje przy wejściu do walki).
      // Gdy go jeszcze nie ma, zostaje mowa przeglądarki — nic nie czeka.
      const file = voiceFileFor(this.voiceManifest ?? emptyVoiceManifest(), line);
      if (file === null) {
        this.speakLineFallback(enemy, line, turn);
        return;
      }
      this.playVoiceFile(file, turn, () => this.speakLineFallback(enemy, line, turn));
    });
  }

  /**
   * Leniwe ładowanie nagrania: MP3 wchodzi do pamięci Phasera dopiero, gdy
   * naprawdę wypadnie, i zostaje tam do końca sesji. `fallback` gra, gdy
   * plik się nie pobierze albo pobieranie trwa zbyt długo.
   */
  private playVoiceFile(file: string, turn: number, fallback: () => void): void {
    // Bez dźwięku w przeglądarce (np. wyłączony Web Audio) plik nigdy się nie odegra.
    if (this.sound instanceof Phaser.Sound.NoAudioSoundManager) {
      fallback();
      return;
    }

    const key = voiceAudioKey(file);
    if (this.cache.audio.exists(key)) {
      this.startVoiceSound(key, turn);
      return;
    }

    let settled = false;
    const onLoaded = (loadedKey: string): void => {
      if (loadedKey !== key || settled) return;
      settled = true;
      cleanup();
      timer.remove(false);
      if (turn !== this.turnId || !this.sys.isActive()) return;
      this.startVoiceSound(key, turn);
    };
    const onError = (failed: { key?: string }): void => {
      if (failed.key !== key || settled) return;
      settled = true;
      cleanup();
      timer.remove(false);
      if (turn !== this.turnId || !this.sys.isActive()) return;
      fallback();
    };
    const cleanup = (): void => {
      this.load.off(Phaser.Loader.Events.FILE_KEY_COMPLETE + 'audio-' + key, onLoaded);
      this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
    };

    this.load.on(Phaser.Loader.Events.FILE_KEY_COMPLETE + 'audio-' + key, onLoaded);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
    this.load.audio(key, voiceFileUrl(file));

    const timer = this.time.delayedCall(VOICE_LOAD_TIMEOUT_MS, () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (turn !== this.turnId || !this.sys.isActive()) return;
      fallback();
    });

    this.load.start();
  }

  /** Puszcza nagranie z pamięci i kończy turę po jego zakończeniu (albo po bezpieczniku). */
  private startVoiceSound(key: string, turn: number): void {
    if (isMuted() || !this.cache.audio.exists(key)) {
      this.markSpeechDone(turn);
      return;
    }

    const sound = this.sound.add(key);
    this.activeVoice = sound;

    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      if (this.activeVoice === sound) this.activeVoice = null;
      sound.destroy();
      this.markSpeechDone(turn);
    };
    sound.once(Phaser.Sound.Events.COMPLETE, finish);
    sound.once(Phaser.Sound.Events.STOP, finish);

    // Bezpiecznik: gdy przeglądarka nie zgłosi końca nagrania, i tak idziemy dalej.
    const durationMs =
      Number.isFinite(sound.duration) && sound.duration > 0 ? sound.duration * 1000 + 500 : 8000;
    this.time.delayedCall(durationMs, finish);

    sound.play();
  }

  /**
   * Awaryjna mowa przeglądarki, gdy nagrania nie ma. Angielska kwestia idzie
   * głosem en-GB, polska — polskim głosem wroga (płeć i tempo z enemies.json).
   */
  private speakLineFallback(enemy: Enemy, line: EnemyVoiceLine, turn: number): void {
    if (!isSpeechSupported()) {
      this.markSpeechDone(turn);
      return;
    }

    // `started` mówi, czy iOS naprawdę zaczął czytać. Bez tego zdarzenia
    // (brak głosu, zablokowana mowa) nie ma na co czekać.
    let started = false;
    const options = {
      pitch: enemy.voicePitch,
      rate: enemy.voiceRate,
      onStart: () => {
        started = true;
      },
      onEnd: () => this.markSpeechDone(turn),
    };
    const startedSpeech =
      line.lang === 'en'
        ? speakEnglish(line.text, options)
        : speakPolish(line.text, { ...options, voice: enemy.voice });
    if (!startedSpeech) {
      this.markSpeechDone(turn);
      return;
    }

    this.time.delayedCall(SPEECH_START_TIMEOUT_MS, () => {
      if (!started) this.markSpeechDone(turn);
    });
    // Bezpiecznik: jeśli mowa ruszyła, ale nie zgłosi końca, i tak idziemy dalej.
    this.time.delayedCall(estimateSpeechMs(line.text, enemy.voiceRate), () =>
      this.markSpeechDone(turn),
    );
  }

  /** Cisza od przycisku wyciszenia: ucina nagranie i mowę, żeby tura szła dalej. */
  private hushVoices(): void {
    if (this.activeVoice !== null) {
      this.activeVoice.stop();
      this.activeVoice = null;
    }
    cancelSpeech();
    this.markSpeechDone(this.turnId);
  }

  /** Rysuje dymek przy pysku wroga, na wysokości jego głowy. */
  private showCry(): void {
    // Dymki można wyłączyć w ustawieniach — wtedy zostaje samo nagranie głosu.
    if (!areEnemyBubblesEnabled()) {
      this.cryBubble.hide();
      return;
    }
    if (this.cryText === null) return;
    const anchorX = this.enemy.x - this.spriteHalf - this.layoutGap;
    const bottomY = this.enemy.y - Math.round(this.spriteHalf * 0.3);
    this.cryBubble.show(this.cryText, anchorX, bottomY, this.cryFont, this.cryMaxWidth);
  }

  private hideCry(): void {
    this.cryText = null;
    this.cryBubble.hide();
  }

  /** Ekran nagrody: trzy karty do wyboru po pokonaniu wroga. */
  private showReward(): void {
    this.mode = 'reward';
    this.answering = false;
    this.question = null;
    this.activeCard = null;
    this.rewardPicked = false;
    this.cancelTutorial();
    this.hideCardTip();
    this.hideAnswerButtons();
    this.hideCry();
    this.deckOverlay.hide();
    this.deckButton.setVisible(false);

    // Pokonany wróg znika razem z paskiem życia — ekran mówi, że walka jest wygrana.
    this.enemy.setVisible(false);
    this.enemyName.setVisible(false);
    this.healthBar.setVisible(false);
    this.hideMiniatures();
    this.table = resetTurn(this.table);
    this.turnText.setVisible(false);

    const summary = this.pendingSummary ?? this.battle.summary;
    this.questionText
      .setText(text('battle.won'))
      .setColor(FEEDBACK_GOOD)
      .setVisible(true);
    this.feedback
      .setText(
        [
          text('battle.summaryDamage', { n: summary.damageDealt }),
          text('battle.summaryCombo', { n: summary.bestCombo }),
          text('battle.rewardHint'),
        ].join('\n'),
      )
      .setColor(FEEDBACK_GOOD)
      .setVisible(true);

    this.rewardCards = pickRewardCards(this.rng, CARDS, STARTING_DECK);
    this.renderReward();
    this.updateStatus();
    this.layout();
  }

  /** Gracz wybrał kartę z nagrody: dokładamy ją do talii i idziemy do następnego wroga. */
  private pickReward(index: number): void {
    if (this.mode !== 'reward' || this.rewardPicked) return;
    const card = this.rewardCards[index];
    if (card === undefined) return;

    this.rewardPicked = true;
    // Nowa karta idzie na wierzch stosu do dobrania — gracz dostanie ją w następnej ręce.
    this.deck = addCard(this.deck, card);
    // Karty z pokonanej walki wracają do talii; następna walka zaczyna się od nowej ręki.
    this.deck = discardHand(this.deck);
    this.hideCards();
    this.hideCardTip();
    this.playSfx('correct');
    this.startTurn();
  }

  /** Koniec runy: chowamy karty, pokazujemy podsumowanie, rekordy i „Jeszcze raz”. */
  private finishBattle(): void {
    if (this.mode === 'end') return;
    this.mode = 'end';
    this.answering = false;
    const won = this.battle.status === 'won';

    this.playSfx(won ? 'win' : 'wrong');

    this.question = null;
    this.activeCard = null;
    this.questionText.setVisible(false);
    this.feedback.setVisible(false);
    this.statusText.setVisible(false);
    this.cancelTutorial();
    this.hideCardTip();
    this.deckOverlay.hide();
    this.deckButton.setVisible(false);
    this.hideMiniatures();
    this.table = resetTurn(this.table);
    this.turnText.setVisible(false);
    this.hideCry();
    this.hitEffects.clear();
    this.speaker.setVisible(false);
    this.hideAnswerButtons();
    this.hideCards();

    // Rekordy zapisujemy na końcu runy: najdłuższe combo i (przy wygranej) czas.
    const runMs = won ? Math.max(0, this.time.now - this.runStartedAt) : null;
    const update = updateRecords(this.save.records, {
      combo: this.battle.maxCombo,
      runMs,
    });
    this.save = {
      ...this.save,
      records: update.records,
      words: this.progress,
    };
    writeSave(this.save);

    const lines = [
      text(won ? 'battle.won' : 'battle.lost'),
      text('battle.correctCount', { n: this.battle.correctAnswers }),
    ];
    if (update.newCombo || update.newFastest) lines.push(text('battle.record'));

    this.endText
      .setText(lines.join('\n'))
      .setColor(won ? FEEDBACK_GOOD : FEEDBACK_BAD)
      .setVisible(true);

    this.restartButton.setLabel(text('battle.restart'));
    this.restartButton.setTone('normal');
    this.restartButton.setVisible(true);
    this.restartButton.setEnabled(true);

    this.layout();
  }

  /** Combo i tarcza pod sercami; chowamy, gdy oba są zerowe. */
  private updateStatus(): void {
    const parts: string[] = [];
    if (this.battle.combo >= 2) {
      parts.push(text('battle.combo', { n: this.battle.combo }));
    }
    if (this.battle.shield > 0) {
      parts.push(text('battle.shieldCount', { n: this.battle.shield }));
    }
    this.statusText.setText(parts.join('   '));
    this.statusText.setVisible(parts.length > 0 && this.mode !== 'end');
  }

  /**
   * Tekst do przeczytania na głos albo `null`, gdy przycisk głośnika ma się nie pokazywać.
   * Tylko karty EN→PL: przy PL→EN dziecko ma samo przypomnieć sobie angielskie słowo.
   */
  private spokenText(): string | null {
    if (this.question === null || !isSpeechSupported()) return null;
    return this.question.kind === 'en-pl' ? this.question.en : null;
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

  /**
   * Losuje efekt (albo dwa różne przy mocnym ciosie), rysuje go na wrogu
   * i gra jego dźwięk. Efekty są tylko ozdobą: nie opóźniają tury.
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
    const centerX = Math.round(left + usable / 2);

    // --- Górny rząd: serca po lewej, przyciski wymowy i wyciszenia po prawej ---
    const topInset = Math.max(16, margin) + safe.top;
    const controlSize = Phaser.Math.Clamp(Math.round(unit * 0.1), 48, 68);
    let heartsPixel = Phaser.Math.Clamp(Math.round(unit * 0.014), 3, 8);

    const controlsWidth = controlSize * 3 + gap * 2;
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

    this.muteButton.setRect(
      right - Math.round(controlSize / 2),
      bandCenterY,
      controlSize,
      controlSize,
    );
    this.speaker.setRect(
      right - controlSize - gap - Math.round(controlSize / 2),
      bandCenterY,
      controlSize,
      controlSize,
    );
    this.deckButton.setRect(
      right - 2 * (controlSize + gap) - Math.round(controlSize / 2),
      bandCenterY,
      controlSize,
      controlSize,
      Phaser.Math.Clamp(Math.round(controlSize * 0.22), 10, 15),
    );
    this.deckButton.setEnabled(this.mode === 'hand');

    // --- Combo i tarcza: jedna linia pod górnym rzędem ---
    const statusFont = Phaser.Math.Clamp(Math.round(unit * 0.028), 13, 22);
    const statusTop = topInset + topBandHeight + Math.round(gap * 0.2);
    this.statusText
      .setFontSize(statusFont)
      .setPosition(centerX, statusTop)
      .setVisible(this.statusText.text.length > 0 && this.mode !== 'end');
    const statusBlock = Math.round(statusFont * 1.45);

    // --- Napis u góry: podpowiedź, słowo karty, tytuł nagrody albo nic ---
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
    // Długie słowo zwęża czcionkę do dwóch linii, zamiast odbierać miejsce wrogowi.
    while (
      questionFont > minQuestionFont &&
      this.questionText.getWrappedText().length > maxQuestionLines
    ) {
      questionFont = Math.max(minQuestionFont, questionFont - 2);
      applyQuestionFont();
    }

    const questionTop = statusTop + statusBlock + Math.round(gap * 0.3);
    this.questionText.setPosition(centerX, questionTop);
    const contentBottom = Math.round(this.questionText.getBounds().bottom);

    this.speaker.setVisible(
      this.mode === 'answer' &&
        this.battle.status === 'ongoing' &&
        this.spokenText() !== null,
    );

    // --- Dolny panel: odpowiedzi 2×2 albo karty 3 w rzędzie ---
    const gridWidth = Math.min(usable, landscape ? 820 : 640);
    const gridLeft = Math.round(left + (usable - gridWidth) / 2);
    const feedbackFont = Phaser.Math.Clamp(Math.round(unit * 0.038), 16, 30);
    this.feedback.setFontSize(feedbackFont).setWordWrapWidth(usable);
    // Na ekranie nagrody komunikat ma trzy linie (obrażenia, combo, podpowiedź).
    const feedbackReserve = Math.round(
      feedbackFont * (this.mode === 'reward' ? 3.8 : 2.6),
    );

    let panelTop = height - safe.bottom - margin;

    if (this.mode === 'answer') {
      const answerGap = Math.max(10, Math.round(unit * 0.025));
      const cellWidth = Math.round((gridWidth - answerGap) / 2);
      const cellHeight = Math.max(
        56,
        Math.min(Math.round(height * 0.16), 120, Math.round(cellWidth * 0.42)),
      );
      panelTop = height - safe.bottom - margin - (cellHeight * 2 + answerGap);
      const buttonFont = Phaser.Math.Clamp(
        Math.round(Math.min(cellHeight * 0.3, cellWidth * 0.13)),
        15,
        30,
      );

      for (let index = 0; index < this.answerButtons.length; index += 1) {
        const column = index % 2;
        const row = Math.floor(index / 2);
        const x = gridLeft + column * (cellWidth + answerGap) + Math.round(cellWidth / 2);
        const y = panelTop + row * (cellHeight + answerGap) + Math.round(cellHeight / 2);
        this.answerButtons[index]!.setRect(x, y, cellWidth, cellHeight, buttonFont);
      }
    } else if (this.mode === 'hand' || this.mode === 'reward') {
      const count =
        this.mode === 'hand' ? this.deck.hand.length : this.rewardCards.length;
      const rows = Math.max(1, Math.ceil(count / 3));
      const cardGap = Math.max(8, Math.round(unit * 0.018));
      const cellWidth = Math.round((gridWidth - cardGap * 2) / 3);
      const maxPanelHeight = height * (rows > 1 ? 0.4 : 0.32);
      const cellHeight = Math.max(
        64,
        Math.min(
          Math.round((maxPanelHeight - (rows - 1) * cardGap) / rows),
          Math.round(unit * 0.3),
          220,
        ),
      );
      panelTop = height - safe.bottom - margin - (cellHeight * rows + cardGap * (rows - 1));

      for (let index = 0; index < this.cardViews.length; index += 1) {
        const column = index % 3;
        const row = Math.floor(index / 3);
        const x = gridLeft + column * (cellWidth + cardGap) + Math.round(cellWidth / 2);
        const y = panelTop + row * (cellHeight + cardGap) + Math.round(cellHeight / 2);
        this.cardViews[index]!.setRect(x, y, cellWidth, cellHeight);
      }
    } else {
      // Ekran końca runy: karty są schowane, miejsce na podsumowanie i przycisk.
      panelTop = Math.round(height * 0.62);
    }

    this.feedback.setPosition(centerX, panelTop - gap);
    this.panelTop = panelTop;

    if (this.tutorialActive) this.refreshTutorialHint();

    // --- Rząd miniatur zagranych kart + licznik tury ---
    // Rezerwujemy to miejsce zawsze, żeby sprite'y nie skakały po pierwszej karcie.
    const turnFont = Phaser.Math.Clamp(Math.round(unit * 0.026), 13, 18);
    const baseMiniWidth = Phaser.Math.Clamp(Math.round(unit * 0.11), 68, 110);
    const baseMiniHeight = Math.round(baseMiniWidth * 0.8);
    const turnHeight = Math.round(turnFont * 1.5);
    const tableReserve = turnHeight + baseMiniHeight + gap;
    this.tableCenterX = centerX;
    this.tableMaxWidth = usable;
    this.tableRowY = panelTop - gap - feedbackReserve - baseMiniHeight / 2;
    this.turnText
      .setFontSize(turnFont)
      .setPosition(centerX, this.tableRowY - baseMiniHeight / 2 - turnHeight);

    // --- Bohater i wróg między napisem a dolnym panelem ---
    // Układ od góry: nazwa wroga, pasek życia, dopiero pod nimi sprite.
    const charTop = contentBottom + gap * 2;
    const charBottom = panelTop - gap - feedbackReserve - tableReserve;

    const barWidth = Math.round(Math.min(unit * 0.36, 240));
    const barHeight = Phaser.Math.Clamp(Math.round(unit * 0.03), 16, 26);
    const nameFont = Phaser.Math.Clamp(Math.round(unit * 0.032), 14, 24);

    const nameHeight = Math.round(nameFont * 1.25);
    const labelHeight = nameHeight + Math.round(gap * 0.3) + barHeight;
    const spriteSpace = Math.max(2 * TILE_SIZE, charBottom - charTop - labelHeight - gap);

    // Tylko całkowita wielokrotność kafelka — ułamkowa skala psuje pixel-art.
    const spriteScale = Math.max(
      2,
      Math.floor(Math.min(spriteSpace, unit * 0.32) / TILE_SIZE),
    );
    const spriteSize = TILE_SIZE * spriteScale;
    const halfSprite = spriteSize / 2;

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
      .setPosition(centerX, Math.round(height * 0.42));

    const restartWidth = Math.round(Math.min(usable, 360));
    const restartHeight = Math.max(64, Math.round(unit * 0.11));
    this.restartButton.setRect(
      centerX,
      Math.round(height * 0.62),
      restartWidth,
      restartHeight,
      Phaser.Math.Clamp(Math.round(unit * 0.045), 18, 32),
    );

    this.layoutTable(false);
    if (this.deckOverlay.isOpen()) this.deckOverlay.layout();
  }
}

/**
 * Ziarno losowania. Można je podać w adresie (`?seed=123`), żeby powtórzyć
 * te same karty przy szukaniu błędów.
 */
function readSeed(): number {
  const fromUrl = new URLSearchParams(window.location.search).get('seed');
  if (fromUrl !== null) {
    const parsed = Number(fromUrl);
    if (Number.isFinite(parsed)) return Math.floor(parsed) >>> 0;
  }
  return Date.now() >>> 0;
}
