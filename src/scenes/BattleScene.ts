import Phaser from 'phaser';
import {
  HERO_TEXTURE,
  enemyTextureKey,
} from '../systems/assets';
import {
  MAX_WORDS_PER_CARD,
  beginTurn,
  PLAYER_MAX_HP,
  createBattle,
  currentEnemy,
  enemiesRemaining,
  enemyFlees,
  isCriticAnswer,
  playCard,
} from '../systems/battle';
import type { BattleState } from '../systems/battle';
import { cardChoicePreview, cardDealsDamage } from '../systems/cardChoice';
import { currentEnemyAction, resolveEnemyTurn } from '../systems/combat';
import { cardArtTextureKey, uniqueCardArt } from '../systems/cardArt';
import { cardHint, cardName, enemyName } from '../systems/cardText';
import {
  HAND_LIMIT,
  HAND_SIZE,
  addCard,
  addMistakeWord,
  blockCard,
  countUpgradedCards,
  createDeck,
  deckGroups,
  discardHand,
  drawCards,
  isCardBlocked,
  pickRewardCards,
  playFromHand,
  playableCards,
  resolveMistakeWord,
} from '../systems/deck';
import type { DeckState, HandCard } from '../systems/deck';
import { pickChapterWord } from '../systems/difficulty';
import type { WordProgressMap } from '../systems/difficulty';
import {
  CARDS,
  EFFECTS,
  ENEMIES,
  FORGE_DATA,
  STARTING_DECK,
  wordsUpToChapter,
} from '../systems/gameData';
import {
  pickComicWord,
  pickHitEffect,
  pickSpecialEffects,
} from '../systems/effects';
import { questionById } from '../systems/questions';
import type { Question } from '../systems/questions';
import {
  FORGED_DECK_CARDS,
  awardAchievements,
  withAchievementFlag,
} from '../systems/achievements';
import { recordAnswers } from '../systems/answers';
import { AchievementBanner } from '../ui/achievementBanner';
import { DEFAULT_CHAPTER } from '../systems/chapters';
import { createRng } from '../systems/rng';
import type { Rng } from '../systems/rng';
import { arenaDeck, forgedCard } from '../systems/forgeAlbum';
import { loadSave, updateRecords, writeSave } from '../systems/save';
import type { SaveData } from '../systems/save';
import { localDateKey } from '../systems/wordStages';
import { createTable, recordPlay, resetTurn } from '../systems/table';
import type { TableState } from '../systems/table';
import type { BattleSummary } from '../systems/summary';
import {
  cancelSpeech,
  isSpeechSupported,
  speakWord,
} from '../systems/speech';
import type { WordSpeechMode } from '../systems/speech';
import { localizedList } from '../systems/i18n';
import { getChapter, getUiLang } from '../systems/settings';
import { isMuted, toggleMuted } from '../systems/sfx';
import {
  createTauntFlow,
  planEnemyTurnTaunts,
  recordCorrect,
  recordMiss,
} from '../systems/taunts';
import type { TauntFlow } from '../systems/taunts';
import { text } from '../systems/texts';
import type { DeckCard, Enemy, Word } from '../systems/types';
import { BattleStatus } from '../ui/statusBar';
import { HealthBar } from '../ui/healthBar';
import { HitEffectPlayer } from '../ui/hitEffects';
import { BattleTutorial } from '../ui/battleTutorial';
import { VISITOR_SIZE, Visitor } from '../ui/visitor';
import { VisitorDance } from '../ui/visitorDance';
import { VisitorScare } from '../ui/visitorScare';
import { ArenaBackdrop } from '../ui/arenaBackdrop';
import { BattleAnimations } from '../ui/battleAnimations';
import type { HandSlot } from '../ui/battleAnimations';
import { CardView } from '../ui/cardView';
import { QuestionModal } from '../ui/questionModal';
import { ExitConfirm } from '../ui/exitConfirm';
import { DeckOverlay } from '../ui/deckOverlay';
import { waitForWordPairReveal } from '../ui/wordPairReveal';
import { eatMeal } from '../systems/harbourSave';
import { spawnFloatingText } from '../ui/floatingText';
import { HintBubble } from '../ui/hintBubble';
import { paintExitIcon, paintMutedIcon, paintSpeakerIcon } from '../ui/icons';
import { paintShield, paintSkull, paintSword } from '../ui/cardIcons';
import { PixelButton } from '../ui/pixelButton';
import { PileView } from '../ui/pileView';
import { playSfx } from '../ui/sfxPlayer';
import { EnemyVoicePlayer } from '../ui/enemyVoicePlayer';
import { TableArea } from '../ui/tableArea';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  CONTROL_SIZE,
  SPRITE_SIZE,
  bottom,
  centerX as rectCenterX,
  centerY as rectCenterY,
  layoutBattle,
  layoutChoiceButtons,
} from '../systems/layout';
import { visitorHat } from '../systems/visitor';
import { crispText, updateTextResolution } from '../ui/textResolution';
import {
  MIN_BODY_SIZE,
  TEXT_COLORS,
  bodySize,
  bodyStyle,
  titleSize,
  titleStyle,
} from '../ui/textStyles';

const BACKGROUND = 0x14121f;
/** Górna krawędź muru areny: tu kończy się widoczna część Czekusia (W-167). */
const VISITOR_WALL_Y = 131;
const QUESTION_COLOR = TEXT_COLORS.question;
const ENEMY_NAME_COLOR = TEXT_COLORS.title;
const FEEDBACK_GOOD = TEXT_COLORS.good;
const FEEDBACK_BAD = TEXT_COLORS.bad;
const FEEDBACK_CRIT = TEXT_COLORS.crit;

/** Bok kafelka Kenney — grafiki bohatera i wrogów mają 16×16 pikseli. */
const TILE_SIZE = 16;

/**
 * Po ilu milisekundach od ciosu wróg się przechwala (kończy się wtedy
 * czerwony błysk i napis „-N” — W-76).
 */
const TAUNT_AFTER_HURT_MS = 360;

/** Co teraz robi ekran: pokazuje rękę, czeka na odpowiedź, daje nagrodę albo kończy runę. */
type BattleMode = 'hand' | 'answer' | 'enemy' | 'scare' | 'reward' | 'end';

/**
 * Walka w układzie poziomym: górny pasek (serca, tarcza, combo, wyciszenie),
 * bohater po lewej, wróg po prawej, stół z zagranymi kartami na środku,
 * stosy w dolnych rogach i wachlarz kart na dole.
 *
 * Cała logika walki leży w `systems/`; ta scena rysuje wynik i odgrywa animacje.
 * Karta po błędnej odpowiedzi zostaje w ręce, ale jest zablokowana do końca tury.
 */
export class BattleScene extends Phaser.Scene {
  private rng!: Rng;
  private battle!: BattleState;
  private deck!: DeckState;
  private save!: SaveData;
  private progress: WordProgressMap = {};
  /** Rozdział wybrany na ekranie głównym; nie zmienia się w trakcie walki (W-116). */
  private chapter = DEFAULT_CHAPTER;
  /** Słówka rozdziału i wcześniejszych (W-117). */
  private words: readonly Word[] = [];
  private question: Question | null = null;
  private activeCard: HandCard | null = null;
  private answering = false;
  private mode: BattleMode = 'hand';
  private questionShownAt = 0;
  /** Aktualnie tłumaczone słowo na karcie (W-85). */
  private currentWordId = '';
  /** Numer słowa na karcie (0, 1, 2) — do kropek postępu. */
  private wordIndex = 0;
  /** Ile słów na tej karcie gracz już trafił. */
  private wordsCorrect = 0;
  /** Słowa użyte na tej karcie (bez powtórek, W-85). */
  private usedWordIds: string[] = [];
  /** Czy na tej karcie padł już KRYTYK. */
  private cardCritic = false;
  /** Numer pary po pudle — stare timery nie zamykają nowej (W-87). */
  private missPairId = 0;
  private runStartedAt = 0;
  /** Czy w tej rundzie gracz stracił choć jedno serce (W-135). */
  private heartLost = false;
  private achievementBanner!: AchievementBanner;
  private rewardCards: readonly DeckCard[] = [];
  private rewardPicked = false;
  private pendingReward = false;

  private hero!: Phaser.GameObjects.Image;
  private enemy!: Phaser.GameObjects.Image;
  private enemyName!: Phaser.GameObjects.Text;
  private healthBar!: HealthBar;
  private status!: BattleStatus;
  private questionText!: Phaser.GameObjects.Text;
  private feedback!: Phaser.GameObjects.Text;
  private endText!: Phaser.GameObjects.Text;
  private hitEffects!: HitEffectPlayer;
  private voice!: EnemyVoicePlayer;
  /** Kwestie wroga w tej turze: plan dla tury wroga (W-77, W-78). */
  private tauntFlow: TauntFlow = createTauntFlow();
  /** Numer bieżącej kwestii po pudle — stare timery nie zamykają nowej (W-78). */
  private missTauntId = 0;
  private missTauntFinished = true;
  private missTauntWaiters: (() => void)[] = [];
  private turnId = 0;
  private turnPauseDone = true;
  private turnSpeechDone = true;
  private turnAdvanced = true;
  private spriteHalf = 32;
  private cryFont = MIN_BODY_SIZE;

  private muteButton!: PixelButton;
  private deckButton!: PixelButton;
  private exitButton!: PixelButton;
  private exitConfirm!: ExitConfirm;
  private animations!: BattleAnimations;
  private restartButton!: PixelButton;
  private backButton!: PixelButton;
  private cardViews: CardView[] = [];
  private tableArea!: TableArea;
  private table!: TableState;
  private drawPileView!: PileView;
  private discardPileView!: PileView;
  private deckOverlay!: DeckOverlay;

  private endTurnButton!: PixelButton;
  private intentIcon!: Phaser.GameObjects.Graphics;
  private intentText!: Phaser.GameObjects.Text;
  private enemyShieldBadge!: Phaser.GameObjects.Graphics;
  private enemyShieldText!: Phaser.GameObjects.Text;
  private intentX = 0;
  private intentY = 0;

  private pendingSummary: BattleSummary | null = null;
  private turnEnding = false;
  private activeCardIndex = 0;
  private activeCardSource = { x: 0, y: 0 };
  private handSlots: HandSlot[] = [];

  private handTop = 0;
  private handCenterX = 0;
  private drawPoint = { x: 0, y: 0 };
  private discardPoint = { x: 0, y: 0 };

  private questionModal!: QuestionModal;

  private tutorial!: BattleTutorial;
  private backdrop!: ArenaBackdrop;
  private visitor: Visitor | null = null;
  private dance!: VisitorDance;
  private scare!: VisitorScare;
  /** Czekuś straszy wroga najwyżej raz na rundę (W-181). */
  private scared = false;
  private cardTip!: HintBubble;
  private cardTipTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('Battle');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    updateTextResolution(this);
    this.answering = false;
    this.mode = 'hand';
    this.question = null;
    this.activeCard = null;
    this.currentWordId = '';
    this.wordIndex = 0;
    this.wordsCorrect = 0;
    this.usedWordIds = [];
    this.cardCritic = false;
    this.missPairId = 0;
    this.rewardCards = [];
    this.rewardPicked = false;
    this.pendingReward = false;
    this.cardTipTimer = null;
    this.table = createTable();
    this.pendingSummary = null;
    this.turnEnding = false;
    this.activeCardIndex = 0;
    this.activeCardSource = { x: 0, y: 0 };
    this.handSlots = [];

    // Filtr „nearest” = piksele zostają kwadratowe, bez wygładzania krawędzi.
    for (const key of [HERO_TEXTURE, ...ENEMIES.map((enemy) => enemyTextureKey(enemy.id))]) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    for (const art of uniqueCardArt(CARDS)) {
      const key = cardArtTextureKey(art);
      if (this.textures.exists(key)) {
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
    }

    this.rng = createRng(readSeed());
    this.save = loadSave();
    this.progress = this.save.words;
    this.chapter = getChapter();
    this.words = wordsUpToChapter(this.chapter);
    // Zupa z ryb daje jedno serce więcej, ale tylko na tę walkę (W-141).
    const soup = eatMeal(this.save.harbour, 'soup');
    if (soup.eaten) {
      this.save = { ...this.save, harbour: soup.save };
      this.persistSave();
    }
    this.battle = createBattle({
      enemies: ENEMIES,
      playerMaxHp: PLAYER_MAX_HP + (soup.eaten ? 1 : 0),
    });
    this.deck = createDeck(
      // Wykuta jakość działa od razu, także w talii startowej (W-160).
      CARDS.map((card) => forgedCard(this.save.forge, card)),
      arenaDeck(this.save.forge, FORGE_DATA, STARTING_DECK),
      this.rng,
    );
    this.runStartedAt = this.time.now;
    this.heartLost = false;

    this.backdrop = new ArenaBackdrop(this);
    this.dance = new VisitorDance(this, {
      getSave: () => this.save,
      setSave: (save) => {
        this.save = save;
        writeSave(save);
      },
    });
    this.scare = new VisitorScare(this);
    this.scared = false;
    this.visitor = Visitor.maybe(this, {
      place: 'arena',
      depth: -8.5,
      hiddenRows: 5,
      // Nad głową są serca gracza.
      bubbleSide: 'right',
      canTalk: () =>
        this.mode === 'hand' &&
        !this.turnEnding &&
        !this.deckOverlay.isOpen() &&
        !this.exitConfirm.isOpen(),
      getSave: () => this.save,
      setSave: (save) => {
        this.save = save;
        this.persistSave();
      },
    });

    this.hero = this.add.image(0, 0, HERO_TEXTURE);
    this.enemy = this.add.image(0, 0, enemyTextureKey(currentEnemy(this.battle).id));

    this.enemyName = crispText(this, 0, 0, enemyName(currentEnemy(this.battle)), bodyStyle(24, ENEMY_NAME_COLOR, {
        align: 'center',
      }))
      .setOrigin(0.5, 1)
      .setPadding(2);

    this.healthBar = new HealthBar(this);
    this.healthBar.setValue(this.battle.enemyHp, currentEnemy(this.battle).hp);

    this.status = new BattleStatus(this, this.battle.playerMaxHp);
    this.status.setValues(this.battle.playerHp, this.battle.shield, this.battle.combo);
    this.status.setEnemiesLeft(enemiesRemaining(this.battle));

    this.voice = new EnemyVoicePlayer({
      scene: this,
      enemy: this.enemy,
      rng: this.rng,
      isTurnCurrent: (turn) => turn === this.turnId,
      onSpeechDone: (turn) => this.markSpeechDone(turn),
    });
    this.tauntFlow = createTauntFlow();
    this.missTauntId = 0;
    this.missTauntFinished = true;
    this.missTauntWaiters = [];
    this.hitEffects = new HitEffectPlayer(this);

    // Zapowiedź akcji wroga (ikona + liczba) i tarcza wroga z akcji „block”.
    this.intentIcon = this.add.graphics().setDepth(200);
    this.intentText = crispText(this, 0, 0, '', bodyStyle(20, ENEMY_NAME_COLOR, { align: 'center' }))
      .setOrigin(0, 0.5)
      .setPadding(1)
      .setDepth(200);
    this.enemyShieldBadge = this.add.graphics().setDepth(200);
    this.enemyShieldText = crispText(this, 0, 0, '', bodyStyle(18, '#aad4ff', { align: 'left' }))
      .setOrigin(0, 0.5)
      .setPadding(1)
      .setDepth(200);

    this.turnId = 0;
    this.turnPauseDone = true;
    this.turnSpeechDone = true;
    this.turnAdvanced = true;

    this.questionText = crispText(this, 0, 0, '', bodyStyle(24, QUESTION_COLOR, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(3);

    this.feedback = crispText(this, 0, 0, '', bodyStyle(24, FEEDBACK_GOOD, {
        align: 'center',
        lineSpacing: 4,
      }))
      .setOrigin(0.5, 1)
      .setPadding(4)
      .setDepth(1200)
      .setVisible(false);

    this.endText = crispText(this, 0, 0, '', titleStyle(32, FEEDBACK_GOOD, {
        align: 'center',
        lineSpacing: 12,
      }))
      .setOrigin(0.5)
      .setPadding(4)
      .setDepth(1300)
      .setVisible(false);

    this.questionModal = new QuestionModal(this, {
      onAnswer: (index) => this.answer(index),
      onHit: () => this.onHit(),
      onRisk: () => this.onRisk(),
      onPronounce: (mode) => this.pronounceWord(mode),
    });

    // Karty w ręce i karty do wyboru po walce korzystają z tych samych widoków.
    this.cardViews = Array.from({ length: HAND_LIMIT }, (_unused, index) => {
      const view = new CardView(this, {
        onPlay: () => this.onCardButton(index),
        onLongPress: () => this.showCardHint(index),
      });
      view.root.setDepth(100 + index);
      return view;
    });

    this.tableArea = new TableArea(this);
    this.drawPileView = new PileView(this, 'draw');
    this.discardPileView = new PileView(this, 'discard');
    this.cardTip = new HintBubble(this);

    this.tutorial = new BattleTutorial({
      scene: this,
      cardViews: this.cardViews,
      getHand: () => this.deck.hand,
      isSeen: () => this.save.tutorialSeen,
      isFirstEnemy: () => this.battle.enemyIndex === 0,
      onSeen: () => {
        this.save = { ...this.save, tutorialSeen: true };
        this.persistSave();
      },
    });

    this.animations = new BattleAnimations({
      scene: this,
      hero: this.hero,
      enemy: this.enemy,
      tableArea: this.tableArea,
      cardViews: this.cardViews,
      getHand: () => this.deck.hand,
      getHandSlots: () => this.handSlots,
      onDrawAnimatingChange: () => this.refreshExitButton(),
    });

    this.deckButton = new PixelButton(this, {
      label: text('battle.deckButton'),
      onClick: () => this.openDeck(),
    });
    this.deckButton.root.setDepth(1100);

    this.deckOverlay = new DeckOverlay(this);

    this.achievementBanner = new AchievementBanner(this);
    this.restartButton = new PixelButton(this, {
      label: text('battle.restart'),
      onClick: () => this.scene.restart(),
    });
    this.restartButton.root.setDepth(1301);
    this.restartButton.setVisible(false);

    this.backButton = new PixelButton(this, {
      label: text('battle.back'),
      onClick: () => this.scene.start('Menu'),
    });
    this.backButton.root.setDepth(1301);
    this.backButton.setVisible(false);

    // Duży przycisk końca tury — widoczny tylko podczas tury gracza.
    this.endTurnButton = new PixelButton(this, {
      label: text('battle.endTurn'),
      onClick: () => this.onEndTurn(),
    });
    this.endTurnButton.root.setDepth(1100);
    this.endTurnButton.setVisible(false);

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
    this.muteButton.root.setDepth(1100);

    // Wyjście z walki do ekranu głównego po potwierdzeniu (W-84).
    this.exitButton = new PixelButton(this, {
      icon: paintExitIcon,
      onClick: () => this.exitConfirm.open(),
    });
    this.exitButton.root.setDepth(1100);

    this.exitConfirm = new ExitConfirm(this, {
      canOpen: () =>
        this.mode === 'hand' &&
        !this.turnEnding &&
        !this.answering &&
        !this.animations.isDrawAnimating &&
        !this.deckOverlay.isOpen(),
      onBeforeOpen: () => {
        this.tutorial.cancel();
        this.hideCardTip();
      },
      onLeave: () => this.leaveBattle(),
      onClose: () => this.refreshExitButton(),
    });

    this.startTurn();
    if (soup.eaten) {
      spawnFloatingText(this, {
        x: Math.round(this.scale.width / 2),
        y: Math.round(this.scale.height * 0.3),
        label: text('battle.soup'),
        color: '#ff9aa8',
        fontSize: 36,
        delayMs: 400,
        scaleFrom: 1.3,
      });
    }

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.tweens.killAll();
      this.hitEffects.clear();
      // Okienek i napisów tu nie ruszamy: Phaser już je zniszczył, a dotknięcie ich
      // rzuca błąd i zatrzymuje całą grę.
      this.voice.destroy();
      this.backdrop.release();
      cancelSpeech();
      this.sound.stopAll();
      this.missPairId += 1;
      this.cancelMissTaunt();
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
    this.tauntFlow = createTauntFlow();
    this.cancelMissTaunt();
    this.battle = beginTurn(this.battle);
    this.table = resetTurn(this.table);
    this.tableArea.setItems([], null);
    this.tableArea.setVisible(true);
    this.updatePiles(true);

    const result = drawCards(this.deck, HAND_SIZE, this.rng, {
      words: this.words,
      chapter: this.chapter,
      progress: this.progress,
    });
    this.deck = result.deck;
    this.animations.setPendingDraws(result.drawn.map((card) => card.id));
    if (result.shuffled) this.animations.animateShuffle();
    this.showHand();
  }

  /** Pokazuje rękę kart i czeka, aż gracz dotknie jednej z nich. */
  private showHand(): void {
    this.mode = 'hand';
    this.answering = false;
    this.question = null;
    this.activeCard = null;
    this.questionModal.hide();
    this.voice.hideCry();
    this.hideCardTip();
    this.hitEffects.clear();
    this.feedback.setOrigin(0.5, 1).setVisible(false);
    this.questionText
      .setText(text('battle.yourTurn'))
      .setColor(QUESTION_COLOR)
      .setVisible(true);
    this.deckButton.setVisible(true);
    this.deckButton.setEnabled(true);
    this.endTurnButton.setVisible(true);
    this.endTurnButton.setEnabled(true);
    this.drawPileView.setVisible(true);
    this.discardPileView.setVisible(true);
    this.showEnemy();
    this.renderHand();
    this.updateStatus();
    this.updatePiles(false);
    this.layout();
    // Podpowiedź startuje dopiero po animacji dobierania, gdy nadal trwa tura gracza (W-115).
    this.animations.animateDrawnCards(() => {
      if (this.mode === 'hand' && !this.turnEnding && !this.deckOverlay.isOpen()) {
        this.tutorial.maybeStart();
      }
    });
  }

  /**
   * Okno pytania o kolejne słowo karty: nazwa karty, kropki postępu,
   * polskie słowo i cztery angielskie odpowiedzi.
   */
  private showQuestion(question: Question, handCard: HandCard): void {
    this.mode = 'answer';
    this.answering = false;
    this.question = question;
    this.activeCard = handCard;
    this.questionShownAt = this.time.now;

    this.tutorial.cancel();
    this.hideCardTip();
    this.deckOverlay.hide();
    this.feedback.setVisible(false);
    this.questionText.setVisible(false);

    for (const view of this.cardViews) view.setEnabled(false);

    this.questionModal.showQuestion({
      title: cardName(handCard.card),
      prompt: question.prompt,
      choices: question.choices,
      // W-85: przy 1. słowie można słuchać przed odpowiedzią; przy 2. i 3.
      // przyciski wymowy pojawiają się dopiero po odpowiedzi (w fazie wyboru).
      canListen: isSpeechSupported() && this.wordIndex === 0,
      wordIndex: this.wordIndex,
      wordsCorrect: this.wordsCorrect,
    });

    this.updateStatus();
    this.layout();
  }

  /** Po trafionym słowie: dwa duże przyciski „Uderz/Zagraj” i „Ryzykuj” (W-85). */
  private showChoice(): void {
    const handCard = this.activeCard;
    if (handCard === null) return;
    this.answering = false;

    const hitPreview = cardChoicePreview(
      this.battle,
      handCard.card,
      this.wordsCorrect,
      this.cardCritic,
    );
    const riskPreview = cardChoicePreview(
      this.battle,
      handCard.card,
      Math.min(MAX_WORDS_PER_CARD, this.wordsCorrect + 1),
      this.cardCritic,
    );
    const dealsDamage = cardDealsDamage(handCard.card);
    this.questionModal.showChoice({
      hit: {
        title: text(dealsDamage ? 'battle.hit' : 'battle.playCard'),
        effect: hitPreview.effect,
        detail: hitPreview.lethal ? text('battle.lethal') : '',
      },
      risk: {
        title: text('battle.risk'),
        effect: riskPreview.effect,
        detail: [
          riskPreview.lethal ? text('battle.lethal') : '',
          text('battle.riskMiss'),
        ].filter((line) => line !== '').join('\n'),
      },
      canListen: isSpeechSupported(),
      wordIndex: this.wordIndex,
      wordsCorrect: this.wordsCorrect,
    });

    this.layout();
  }

  /** Po pudle: w okienku para „kurtka = jacket” przez min. 2 s (W-87). */
  private showMissPair(question: Question): void {
    this.questionModal.showMissPair({
      text: text('battle.missPair', { pl: question.pl, en: question.en }),
      wordIndex: this.wordIndex,
      wordsCorrect: this.wordsCorrect,
    });
    this.layout();
  }

  /** Czyta angielskie słówko z okienka odpowiedzi (normalnie albo wolno). */
  private pronounceWord(mode: WordSpeechMode): void {
    if (this.mode !== 'answer' || this.question === null || this.answering) return;
    if (this.questionModal.phase === 'miss') return;
    if (isMuted() || !isSpeechSupported()) return;
    speakWord(this.question.en, mode);
  }

  /** Ustawia grafikę, nazwę i pasek życia bieżącego wroga. */
  private showEnemy(): void {
    const enemy = currentEnemy(this.battle);
    this.enemy.setTexture(enemyTextureKey(enemy.id));
    this.enemy.setAlpha(1);
    this.enemy.setVisible(true);
    this.enemyName.setText(enemyName(enemy));
    this.enemyName.setVisible(true);
    this.healthBar.setValue(this.battle.enemyHp, enemy.hp);
    this.healthBar.setVisible(true);
    this.renderEnemyIntent();
  }

  /** Rysuje karty z ręki; karta po pudle jest przygaszona i zablokowana. */
  private renderHand(): void {
    for (let index = 0; index < this.cardViews.length; index += 1) {
      const view = this.cardViews[index]!;
      const handCard = this.deck.hand[index];
      if (handCard === undefined) {
        view.setVisible(false);
        continue;
      }

      const blocked = isCardBlocked(this.deck, handCard.id);
      view.setFace({ card: handCard.card });
      view.setAllyActive(this.battle.playedFactions.includes(handCard.card.faction));
      view.setBlocked(blocked);
      view.setVisible(true);
      view.setEnabled(this.mode === 'hand' && !blocked);
    }
  }

  /** Karty nagrody: te same duże karty, bez słowa na środku. */
  private renderReward(): void {
    for (let index = 0; index < this.cardViews.length; index += 1) {
      const view = this.cardViews[index]!;
      const card = this.rewardCards[index];
      if (card === undefined) {
        view.setVisible(false);
        continue;
      }
      view.setFace({ card });
      view.setAllyActive(false);
      view.setBlocked(false);
      view.setVisible(true);
      view.setEnabled(this.mode === 'reward' && !this.rewardPicked);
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

    this.tutorial.cancel();
    this.hideCardTip();
    const fontSize = bodySize(24);
    const maxWidth = Math.min(this.scale.width * 0.8, 420);
    const anchor = view.getAnchor('word');

    this.cardTip.show(
      cardHint(card.id),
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

  /** Koniec tury: stół i reszta ręki lecą na stos odrzuconych, potem nowa ręka. */
  private finishTurn(): void {
    if (this.turnEnding) return;
    this.turnEnding = true;
    this.refreshExitButton();
    this.tutorial.cancel();
    this.hideCardTip();
    this.endTurnButton.setEnabled(false);
    this.endTurnButton.setVisible(false);
    for (const view of this.cardViews) view.setEnabled(false);

    let pending = 2;
    const done = (): void => {
      pending -= 1;
      if (pending > 0 || !this.sys.isActive()) return;
      this.tableArea.setItems([], null);
      this.table = resetTurn(this.table);
      this.deck = discardHand(this.deck);
      this.updatePiles(false);
      this.enterEnemyTurn();
    };

    const point = this.discardPoint;
    this.tableArea.collapseTo(point.x, point.y, 300, done);
    this.animations.animateHandToDiscard(300, done);
  }

  /** Dotknięcie „Koniec tury” — koniec tury gracza i przejście do tury wroga. */
  private onEndTurn(): void {
    this.visitor?.hideBubble();
    if (this.mode !== 'hand' || this.turnEnding) return;
    this.finishTurn();
  }

  /**
   * Przejście do tury wroga po turze gracza. Po pudle tura wroga czeka na
   * koniec kwestii z pudła (najwyżej ok. 3 s, przy wyciszeniu od razu)
   * i nie powtarza przechwałki po swoim ciosie (W-78).
   */
  private enterEnemyTurn(): void {
    if (!this.sys.isActive()) return;
    const plan = planEnemyTurnTaunts(this.tauntFlow);
    this.tauntFlow = plan.flow;
    if (isMuted()) this.finishMissTaunt();
    this.whenMissTauntDone(() => {
      if (this.sys.isActive()) this.beginEnemyTurn(plan.tauntAfterHit);
    });
  }

  /**
   * Tura wroga: wróg wykonuje swoją zapowiedzianą akcję. Cios najpierw
   * zdejmuje tarczę (napisy przy sercach i tarczy), a po chwili tarcza gracza
   * spada do zera i dobierana jest nowa ręka.
   * `tauntAfterHit` = false, gdy po pudle wróg już mówił w tej turze (W-78).
   */
  private beginEnemyTurn(tauntAfterHit: boolean): void {
    this.mode = 'enemy';
    this.answering = false;
    this.refreshExitButton();
    this.tutorial.cancel();
    this.hideCardTip();
    this.voice.hideCry();
    this.hideIntent();
    this.questionText.setVisible(false);
    this.feedback.setVisible(false);

    const result = resolveEnemyTurn(this.battle);
    this.battle = result.battle;
    this.heartLost ||= result.heartsLost > 0;
    const strong = result.action.type === 'strong';

    this.updateStatus();

    if (result.action.type === 'block') {
      // Wróg się broni — dostaje tarczę na następną turę gracza.
      spawnFloatingText(this, {
        x: this.enemy.x,
        y: this.enemy.y - this.spriteHalf - 16,
        label: text('battle.enemyShieldGain', { n: result.enemyShieldGained }),
        color: '#aad4ff',
        fontSize: bodySize(24),
      });
      playSfx(this, 'correct');
      this.time.delayedCall(700, () => this.finishEnemyTurn());
      return;
    }

    // Zwykły albo mocny cios: wróg doskakuje, bohater miga, napisy o obrażeniach.
    this.animations.playAttack(this.enemy, this.hero, strong);
    playSfx(this, strong ? 'special' : 'wrong');

    if (result.shieldAbsorbed > 0) {
      spawnFloatingText(this, {
        x: this.hero.x - 24,
        y: this.hero.y - this.spriteHalf - 6,
        label: text('battle.blocked'),
        color: '#aad4ff',
        fontSize: bodySize(22),
      });
    }
    if (result.heartsLost > 0) {
      this.animations.showHeroHurt(result.heartsLost, 120);
      if (strong) this.cameras.main.shake(120, 0.005);

      // Po pudle wróg już milczy — kwestia z pudła leciała do końca (W-78).
      if (!tauntAfterHit) {
        this.time.delayedCall(strong ? 950 : 750, () => this.finishEnemyTurn());
        return;
      }

      // Wróg przechwala się po animacji utraty serca (W-76), a tura gracza
      // zaczyna się dopiero po skończeniu kwestii (albo po bezpieczniku 3 s).
      const enemy = currentEnemy(this.battle);
      this.time.delayedCall(TAUNT_AFTER_HURT_MS, () => {
        if (!this.sys.isActive()) return;
        this.voice.sayTaunt(enemy, () => this.finishEnemyTurn());
      });
      return;
    }

    if (strong) this.cameras.main.shake(120, 0.005);

    this.time.delayedCall(strong ? 950 : 750, () => this.finishEnemyTurn());
  }

  /** Zaczyna kwestię po pudle (W-78) i zwraca jej numer. */
  private beginMissTaunt(): number {
    this.missTauntId += 1;
    this.missTauntFinished = false;
    this.missTauntWaiters = [];
    return this.missTauntId;
  }

  /** Kończy kwestię po pudle; budzi turę wroga, jeśli na nią czekała. */
  private finishMissTaunt(id: number = this.missTauntId): void {
    if (id !== this.missTauntId || this.missTauntFinished) return;
    this.missTauntFinished = true;
    const waiters = this.missTauntWaiters;
    this.missTauntWaiters = [];
    for (const waiter of waiters) waiter();
  }

  /** Przerywa czekanie na kwestię po pudle (poprawna karta, nowa tura, restart). */
  private cancelMissTaunt(): void {
    this.missTauntId += 1;
    this.missTauntFinished = true;
    this.missTauntWaiters = [];
  }

  /** Woła `onDone` od razu, gdy kwestia po pudle się skończyła, albo po jej końcu. */
  private whenMissTauntDone(onDone: () => void): void {
    if (this.missTauntFinished) {
      onDone();
      return;
    }
    this.missTauntWaiters.push(onDone);
  }

  /** Po turze wroga: przegrana kończy runę, inaczej nowa ręka gracza. */
  private finishEnemyTurn(): void {
    if (!this.sys.isActive()) return;
    if (this.battle.status === 'lost') {
      this.finishBattle();
      return;
    }
    this.startTurn();
  }

  /** Ikona zapowiedzi nad wrogiem: miecz/tarcza/czaszka + liczba, i tarcza wroga. */
  private renderEnemyIntent(): void {
    if (this.battle.status !== 'ongoing') {
      this.hideIntent();
      return;
    }

    const action = currentEnemyAction(this.battle);
    const color =
      action.type === 'block' ? 0xaad4ff : action.type === 'strong' ? 0xff6b6b : 0xffd166;
    const painter =
      action.type === 'block' ? paintShield : action.type === 'strong' ? paintSkull : paintSword;
    const size = 26;

    this.intentIcon.clear();
    this.intentIcon.setPosition(this.intentX, this.intentY);
    painter(this.intentIcon, size, color);

    this.intentText.setText(String(action.value));
    this.intentText.setPosition(this.intentX + size + 2, this.intentY);
    this.intentText.setColor(ENEMY_NAME_COLOR);
    this.intentText.setFontSize(bodySize(20));
    this.intentIcon.setVisible(true);
    this.intentText.setVisible(true);

    // Tarcza wroga z akcji „block” — widoczna, dopóki coś pochłania.
    this.enemyShieldBadge.clear();
    if (this.battle.enemyShield > 0) {
      this.enemyShieldBadge.setPosition(this.intentX + 2, this.intentY + 30);
      paintShield(this.enemyShieldBadge, 14, 0xaad4ff);
      this.enemyShieldText.setText(`+${String(this.battle.enemyShield)}`);
      this.enemyShieldText.setPosition(this.intentX + 16, this.intentY + 30);
      this.enemyShieldBadge.setVisible(true);
      this.enemyShieldText.setVisible(true);
    } else {
      this.enemyShieldBadge.setVisible(false);
      this.enemyShieldText.setVisible(false);
    }
  }

  private hideIntent(): void {
    this.intentIcon.setVisible(false);
    this.intentText.setVisible(false);
    this.enemyShieldBadge.setVisible(false);
    this.enemyShieldText.setVisible(false);
  }

  /**
   * „Wyjdź” (W-84): zatrzymuje dźwięki i głosy wroga, zapisuje postęp słówek
   * i wraca na ekran startowy. Rekordy zostają bez zmian, bo przerwana runa
   * nie jest wygraną ani przegraną.
   */
  private leaveBattle(): void {
    if (!this.exitConfirm.isOpen()) return;
    this.exitConfirm.close();
    this.mode = 'end';
    this.answering = false;
    this.tutorial.cancel();
    this.hideCardTip();
    this.cancelMissTaunt();
    this.turnId += 1;
    this.turnPauseDone = true;
    this.turnSpeechDone = true;
    this.turnAdvanced = true;
    this.persistSave();
    cancelSpeech();
    this.voice.cut();
    this.sound.stopAll();
    this.scene.start('Menu');
  }

  /** Przycisk wyjścia: widoczny poza ekranem końca, aktywny tylko w turze gracza (W-84). */
  private refreshExitButton(): void {
    const visible = this.mode !== 'end';
    this.exitButton.setVisible(visible);
    const enabled =
      visible &&
      this.mode === 'hand' &&
      !this.turnEnding &&
      !this.answering &&
      !this.animations.isDrawAnimating;
    this.exitButton.setEnabled(enabled);
  }

  /** Okienko „Talia” z trzema listami pogrupowanych kart. */
  private openDeck(): void {
    if (this.mode !== 'hand' || this.deckOverlay.isOpen()) return;
    this.tutorial.cancel();
    this.hideCardTip();
    this.deckOverlay.show(deckGroups(this.deck));
  }

  /** Zapisuje zapis z bieżącym postępem słówek. */
  private persistSave(): void {
    this.save = { ...this.save, words: this.progress };
    writeSave(this.save);
  }


  /** Dotknięcie karty: w walce zagrywa kartę, po walce bierze nagrodę. */
  private onCardButton(index: number): void {
    this.visitor?.hideBubble();
    if (this.mode === 'reward') {
      this.pickReward(index);
      return;
    }
    if (this.mode !== 'hand' || this.answering || this.turnEnding) return;

    const handCard = this.deck.hand[index];
    if (handCard === undefined || isCardBlocked(this.deck, handCard.id)) return;
    this.activeCardIndex = index;
    const source = this.cardViews[this.activeCardIndex];
    this.activeCardSource = source === undefined
      ? { x: this.scale.width / 2, y: this.scale.height - 10 }
      : { x: source.root.x, y: source.root.y };

    const question = questionById(
      this.rng,
      { words: this.words, sentences: [] },
      handCard.wordId,
      handCard.kind,
    );
    if (question === null) {
      // Słowo zniknęło z danych — karta przepada, ale gra idzie dalej.
      this.deck = blockCard(this.deck, handCard.id);
      this.renderHand();
      this.afterCard();
      return;
    }

    this.currentWordId = handCard.wordId;
    this.usedWordIds = [handCard.wordId];
    this.wordIndex = 0;
    this.wordsCorrect = 0;
    this.cardCritic = false;
    this.showQuestion(question, handCard);
  }

  /** „Uderz”/„Zagraj” po trafionym słowie: karta działa z obecną siłą (W-85). */
  private onHit(): void {
    if (this.mode !== 'answer' || this.questionModal.phase !== 'choice' || this.answering) return;
    this.answering = true;
    this.questionModal.setChoiceEnabled(false);
    this.playCorrectCard();
  }

  /** „Ryzykuj” po trafionym słowie: kolejne słowo za mocniejszą kartę (W-85). */
  private onRisk(): void {
    if (this.mode !== 'answer' || this.questionModal.phase !== 'choice' || this.answering) return;
    const handCard = this.activeCard;
    if (handCard === null) return;
    if (this.wordsCorrect >= MAX_WORDS_PER_CARD) return;

    this.questionModal.setChoiceEnabled(false);
    this.cancelSpeechSafe();
    const excluded = [
      ...this.deck.hand.map((card) => card.wordId),
      ...this.usedWordIds,
    ];
    const word = pickChapterWord(this.rng, this.words, this.chapter, this.progress, excluded);
    const nextQuestion = questionById(
      this.rng,
      { words: this.words, sentences: [] },
      word.id,
      'pl-en',
    );
    this.wordIndex = this.wordsCorrect;
    this.currentWordId = word.id;
    this.usedWordIds.push(word.id);
    if (nextQuestion === null) {
      // Brak danych do pytania: karta gra z obecną siłą, żeby gra szła dalej.
      this.answering = true;
      this.playCorrectCard();
      return;
    }
    this.showQuestion(nextQuestion, handCard);
  }

  private cancelSpeechSafe(): void {
    if (isSpeechSupported()) cancelSpeech();
  }

  /** Rozlicza odpowiedź na bieżące słowo karty (W-85). */
  private answer(index: number): void {
    const question = this.question;
    const handCard = this.activeCard;
    if (
      question === null ||
      handCard === null ||
      this.answering ||
      this.mode !== 'answer' ||
      this.questionModal.phase !== 'question' ||
      this.battle.status !== 'ongoing'
    ) {
      return;
    }
    this.answering = true;

    const enemy = currentEnemy(this.battle);
    const enemiesBefore = enemiesRemaining(this.battle);
    const isCorrect = index === question.correctIndex;
    const answerMs = this.time.now - this.questionShownAt;
    const wordId = this.currentWordId;
    const criticHit = isCorrect && isCriticAnswer(this.progress, wordId, answerMs);

    const noted = recordAnswers(
      { words: this.progress, days: this.save.days },
      { game: 'arena', [isCorrect ? 'right' : 'wrong']: [wordId], countsToday: isCorrect },
    );
    this.progress = noted.words;
    this.save = { ...this.save, ...noted };
    // Każda odpowiedź zapisuje postęp słowa i stopień (W-85, W-96).
    this.persistSave();
    // Słowo znika z kolejki pomylonych dopiero po odpowiedzi (W-86).
    this.deck = resolveMistakeWord(this.deck, wordId);

    this.questionModal.disableAnswers();

    if (isCorrect) {
      if (criticHit) this.cardCritic = true;
      this.wordsCorrect += 1;
      this.tauntFlow = recordCorrect(this.tauntFlow);
      this.cancelMissTaunt();

      if (this.wordsCorrect >= MAX_WORDS_PER_CARD) {
        // Trzecie trafione słowo: karta gra się sama (W-85).
        this.playCorrectCard();
      } else {
        // Po 1. i 2. słowie gracz wybiera: uderzyć czy ryzykować.
        this.showChoice();
      }
      return;
    }

    // Pudło: słowo wraca w następnej turze (W-86).
    this.tauntFlow = recordMiss(this.tauntFlow);
    this.deck = addMistakeWord(this.deck, wordId);
    const missedOnFirst = this.wordsCorrect === 0;
    if (missedOnFirst) {
      this.deck = blockCard(this.deck, handCard.id);
    }

    const result = playCard(this.battle, {
      card: handCard.card,
      wordsCorrect: this.wordsCorrect,
      missed: true,
      critic: false,
    });
    this.battle = result.battle;
    this.heartLost ||= result.heartsLost > 0;
    this.beginMissFlow(question, enemy, enemiesBefore, result, handCard, missedOnFirst);
  }

  /** Karta zagrana po trafionych słowach: efekty, animacja i głos wroga. */
  private playCorrectCard(): void {
    const handCard = this.activeCard;
    if (handCard === null) return;
    const enemy = currentEnemy(this.battle);
    const enemiesBefore = enemiesRemaining(this.battle);
    const result = playCard(this.battle, {
      card: handCard.card,
      wordsCorrect: this.wordsCorrect,
      missed: false,
      critic: this.cardCritic,
    });
    this.battle = result.battle;

    this.questionModal.hide();
    this.cancelMissTaunt();

    this.applyPlayedCard(result, handCard, enemy, enemiesBefore, true);

    // Nowa tura: karty wrócą dopiero, gdy minie pauza i skończy się mowa wroga.
    const turn = this.turnId + 1;
    this.turnId = turn;
    this.turnPauseDone = false;
    this.turnSpeechDone = isMuted();
    this.turnAdvanced = false;

    this.showAnswerFeedback(result, enemy);

    playSfx(this, result.enemyDefeated || result.critic ? 'special' : 'correct');

    const strongHit = result.critic || result.strength >= MAX_WORDS_PER_CARD;
    this.animations.playAttack(this.hero, this.enemy, strongHit);
    this.playHitEffect(strongHit);
    this.voice.sayCry(enemy, strongHit, turn);

    this.time.delayedCall(result.pauseMs, () => {
      if (turn !== this.turnId) return;
      this.turnPauseDone = true;
      this.tryAdvanceTurn();
    });
  }

  /**
   * Wspólna część zagrania karty (trafiona karta i pudło przy ryzyku):
   * karta schodzi z ręki, trafia na stół, pokazuje napisy i nagrodę.
   * `afterTable` wołane tuż po położeniu karty na stole (animacje pudła).
   */
  private applyPlayedCard(
    result: ReturnType<typeof playCard>,
    handCard: HandCard,
    enemy: Enemy,
    enemiesBefore: number,
    moveCard: boolean,
    afterTable?: () => void,
  ): void {
    if (moveCard) {
      // Karta schodzi z ręki, a efekt „dobierz” od razu dokłada karty.
      const played = playFromHand(
        this.deck,
        handCard.id,
        result.drawCount,
        this.rng,
        {
          words: this.words,
          chapter: this.chapter,
          progress: this.progress,
          useMistakeQueue: false,
        },
      );
      this.deck = played.deck;
      this.animations.setPendingDraws(played.drawn.map((card) => card.id));
      if (played.shuffled) this.animations.animateShuffle();

      const miniIndex = this.table.played.length;
      this.table = recordPlay(this.table, handCard.card, result.allyBonus, {
        damage: result.damage,
        shield: result.shieldGained,
        hearts: result.healed,
        draw: result.drawCount,
      });
      this.tableArea.setItems(this.table.played, this.activeCardSource);
      this.cardViews[this.activeCardIndex]?.setVisible(false);
      this.animations.showCardPopups(result, handCard.card, miniIndex);
    }
    afterTable?.();

    this.pendingReward = result.enemyDefeated && result.status === 'ongoing';
    if (result.enemyDefeated) {
      this.pendingSummary = result.summary;
      // Pierwsza walka pierwszej runy: po pokonaniu wroga podpowiedzi nie wrócą.
      if (!this.save.tutorialSeen) this.tutorial.markSeen();
    }

    // Po pokonaniu wroga pasek zostaje na zerze do końca pauzy — nowy wróg
    // pojawia się dopiero przy następnej ręce.
    this.healthBar.setValue(result.enemyDefeated ? 0 : this.battle.enemyHp, enemy.hp);
    this.updateStatus(enemiesRemaining(this.battle) < enemiesBefore);
    this.updatePiles(false);
    if (!result.enemyDefeated) this.renderEnemyIntent();
  }

  /**
   * Pudło: najpierw okienko pokazuje i czyta parę „kurtka = jacket” przez
   * min. 2 s (W-87), dopiero potem zamyka się i wróg mówi jedną kwestię.
   */
  private beginMissFlow(
    question: Question,
    enemy: Enemy,
    enemiesBefore: number,
    result: ReturnType<typeof playCard>,
    handCard: HandCard,
    missedOnFirst: boolean,
  ): void {
    this.answering = true;
    playSfx(this, 'wrong');
    // Nowa para słów nie może się nakładać na poprzednią kwestię wroga (W-87).
    this.cancelMissTaunt();
    this.voice.cut();
    this.showMissPair(question);

    const token = this.missPairId + 1;
    this.missPairId = token;
    waitForWordPairReveal(this, question.en, () => {
      if (!this.sys.isActive() || token !== this.missPairId) return;
      this.questionModal.hide();
      this.finishMissFlow(enemy, enemiesBefore, result, handCard, missedOnFirst);
    });
  }

  /** Po parze słów: skutki pudła, jedna kwestia wroga i powrót do gry. */
  private finishMissFlow(
    enemy: Enemy,
    enemiesBefore: number,
    result: ReturnType<typeof playCard>,
    handCard: HandCard,
    missedOnFirst: boolean,
  ): void {
    if (!this.sys.isActive()) return;

    if (missedOnFirst) {
      // Karta zostaje w ręce przygaszona i zablokowana do końca tury.
      this.cardViews[this.activeCardIndex]?.setBlocked(true);
      this.cardViews[this.activeCardIndex]?.setEnabled(false);
      if (result.heartsLost > 0) this.animations.showHeroHurt(result.heartsLost);
      this.feedback.setText(text('battle.cardBlocked')).setColor(FEEDBACK_BAD).setVisible(true);
    } else if (!result.cardPlayed && result.heartsLost > 0) {
      this.animations.showHeroHurt(result.heartsLost);
    }

    const playedCard = !missedOnFirst && result.cardPlayed;
    this.applyPlayedCard(result, handCard, enemy, enemiesBefore, playedCard, () => {
      if (playedCard) {
        // Pudło przy ryzyku: karta działa z siłą x1, bez dodatkowego okrzyku.
        if (result.heartsLost > 0) this.animations.showHeroHurt(result.heartsLost);
        if (result.damage > 0) {
          this.animations.playAttack(this.hero, this.enemy, false);
          this.playHitEffect(false);
        }
      }
    });

    // Po parze słów wróg mówi jedną kwestię (W-77, W-87). Przy przegranej milczy.
    if (result.status === 'ongoing') {
      const missId = this.beginMissTaunt();
      this.time.delayedCall(TAUNT_AFTER_HURT_MS, () => {
        if (
          !this.sys.isActive() ||
          this.battle.status !== 'ongoing' ||
          this.missTauntId !== missId
        ) {
          this.finishMissTaunt(missId);
          return;
        }
        this.voice.sayTaunt(enemy, () => this.finishMissTaunt(missId));
      });
    }

    const turn = this.turnId + 1;
    this.turnId = turn;
    this.turnPauseDone = false;
    this.turnSpeechDone = true;
    this.turnAdvanced = false;
    this.time.delayedCall(350, () => {
      if (turn !== this.turnId) return;
      this.turnPauseDone = true;
      this.tryAdvanceTurn();
    });
  }

  /** Układa komunikat po trafionej karcie. */
  private showAnswerFeedback(
    result: ReturnType<typeof playCard>,
    enemy: Enemy,
  ): void {
    const line = result.enemyDefeated
      ? text('battle.enemyDefeated', { name: enemyName(enemy) })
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
    if (playableCards(this.deck).length === 0) {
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

  /** Cisza od przycisku wyciszenia: ucina nagranie i mowę, żeby tura szła dalej. */
  private hushVoices(): void {
    this.voice.cut();
    this.markSpeechDone(this.turnId);
    this.voice.finishTaunt();
  }

  /** Ekran nagrody: trzy duże karty do wyboru po pokonaniu albo ucieczce wroga. */
  private showReward(fled = false): void {
    this.mode = 'reward';
    this.answering = false;
    this.question = null;
    this.activeCard = null;
    this.rewardPicked = false;
    this.tutorial.cancel();
    this.hideCardTip();
    this.questionModal.hideAnswerButtons();
    this.voice.hideCry();
    this.deckOverlay.hide();
    this.deckButton.setVisible(false);
    this.endTurnButton.setVisible(false);
    this.hideIntent();

    // Pokonany wróg znika razem z paskiem życia — ekran mówi, że walka jest wygrana.
    this.enemy.setVisible(false);
    this.enemyName.setVisible(false);
    this.healthBar.setVisible(false);
    this.tableArea.setItems([], null);
    this.tableArea.hide();
    this.drawPileView.setVisible(false);
    this.discardPileView.setVisible(false);
    this.table = resetTurn(this.table);

    const summary = this.pendingSummary ?? this.battle.summary;
    this.questionText
      .setText(text(fled ? 'visitor.scared' : 'battle.won'))
      .setColor(FEEDBACK_GOOD)
      .setVisible(true);
    this.feedback
      .setOrigin(0.5, 0)
      .setText(
        [
          ...(fled
            ? [text('visitor.scaredNote')]
            : [
                text('battle.summaryDamage', { n: summary.damageDealt }),
                text('battle.summaryCombo', { n: summary.bestCombo }),
              ]),
          text('battle.rewardHint'),
        ].join('\n'),
      )
      .setColor(FEEDBACK_GOOD)
      .setVisible(true);

    this.rewardCards = pickRewardCards(this.rng, CARDS, STARTING_DECK).map((card) =>
      forgedCard(this.save.forge, card),
    );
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
    this.feedback.setVisible(false);
    playSfx(this, 'correct');
    if (!this.scared && enemiesRemaining(this.battle) > 1 && this.scare.isTime()) this.scareEnemy();
    else this.startTurn();
  }

  /** Czekuś wchodzi na środek, a wróg ucieka: wygrana bez walki (W-181). */
  private scareEnemy(): void {
    this.scared = true;
    this.mode = 'scare';
    this.questionText.setVisible(false);
    this.showEnemy();
    this.hideIntent();
    this.layout();
    const { hero, table } = layoutBattle(this.scale.width, 0);
    this.scare.play({
      hat: visitorHat(this.save.visitor),
      enemy: this.enemy,
      x: rectCenterX(table),
      groundY: bottom(hero),
      onRun: () => {
        this.enemyName.setVisible(false);
        this.healthBar.setVisible(false);
      },
      onDone: () => {
        this.battle = enemyFlees(this.battle);
        this.showReward(true);
      },
    });
  }

  /** Koniec runy: chowamy karty, pokazujemy podsumowanie, rekordy i „Jeszcze raz”. */
  private finishBattle(): void {
    if (this.mode === 'end') return;
    this.mode = 'end';
    this.answering = false;
    const won = this.battle.status === 'won';

    playSfx(this, won ? 'win' : 'wrong');

    this.question = null;
    this.activeCard = null;
    this.questionText.setVisible(false);
    this.feedback.setVisible(false);
    this.status.setVisible(false);
    this.tutorial.cancel();
    this.hideCardTip();
    this.deckOverlay.hide();
    this.deckButton.setVisible(false);
    this.endTurnButton.setVisible(false);
    this.muteButton.setVisible(false);
    this.tableArea.hide();
    this.drawPileView.setVisible(false);
    this.discardPileView.setVisible(false);
    this.table = resetTurn(this.table);
    this.voice.hideCry();
    this.hitEffects.clear();
    this.questionModal.hideAnswerButtons();
    this.hideCards();
    this.enemy.setVisible(false);
    this.enemyName.setVisible(false);
    this.healthBar.setVisible(false);
    this.hero.setVisible(false);
    this.hideIntent();
    this.questionModal.hide();

    // Rekordy zapisujemy na końcu runy: najdłuższe combo i (przy wygranej) czas.
    const runMs = won ? Math.max(0, this.time.now - this.runStartedAt) : null;
    const update = updateRecords(this.save.records, {
      combo: this.battle.maxCombo,
      runMs,
    });
    let finished: SaveData = { ...this.save, records: update.records, words: this.progress };
    if (won && !this.heartLost) finished = withAchievementFlag(finished, 'cleanWin');
    if (won && countUpgradedCards(this.deck) >= FORGED_DECK_CARDS) {
      finished = withAchievementFlag(finished, 'forgedWin');
    }
    const award = awardAchievements(finished, localDateKey(new Date()));
    this.save = award.save;
    writeSave(this.save);
    this.achievementBanner.show(award);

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
    this.backButton.setLabel(text('battle.back'));
    this.backButton.setTone('normal');
    this.backButton.setVisible(true);
    this.backButton.setEnabled(true);

    this.layout();
    if (won) this.dance.maybeShow(award);
  }

  /** Serca, tarcza, combo i licznik wrogów na górnym pasku. */
  private updateStatus(flashEnemiesLeft = false): void {
    this.status.setValues(this.battle.playerHp, this.battle.shield, this.battle.combo);
    this.status.setEnemiesLeft(enemiesRemaining(this.battle), flashEnemiesLeft);
    this.status.setVisible(this.mode !== 'end');
  }

  /** Liczby na stosach: do dobrania i odrzucone. */
  private updatePiles(animateShuffleHint: boolean): void {
    this.drawPileView.setCount(this.deck.drawPile.length);
    const top = this.deck.discardPile[this.deck.discardPile.length - 1]?.card ?? null;
    this.discardPileView.setTopCard(top);
    this.discardPileView.setCount(this.deck.discardPile.length);
    if (animateShuffleHint && this.deck.drawPile.length > 0) {
      this.drawPileView.setVisible(true);
    }
  }

  /**
   * Układa ekran walki w stałej rozdzielczości logicznej 960×540.
   * Wszystkie prostokąty liczy `systems/layout.ts` (testowane w Vitest),
   * a scena tylko przypisuje je do obiektów.
   */
  private layout(): void {
    updateTextResolution(this);
    const width = this.scale.width;
    const height = this.scale.height;
    const centerX = Math.round(width / 2);
    this.handCenterX = centerX;

    const handCount = this.mode === 'reward'
      ? Math.max(1, Math.min(3, this.rewardCards.length))
      : this.deck.hand.length;
    const l = layoutBattle(width, handCount);

    // --- Tło areny pod wszystkimi obiektami sceny (W-114) ---
    this.backdrop.layout(
      l,
      height,
      this.mode === 'reward' || this.mode === 'end',
      this.mode === 'scare',
    );

    // --- Czekuś na widowni, między bohaterem a stołem (W-167) ---
    const visitorLeft = l.hero.x + l.hero.width;
    const visitorRight = l.table.x - 8;
    this.visitor?.setVisible(
      this.mode !== 'scare' &&
        this.mode !== 'reward' &&
        this.mode !== 'end' &&
        visitorRight - visitorLeft >= VISITOR_SIZE,
    );
    this.visitor?.setPosition((visitorLeft + visitorRight) / 2, VISITOR_WALL_Y);

    // --- Górny pasek y 0–50: serca, tarcza, combo | Talia, dźwięk (44×44) ---
    this.muteButton.setRect(
      rectCenterX(l.muteButton),
      rectCenterY(l.muteButton),
      CONTROL_SIZE,
      CONTROL_SIZE,
    );
    this.deckButton.setRect(
      rectCenterX(l.deckButton),
      rectCenterY(l.deckButton),
      CONTROL_SIZE,
      CONTROL_SIZE,
      MIN_BODY_SIZE,
    );
    this.deckButton.setEnabled(this.mode === 'hand');
    this.exitButton.setRect(
      rectCenterX(l.exitButton),
      rectCenterY(l.exitButton),
      CONTROL_SIZE,
      CONTROL_SIZE,
    );
    this.status.setRect(l.status.x, rectCenterY(l.status), l.status.width, CONTROL_SIZE);
    this.status.setEnemiesLeftPlace(rectCenterX(l.enemiesLeft), rectCenterY(l.enemiesLeft));

    // --- Napis „Twoja tura...” nad stołem (na nagrodzie: duże „Wygrana!”) ---
    const promptFont = bodySize(this.mode === 'reward' ? 32 : 24);
    this.questionText
      .setFontSize(promptFont)
      .setWordWrapWidth(l.prompt.width)
      .setPadding(Math.max(2, Math.round(promptFont * 0.12)))
      .setPosition(rectCenterX(l.prompt), l.prompt.y);
    const promptBottom = Math.round(this.questionText.getBounds().bottom);

    // --- Stół na środku areny, maks. 420 px szerokości ---
    this.tableArea.setRect(
      rectCenterX(l.table),
      rectCenterY(l.table),
      l.table.width,
      l.table.height,
    );
    this.tableArea.setVisible(this.mode === 'hand' || this.mode === 'answer');

    // --- Bohater po lewej, wróg po prawej: nazwa nad paskiem, oba nad sprite'em ---
    const spriteScale = Math.max(1, Math.round(SPRITE_SIZE / TILE_SIZE));
    this.hero
      .setScale(spriteScale)
      .setPosition(rectCenterX(l.hero), rectCenterY(l.hero));
    this.enemy
      .setScale(spriteScale)
      .setPosition(rectCenterX(l.enemySprite), rectCenterY(l.enemySprite));
    this.enemyName
      .setFontSize(24)
      .setWordWrapWidth(l.enemyName.width)
      .setPosition(rectCenterX(l.enemyName), bottom(l.enemyName));
    this.healthBar.setRect(
      l.enemyHealth.x,
      l.enemyHealth.y,
      l.enemyHealth.width,
      l.enemyHealth.height,
    );

    // --- Dymek okrzyku: przy głowie wroga, rośnie w lewo ---
    this.spriteHalf = SPRITE_SIZE / 2;
    const cryFont = bodySize(24);
    this.cryFont = cryFont;
    const cryMaxWidth = Math.round(Math.min(320, l.table.x - l.hero.x - 16));
    this.voice.setBubbleLayout(this.spriteHalf, 8, cryFont, cryMaxWidth);

    // --- Stosy 90×126 w dolnych rogach, podpis pod stosem ---
    this.drawPileView.setRect(
      rectCenterX(l.drawPile),
      rectCenterY(l.drawPile),
      l.drawPile.width,
      l.drawPile.height,
    );
    this.discardPileView.setRect(
      rectCenterX(l.discardPile),
      rectCenterY(l.discardPile),
      l.discardPile.width,
      l.discardPile.height,
    );
    this.drawPoint = { x: rectCenterX(l.drawPile), y: rectCenterY(l.drawPile) };
    this.discardPoint = { x: rectCenterX(l.discardPile), y: rectCenterY(l.discardPile) };

    // --- Przycisk „Koniec tury” nad stosem odrzuconych (prawy dół) ---
    const endTurnWidth = 120;
    const endTurnHeight = 56;
    this.endTurnButton.setRect(
      width - 12 - endTurnWidth / 2,
      l.discardPile.y - 8 - endTurnHeight / 2,
      endTurnWidth,
      endTurnHeight,
      MIN_BODY_SIZE,
    );

    // --- Ikona zapowiedzi akcji wroga na lewo od nazwy wroga ---
    this.intentX = l.enemyName.x - 8 - 30;
    this.intentY = rectCenterY(l.enemyName);

    // --- Ręka y 260–530: karty 170×250, między stosami ---
    this.handTop = l.cards[0]?.y ?? l.hand.y + 20;
    this.handSlots = l.cards.map((card) => ({
      x: rectCenterX(card),
      y: rectCenterY(card),
    }));
    this.animations.setLayout(
      this.spriteHalf,
      this.handCenterX,
      this.handTop,
      this.drawPoint,
      this.discardPoint,
    );
    for (let index = 0; index < this.cardViews.length; index += 1) {
      const view = this.cardViews[index]!;
      const card = l.cards[index];
      if (card === undefined) continue;
      view.setRect(rectCenterX(card), rectCenterY(card), CARD_WIDTH, CARD_HEIGHT);
      view.root.setAngle(0);
      view.root.setDepth(100 + index);
    }

    // --- Komunikat: nad ręką albo pod tytułem nagrody ---
    this.feedback.setFontSize(24).setWordWrapWidth(width - 24);
    if (this.mode === 'reward') {
      this.feedback.setPosition(centerX, promptBottom + 8);
    } else {
      const cardsTop = l.cards[0]?.y ?? l.hand.y + 20;
      this.feedback.setPosition(centerX, cardsTop - 6);
    }

    // --- Napis kończący runę i przycisk „Jeszcze raz” ---
    this.endText
      .setFontSize(titleSize(32))
      .setWordWrapWidth(width - 24)
      .setPosition(centerX, Math.round(height * 0.4));

    this.achievementBanner.setPosition(centerX, Math.round(height * 0.6) + 84);

    const endButtonWidth = Math.min(width - 24, 560);
    const endButtons = layoutChoiceButtons(
      centerX - endButtonWidth / 2,
      Math.round(height * 0.6),
      endButtonWidth,
      64,
      16,
    );
    this.restartButton.setRect(
      rectCenterX(endButtons[0]),
      rectCenterY(endButtons[0]),
      endButtons[0].width,
      endButtons[0].height,
      bodySize(24),
    );
    this.backButton.setRect(
      rectCenterX(endButtons[1]),
      rectCenterY(endButtons[1]),
      endButtons[1].width,
      endButtons[1].height,
      bodySize(24),
    );

    this.questionModal.layout(centerX, width, height, width - 24, 12, 8);
    this.exitConfirm.layout(centerX, width, height);
    if (this.deckOverlay.isOpen()) this.deckOverlay.layout();
    this.tutorial.refreshOnLayout();
    if (this.mode === 'hand' || this.mode === 'answer') this.renderEnemyIntent();
    this.refreshExitButton();
  }

  /**
   * Losuje efekt (albo dwa różne przy mocnym ciosie), rysuje go na wrogu
   * i gra jego dźwięk. Efekty są tylko ozdobą: nie opóźniają tury.
   */
  private playHitEffect(special: boolean): void {
    const ids = special
      ? pickSpecialEffects(this.rng, EFFECTS.effects)
      : [pickHitEffect(this.rng, EFFECTS.effects)];
    const comicWord = ids.includes('comic')
      ? pickComicWord(this.rng, localizedList(EFFECTS.comicWords, getUiLang()))
      : '';

    this.hitEffects.play(ids, this.enemy, {
      baseScale: this.enemy.scaleX,
      headX: this.enemy.x,
      headY: this.enemy.y - this.spriteHalf - 12,
      fontSize: this.cryFont,
      comicWord,
    });

    // Dźwięki efektów grają chwilę po głównym odgłosie trafienia, żeby się nie zlewały.
    ids.forEach((id, index) => playSfx(this, id, 40 + index * 90));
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
