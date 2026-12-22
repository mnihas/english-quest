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
import {
  MAX_WORDS_PER_CARD,
  WRONG_ANSWER_VIEW_MS,
  beginTurn,
  createBattle,
  currentEnemy,
  enemiesRemaining,
  isCriticAnswer,
  playCard,
} from '../systems/battle';
import type { BattleState } from '../systems/battle';
import { cardChoicePreview, cardDealsDamage } from '../systems/cardChoice';
import { currentEnemyAction, resolveEnemyTurn } from '../systems/combat';
import { cardArtTextureKey, uniqueCardArt } from '../systems/cardArt';
import { cardHint, cardName, cardText, enemyName } from '../systems/cardText';
import {
  HAND_LIMIT,
  HAND_SIZE,
  addCard,
  addMistakeWord,
  blockCard,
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
import { pickWord, recordAnswer } from '../systems/difficulty';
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
  WORD_RATE_NORMAL,
  cancelSpeech,
  estimateSpeechMs,
  isSpeechSupported,
  speakEnglish,
  speakPolish,
  speakWord,
} from '../systems/speech';
import type { WordSpeechMode } from '../systems/speech';
import { localizedList } from '../systems/i18n';
import { areEnemyBubblesEnabled, getUiLang } from '../systems/settings';
import { SFX_KEYS, SFX_VOLUME, isMuted, toggleMuted } from '../systems/sfx';
import type { SfxName } from '../systems/sfx';
import {
  createTauntFlow,
  planEnemyTurnTaunts,
  recordCorrect,
  recordMiss,
} from '../systems/taunts';
import type { TauntFlow } from '../systems/taunts';
import { text } from '../systems/texts';
import type {
  DeckCard,
  DeckData,
  EnemiesData,
  EffectsData,
  Enemy,
  WordsData,
} from '../systems/types';
import {
  createEnemyVoiceMemory,
  emptyVoiceManifest,
  getVoiceManifest,
  pickEnemyTauntLine,
  pickEnemyVoiceLine,
  voiceFileFor,
} from '../systems/voices';
import type { EnemyVoiceLine, EnemyVoiceMemory, VoiceManifest } from '../systems/voices';
import { BattleStatus } from '../ui/statusBar';
import { HealthBar } from '../ui/healthBar';
import { HitEffectPlayer } from '../ui/hitEffects';
import { CardView } from '../ui/cardView';
import { BattleChoice } from '../ui/choicePanel';
import { DeckOverlay } from '../ui/deckOverlay';
import { factionColor } from '../ui/factions';
import { spawnFloatingText } from '../ui/floatingText';
import { HintBubble } from '../ui/hintBubble';
import { paintExitIcon, paintMutedIcon, paintSpeakerIcon } from '../ui/icons';
import { paintShield, paintSkull, paintSword } from '../ui/cardIcons';
import { PixelButton } from '../ui/pixelButton';
import { PileView } from '../ui/pileView';
import { SpeechBubble } from '../ui/speechBubble';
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
import { crispText, updateTextResolution } from '../ui/textResolution';
import {
  MIN_BODY_SIZE,
  TEXT_COLORS,
  bodySize,
  bodyStyle,
  cardNameStyle,
  smallStyle,
  titleSize,
  titleStyle,
} from '../ui/textStyles';

const wordsData = rawWords as unknown as WordsData;
const ENEMIES = parseEnemies(rawEnemies as unknown as EnemiesData);
const EFFECTS = parseEffects(rawEffects as unknown as EffectsData);
const DECK_DATA = rawDeck as unknown as DeckData;
const CARDS = DECK_DATA.cards;
const STARTING_DECK = DECK_DATA.startingDeck;

/** Słowa do kart: rozdział 3 podręcznika; powtórki pilnuje difficulty.ts. */
const CARD_WORDS = wordsData.words.filter((word) => word.unit === 3);

const BACKGROUND = 0x14121f;
const QUESTION_COLOR = TEXT_COLORS.question;
const ENEMY_NAME_COLOR = TEXT_COLORS.title;
const FEEDBACK_GOOD = TEXT_COLORS.good;
const FEEDBACK_BAD = TEXT_COLORS.bad;
const FEEDBACK_CRIT = TEXT_COLORS.crit;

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
 * więc po tym czasie pokazujemy następną kartę, zamiast czekać bez końca.
 */
const SPEECH_START_TIMEOUT_MS = 1200;

/**
 * Ile czekamy na pobranie i zdekodowanie nagrania głosu, zanim wrócimy
 * do mowy przeglądarki. Bez tego wolna sieć zawiesiłaby turę.
 */
const VOICE_LOAD_TIMEOUT_MS = 4000;

/**
 * Po ilu milisekundach od ciosu wróg się przechwala (kończy się wtedy
 * czerwony błysk i napis „-N” — W-76).
 */
const TAUNT_AFTER_HURT_MS = 360;

/** Najdłuższy czas przechwałki (ms) — po nim tura gracza rusza mimo wszystko. */
const TAUNT_MAX_MS = 3000;

/** Co teraz robi ekran: pokazuje rękę, czeka na odpowiedź, daje nagrodę albo kończy runę. */
type BattleMode = 'hand' | 'answer' | 'enemy' | 'reward' | 'end';

/** Położenie karty w wachlarzu ręki — do animacji dobierania. */
interface HandSlot {
  x: number;
  y: number;
}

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
  private question: Question | null = null;
  private activeCard: HandCard | null = null;
  private answering = false;
  private mode: BattleMode = 'hand';
  private questionShownAt = 0;
  /** Faza okienka odpowiedzi: pytanie, wybór „Uderz/Ryzykuj” albo para po pudle. */
  private modalPhase: 'question' | 'choice' | 'miss' = 'question';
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
  private dotsX = 0;
  private dotsY = 0;
  private runStartedAt = 0;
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
  private cryBubble!: SpeechBubble;
  private hitEffects!: HitEffectPlayer;
  private cryText: string | null = null;
  private voiceMemory: EnemyVoiceMemory = createEnemyVoiceMemory();
  private voiceGeneration = 0;
  private activeVoice: Phaser.Sound.BaseSound | null = null;
  private tauntFinish: (() => void) | null = null;
  /** Kwestie wroga w tej turze: plan dla tury wroga (W-77, W-78). */
  private tauntFlow: TauntFlow = createTauntFlow();
  /** Numer bieżącej kwestii po pudle — stare timery nie zamykają nowej (W-78). */
  private missTauntId = 0;
  private missTauntFinished = true;
  private missTauntWaiters: (() => void)[] = [];
  private voiceManifest: VoiceManifest | null = null;
  private turnId = 0;
  private turnPauseDone = true;
  private turnSpeechDone = true;
  private turnAdvanced = true;
  private spriteHalf = 32;
  private layoutGap = 12;
  private cryFont = MIN_BODY_SIZE;
  private cryMaxWidth = 200;

  private muteButton!: PixelButton;
  private deckButton!: PixelButton;
  private exitButton!: PixelButton;
  private exitBackdrop!: Phaser.GameObjects.Rectangle;
  private exitPanel!: Phaser.GameObjects.Graphics;
  private exitTitle!: Phaser.GameObjects.Text;
  private exitBody!: Phaser.GameObjects.Text;
  private exitStayButton!: PixelButton;
  private exitLeaveButton!: PixelButton;
  private exitConfirmOpen = false;
  private drawAnimating = false;
  private drawAnimToken = 0;
  private restartButton!: PixelButton;
  private answerButtons: PixelButton[] = [];
  private pronounceButton!: PixelButton;
  private slowPronounceButton!: PixelButton;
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
  private pendingDrawIds: string[] = [];
  private handSlots: HandSlot[] = [];

  private handTop = 0;
  private handCenterX = 0;
  private drawPoint = { x: 0, y: 0 };
  private discardPoint = { x: 0, y: 0 };

  private modalBackdrop!: Phaser.GameObjects.Rectangle;
  private modalPanel!: Phaser.GameObjects.Graphics;
  private modalTitle!: Phaser.GameObjects.Text;
  private modalWord!: Phaser.GameObjects.Text;
  private modalHint!: Phaser.GameObjects.Text;
  private modalDots!: Phaser.GameObjects.Graphics;
  private choiceButtons!: BattleChoice;

  private tutorialHint!: HintBubble;
  private cardTip!: HintBubble;
  private tutorialTimers: Phaser.Time.TimerEvent[] = [];
  private tutorialStep = -1;
  private tutorialActive = false;
  private tutorialCardIndex = 0;
  private tutorialShown = false;
  private cardTipTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('Battle');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND);
    updateTextResolution(this);
    this.answering = false;
    this.mode = 'hand';
    this.exitConfirmOpen = false;
    this.drawAnimating = false;
    this.drawAnimToken += 1;
    this.question = null;
    this.activeCard = null;
    this.modalPhase = 'question';
    this.currentWordId = '';
    this.wordIndex = 0;
    this.wordsCorrect = 0;
    this.usedWordIds = [];
    this.cardCritic = false;
    this.missPairId = 0;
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
    this.pendingDrawIds = [];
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
    this.battle = createBattle({ enemies: ENEMIES });
    this.deck = createDeck(CARDS, STARTING_DECK, this.rng);
    this.runStartedAt = this.time.now;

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

    this.cryBubble = new SpeechBubble(this);
    this.cryText = null;
    this.voiceMemory = createEnemyVoiceMemory();
    this.voiceGeneration = 0;
    this.activeVoice = null;
    this.tauntFinish = null;
    this.tauntFlow = createTauntFlow();
    this.missTauntId = 0;
    this.missTauntFinished = true;
    this.missTauntWaiters = [];
    this.voiceManifest = null;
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

    // Manifest nagrań pobieramy w tle, żeby start walki nie czekał na pliki
    // głosów. Same MP3 wchodzą dopiero przy pierwszym odtworzeniu.
    void getVoiceManifest(voiceManifestUrl()).then((manifest) => {
      this.voiceManifest = manifest;
    });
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

    // --- Okno pytania: przyciemnione tło i panel z czterema odpowiedziami ---
    this.modalBackdrop = this.add
      .rectangle(0, 0, 100, 100, 0x0a0913, 0.72)
      .setOrigin(0, 0)
      .setDepth(1500)
      .setVisible(false);
    this.modalBackdrop.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 100, 100),
      Phaser.Geom.Rectangle.Contains,
    );
    if (this.modalBackdrop.input !== null) this.modalBackdrop.input.enabled = false;

    this.modalPanel = this.add.graphics().setDepth(1501).setVisible(false);
    this.modalDots = this.add.graphics().setDepth(1502).setVisible(false);

    this.modalTitle = crispText(this, 0, 0, '', cardNameStyle(16, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    this.modalWord = crispText(this, 0, 0, '', bodyStyle(40, TEXT_COLORS.question, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(4)
      .setDepth(1502)
      .setVisible(false);

    this.modalHint = crispText(this, 0, 0, text('battle.questionWord'), smallStyle('#c9c2ff', {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1502)
      .setVisible(false);

    this.answerButtons = [0, 1, 2, 3].map((index) => {
      const button = new PixelButton(this, {
        label: '',
        onClick: () => this.answer(index),
      });
      button.root.setDepth(1503);
      return button;
    });

    this.choiceButtons = new BattleChoice(
      this,
      () => this.onHit(),
      () => this.onRisk(),
    );

    // Wymowa słówka w okienku odpowiedzi: normalnie i wolno (W-24).
    this.pronounceButton = new PixelButton(this, {
      label: text('battle.listen'),
      icon: paintSpeakerIcon,
      onClick: () => this.pronounceWord('normal'),
    });
    this.pronounceButton.root.setDepth(1503);
    this.pronounceButton.setVisible(false);

    this.slowPronounceButton = new PixelButton(this, {
      label: text('battle.listenSlow'),
      icon: paintSpeakerIcon,
      onClick: () => this.pronounceWord('slow'),
    });
    this.slowPronounceButton.root.setDepth(1503);
    this.slowPronounceButton.setVisible(false);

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
    this.tutorialHint = new HintBubble(this);
    this.cardTip = new HintBubble(this);

    this.deckButton = new PixelButton(this, {
      label: text('battle.deckButton'),
      onClick: () => this.openDeck(),
    });
    this.deckButton.root.setDepth(1100);

    this.deckOverlay = new DeckOverlay(this);

    this.restartButton = new PixelButton(this, {
      label: text('battle.restart'),
      onClick: () => this.scene.restart(),
    });
    this.restartButton.root.setDepth(1301);
    this.restartButton.setVisible(false);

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
      onClick: () => this.openExitConfirm(),
    });
    this.exitButton.root.setDepth(1100);

    this.exitBackdrop = this.add
      .rectangle(0, 0, 100, 100, 0x0a0913, 0.72)
      .setOrigin(0, 0)
      .setDepth(1600)
      .setVisible(false);
    this.exitBackdrop.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 100, 100),
      Phaser.Geom.Rectangle.Contains,
    );
    if (this.exitBackdrop.input !== null) this.exitBackdrop.input.enabled = false;
    this.exitBackdrop.on(Phaser.Input.Events.POINTER_DOWN, () => this.closeExitConfirm());

    this.exitPanel = this.add.graphics().setDepth(1601).setVisible(false);
    this.exitTitle = crispText(this, 0, 0, text('battle.exitTitle'), titleStyle(16, TEXT_COLORS.title, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1602)
      .setVisible(false);
    this.exitBody = crispText(this, 0, 0, text('battle.exitBody'), bodyStyle(24, TEXT_COLORS.body, {
        align: 'center',
      }))
      .setOrigin(0.5, 0)
      .setPadding(2)
      .setDepth(1602)
      .setVisible(false);
    this.exitStayButton = new PixelButton(this, {
      label: text('battle.exitStay'),
      onClick: () => this.closeExitConfirm(),
    });
    this.exitStayButton.root.setDepth(1603);
    this.exitStayButton.setVisible(false);
    this.exitLeaveButton = new PixelButton(this, {
      label: text('battle.exitLeave'),
      onClick: () => this.leaveBattle(),
    });
    this.exitLeaveButton.root.setDepth(1603);
    this.exitLeaveButton.setVisible(false);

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
      this.missPairId += 1;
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
      words: CARD_WORDS,
      progress: this.progress,
    });
    this.deck = result.deck;
    this.pendingDrawIds = result.drawn.map((card) => card.id);
    if (result.shuffled) this.animateShuffle();
    this.showHand();
  }

  /** Pokazuje rękę kart i czeka, aż gracz dotknie jednej z nich. */
  private showHand(): void {
    this.mode = 'hand';
    this.answering = false;
    this.question = null;
    this.activeCard = null;
    this.hideQuestionModal();
    this.hideCry();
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
    this.animateDrawnCards();
    this.maybeStartTutorial();
  }

  /**
   * Okno pytania o kolejne słowo karty: nazwa karty, kropki postępu,
   * polskie słowo i cztery angielskie odpowiedzi.
   */
  private showQuestion(question: Question, handCard: HandCard): void {
    this.mode = 'answer';
    this.answering = false;
    this.modalPhase = 'question';
    this.question = question;
    this.activeCard = handCard;
    this.questionShownAt = this.time.now;

    this.cancelTutorial();
    this.hideCardTip();
    this.deckOverlay.hide();
    this.feedback.setVisible(false);
    this.questionText.setVisible(false);

    for (const view of this.cardViews) view.setEnabled(false);

    this.modalTitle.setText(cardName(handCard.card));
    this.modalWord.setText(question.prompt);
    this.modalBackdrop.setVisible(true);
    if (this.modalBackdrop.input !== null) this.modalBackdrop.input.enabled = true;
    this.modalPanel.setVisible(true);
    this.modalTitle.setVisible(true);
    this.modalWord.setVisible(true);
    this.modalDots.setVisible(true);
    this.modalHint.setText(text('battle.questionWord')).setVisible(true);
    this.choiceButtons.hide();
    this.choiceButtons.setEnabled(false);

    for (let index = 0; index < this.answerButtons.length; index += 1) {
      const button = this.answerButtons[index]!;
      button.setVisible(true);
      button.setLabel(question.choices[index]!);
      button.setTone('normal');
      button.setEnabled(true);
    }

    // W-85: przy 1. słowie można słuchać przed odpowiedzią; przy 2. i 3.
    // przyciski wymowy pojawiają się dopiero po odpowiedzi (w fazie wyboru).
    const canListen = isSpeechSupported() && this.wordIndex === 0;
    this.pronounceButton.setVisible(canListen);
    this.pronounceButton.setEnabled(canListen);
    this.slowPronounceButton.setVisible(canListen);
    this.slowPronounceButton.setEnabled(canListen);

    this.updateStatus();
    this.layout();
  }

  /** Po trafionym słowie: dwa duże przyciski „Uderz/Zagraj” i „Ryzykuj” (W-85). */
  private showChoice(): void {
    const handCard = this.activeCard;
    if (handCard === null) return;
    this.modalPhase = 'choice';
    this.answering = false;
    this.hideAnswerButtons();
    this.modalHint.setVisible(false);
    this.choiceButtons.setEnabled(true);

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
    this.choiceButtons.show(
      {
        title: text(dealsDamage ? 'battle.hit' : 'battle.playCard'),
        effect: hitPreview.effect,
        detail: hitPreview.lethal ? text('battle.lethal') : '',
      },
      {
        title: text('battle.risk'),
        effect: riskPreview.effect,
        detail: [
          riskPreview.lethal ? text('battle.lethal') : '',
          text('battle.riskMiss'),
        ].filter((line) => line !== '').join('\n'),
      },
    );

    const canListen = isSpeechSupported();
    this.pronounceButton.setVisible(canListen);
    this.pronounceButton.setEnabled(canListen);
    this.slowPronounceButton.setVisible(canListen);
    this.slowPronounceButton.setEnabled(canListen);

    this.updateDots();
    this.layout();
  }

  /** Po pudle: w okienku para „kurtka = jacket” przez min. 2 s (W-87). */
  private showMissPair(question: Question): void {
    this.modalPhase = 'miss';
    this.modalWord.setText(text('battle.missPair', { pl: question.pl, en: question.en }));
    this.modalHint.setVisible(false);
    this.hideAnswerButtons();
    this.choiceButtons.hide();
    this.choiceButtons.setEnabled(false);
    this.pronounceButton.setVisible(false);
    this.slowPronounceButton.setVisible(false);
    this.updateDots();
    this.layout();
  }

  /** Rysuje trzy kropki postępu słów pod nazwą karty. */
  private updateDots(): void {
    this.drawModalDots();
  }

  private drawModalDots(): void {
    const graphics = this.modalDots;
    graphics.clear();
    if (this.mode !== 'answer') return;
    const dim = 0x4a4270;
    for (let index = 0; index < MAX_WORDS_PER_CARD; index += 1) {
      let color = dim;
      if (index < this.wordsCorrect) color = 0x8ef0b0;
      else if (
        (this.modalPhase === 'question' || this.modalPhase === 'miss') &&
        index === this.wordIndex
      ) {
        color = 0xffd166;
      }
      graphics.fillStyle(color, 1);
      graphics.fillCircle(this.dotsX + (index - 1) * 22, this.dotsY, 6);
    }
    graphics.setVisible(this.mode === 'answer');
  }

  /** Czyta angielskie słówko z okienka odpowiedzi (normalnie albo wolno). */
  private pronounceWord(mode: WordSpeechMode): void {
    if (this.mode !== 'answer' || this.question === null || this.answering) return;
    if (this.modalPhase === 'miss') return;
    if (isMuted() || !isSpeechSupported()) return;
    speakWord(this.question.en, mode);
  }

  private hideQuestionModal(): void {
    cancelSpeech();
    this.modalBackdrop.setVisible(false);
    if (this.modalBackdrop.input !== null) this.modalBackdrop.input.enabled = false;
    this.modalPanel.setVisible(false).clear();
    this.modalTitle.setVisible(false);
    this.modalWord.setVisible(false);
    this.modalHint.setVisible(false);
    this.modalDots.setVisible(false).clear();
    this.pronounceButton.setVisible(false);
    this.slowPronounceButton.setVisible(false);
    this.choiceButtons.hide();
    this.choiceButtons.setEnabled(false);
    this.hideAnswerButtons();
    this.modalPhase = 'question';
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

    this.cancelTutorial();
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

  /** Wylatujące napisy: obrażenia nad wrogiem, efekty przy bohaterze i ręce. */
  private showCardPopups(
    result: ReturnType<typeof playCard>,
    card: DeckCard,
    miniIndex: number,
  ): void {
    const fontSize = bodySize(24);

    if (result.damage > 0) {
      spawnFloatingText(this, {
        x: this.enemy.x,
        y: this.enemy.y - this.spriteHalf - 16,
        label: text('battle.popupDamage', { n: result.damage }),
        color: '#ffd166',
        fontSize: fontSize + 4,
      });
    }

    if (result.enemyShieldAbsorbed > 0) {
      spawnFloatingText(this, {
        x: this.enemy.x,
        y: this.enemy.y - this.spriteHalf - 16 - 26,
        label: text('battle.blocked'),
        color: '#aad4ff',
        fontSize,
        delayMs: 40,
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
        x: this.handCenterX,
        y: this.handTop - 12,
        label: text('battle.popupDraw', { n: result.drawCount }),
        color: '#c9c2ff',
        fontSize,
        delayMs: 160,
      });
    }

    if (result.allyBonus && card.ally !== null) {
      const point = this.tableArea.getMiniPoint(miniIndex);
      spawnFloatingText(this, {
        x: point?.x ?? this.scale.width / 2,
        y: (point?.y ?? this.handTop) - 34,
        label: cardText('battle.popupAlly', {
          n: card.ally.value * Math.max(1, result.strength),
        }),
        color: factionColor(card.faction),
        fontSize,
        delayMs: 60,
      });
    }
  }

  /** Koniec tury: stół i reszta ręki lecą na stos odrzuconych, potem nowa ręka. */
  private finishTurn(): void {
    if (this.turnEnding) return;
    this.turnEnding = true;
    this.refreshExitButton();
    this.cancelTutorial();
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
    this.animateHandToDiscard(300, done);
  }

  /** Dotknięcie „Koniec tury” — koniec tury gracza i przejście do tury wroga. */
  private onEndTurn(): void {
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
    this.cancelTutorial();
    this.hideCardTip();
    this.hideCry();
    this.hideIntent();
    this.questionText.setVisible(false);
    this.feedback.setVisible(false);

    const result = resolveEnemyTurn(this.battle);
    this.battle = result.battle;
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
      this.playSfx('correct');
      this.time.delayedCall(700, () => this.finishEnemyTurn());
      return;
    }

    // Zwykły albo mocny cios: wróg doskakuje, bohater miga, napisy o obrażeniach.
    this.playAttack(this.enemy, this.hero, strong);
    this.playSfx(strong ? 'special' : 'wrong');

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
      this.showHeroHurt(result.heartsLost, 120);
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
        this.sayEnemyTaunt(enemy, () => this.finishEnemyTurn());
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

  /**
   * Po udanym ciosie wroga (bohater stracił serce) wróg mówi losową
   * przechwałkę z `tauntLinesPl` — tym samym głosem co resztę kwestii,
   * bez powtórki sprzed chwili. Gdy nie ma nagrania, mówi syntezator.
   * `onDone` wołane jest po końcu kwestii, przy wyciszeniu albo po 3 s.
   */
  private sayEnemyTaunt(enemy: Enemy, onDone: () => void): void {
    this.cutEnemyVoice();
    const generation = this.voiceGeneration;
    const line = pickEnemyTauntLine(this.voiceMemory, this.rng, enemy);
    // Angielska kwestia ma w dymku polskie tłumaczenie w nawiasie (W-79).
    this.cryText =
      line.translation === null ? line.text : `${line.text}\n(${line.translation})`;
    this.showCry();

    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      if (this.tauntFinish === finish) this.tauntFinish = null;
      if (this.sys.isActive()) onDone();
    };
    this.tauntFinish = finish;
    const isCurrent = (): boolean =>
      !settled && generation === this.voiceGeneration && this.sys.isActive();

    this.time.delayedCall(TAUNT_MAX_MS, finish);

    if (isMuted()) {
      finish();
      return;
    }
    const file = voiceFileFor(this.voiceManifest ?? emptyVoiceManifest(), line);
    if (file === null) {
      this.speakLineFallback(enemy, line, isCurrent, finish);
      return;
    }
    this.playVoiceFile(
      file,
      isCurrent,
      () => this.speakLineFallback(enemy, line, isCurrent, finish),
      finish,
    );
  }

  /** Cios w bohatera: czerwony błysk sylwetki i duży napis „-N” nad głową. */
  private showHeroHurt(heartsLost: number, delayMs = 0): void {
    this.hero.setTint(0xff4444).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(200, () => {
      if (this.hero.active) this.hero.clearTint();
    });

    spawnFloatingText(this, {
      x: this.hero.x + 24,
      y: this.hero.y - this.spriteHalf - 6,
      label: text('battle.popupDamage', { n: heartsLost }),
      color: '#ff4444',
      fontSize: bodySize(32),
      scaleFrom: 1.3,
      delayMs,
    });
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
   * Okienko potwierdzenia wyjścia z walki (W-84). Dostępne tylko w turze gracza,
   * gdy nie trwa animacja i nie jest otwarta „Talia”.
   */
  private openExitConfirm(): void {
    if (
      this.mode !== 'hand' ||
      this.turnEnding ||
      this.answering ||
      this.drawAnimating ||
      this.exitConfirmOpen ||
      this.deckOverlay.isOpen()
    ) {
      return;
    }
    this.cancelTutorial();
    this.hideCardTip();
    this.exitConfirmOpen = true;
    this.exitBackdrop.setVisible(true);
    if (this.exitBackdrop.input !== null) this.exitBackdrop.input.enabled = true;
    this.exitPanel.setVisible(true);
    this.exitTitle.setVisible(true);
    this.exitBody.setVisible(true);
    this.exitStayButton.setEnabled(true);
    this.exitStayButton.setVisible(true);
    this.exitLeaveButton.setEnabled(true);
    this.exitLeaveButton.setVisible(true);
    this.layout();
  }

  /** „Zostań” albo dotknięcie poza okienkiem (W-84): okienko znika, gra idzie dalej. */
  private closeExitConfirm(): void {
    if (!this.exitConfirmOpen) return;
    this.exitConfirmOpen = false;
    this.exitBackdrop.setVisible(false);
    if (this.exitBackdrop.input !== null) this.exitBackdrop.input.enabled = false;
    this.exitPanel.setVisible(false).clear();
    this.exitTitle.setVisible(false);
    this.exitBody.setVisible(false);
    this.exitStayButton.setVisible(false);
    this.exitLeaveButton.setVisible(false);
    this.refreshExitButton();
  }

  /**
   * „Wyjdź” (W-84): zatrzymuje dźwięki i głosy wroga, zapisuje postęp słówek
   * i wraca na ekran startowy. Rekordy zostają bez zmian, bo przerwana runa
   * nie jest wygraną ani przegraną.
   */
  private leaveBattle(): void {
    if (!this.exitConfirmOpen) return;
    this.closeExitConfirm();
    this.mode = 'end';
    this.answering = false;
    this.cancelTutorial();
    this.hideCardTip();
    this.cancelMissTaunt();
    this.turnId += 1;
    this.turnPauseDone = true;
    this.turnSpeechDone = true;
    this.turnAdvanced = true;
    this.persistSave();
    cancelSpeech();
    this.cutEnemyVoice();
    this.sound.stopAll();
    this.scene.start('Boot');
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
      !this.drawAnimating;
    this.exitButton.setEnabled(enabled);
  }

  /** Okienko „Talia” z trzema listami pogrupowanych kart. */
  private openDeck(): void {
    if (this.mode !== 'hand' || this.deckOverlay.isOpen()) return;
    this.cancelTutorial();
    this.hideCardTip();
    this.deckOverlay.show(deckGroups(this.deck));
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
    const fontSize = bodySize(24);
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
      { words: CARD_WORDS, sentences: [] },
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
    if (this.mode !== 'answer' || this.modalPhase !== 'choice' || this.answering) return;
    this.answering = true;
    this.choiceButtons.setEnabled(false);
    this.playCorrectCard();
  }

  /** „Ryzykuj” po trafionym słowie: kolejne słowo za mocniejszą kartę (W-85). */
  private onRisk(): void {
    if (this.mode !== 'answer' || this.modalPhase !== 'choice' || this.answering) return;
    const handCard = this.activeCard;
    if (handCard === null) return;
    if (this.wordsCorrect >= MAX_WORDS_PER_CARD) return;

    this.choiceButtons.setEnabled(false);
    this.cancelSpeechSafe();
    const excluded = [
      ...this.deck.hand.map((card) => card.wordId),
      ...this.usedWordIds,
    ];
    const word = pickWord(this.rng, CARD_WORDS, this.progress, excluded);
    const nextQuestion = questionById(
      this.rng,
      { words: CARD_WORDS, sentences: [] },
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
      this.modalPhase !== 'question' ||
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

    this.progress = recordAnswer(this.progress, wordId, isCorrect);
    // Każda odpowiedź zapisuje postęp słowa (W-85).
    this.persistSave();
    // Słowo znika z kolejki pomylonych dopiero po odpowiedzi (W-86).
    this.deck = resolveMistakeWord(this.deck, wordId);

    for (const button of this.answerButtons) button.setEnabled(false);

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

    this.hideQuestionModal();
    this.cancelMissTaunt();

    // Karta schodzi z ręki, a efekt „dobierz” od razu dokłada karty.
    const played = playFromHand(
      this.deck,
      handCard.id,
      result.drawCount,
      this.rng,
      { words: CARD_WORDS, progress: this.progress, useMistakeQueue: false },
    );
    this.deck = played.deck;
    this.pendingDrawIds = played.drawn.map((card) => card.id);
    if (played.shuffled) this.animateShuffle();

    const miniIndex = this.table.played.length;
    this.table = recordPlay(this.table, handCard.card, result.allyBonus, {
      damage: result.damage,
      shield: result.shieldGained,
      hearts: result.healed,
      draw: result.drawCount,
    });
    this.tableArea.setItems(this.table.played, this.activeCardSource);
    this.cardViews[this.activeCardIndex]?.setVisible(false);
    this.showCardPopups(result, handCard.card, miniIndex);

    this.pendingReward = result.enemyDefeated && result.status === 'ongoing';
    if (result.enemyDefeated) {
      this.pendingSummary = result.summary;
      // Pierwsza walka pierwszej runy: po pokonaniu wroga podpowiedzi nie wrócą.
      if (!this.save.tutorialSeen) this.markTutorialSeen();
    }

    // Nowa tura: karty wrócą dopiero, gdy minie pauza i skończy się mowa wroga.
    const turn = this.turnId + 1;
    this.turnId = turn;
    this.turnPauseDone = false;
    this.turnSpeechDone = isMuted();
    this.turnAdvanced = false;

    // Po pokonaniu wroga pasek zostaje na zerze do końca pauzy — nowy wróg
    // pojawia się dopiero przy następnej ręce.
    this.healthBar.setValue(result.enemyDefeated ? 0 : this.battle.enemyHp, enemy.hp);
    this.updateStatus(enemiesRemaining(this.battle) < enemiesBefore);
    this.updatePiles(false);
    if (!result.enemyDefeated) this.renderEnemyIntent();
    this.showAnswerFeedback(result, enemy);

    this.playSfx(result.enemyDefeated || result.critic ? 'special' : 'correct');

    const strongHit = result.critic || result.strength >= MAX_WORDS_PER_CARD;
    this.playAttack(this.hero, this.enemy, strongHit);
    this.playHitEffect(strongHit);
    this.sayEnemyCry(enemy, strongHit, turn);

    this.time.delayedCall(result.pauseMs, () => {
      if (turn !== this.turnId) return;
      this.turnPauseDone = true;
      this.tryAdvanceTurn();
    });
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
    this.playSfx('wrong');
    // Nowa para słów nie może się nakładać na poprzednią kwestię wroga (W-87).
    this.cancelMissTaunt();
    this.cutEnemyVoice();
    this.showMissPair(question);

    const token = this.missPairId + 1;
    this.missPairId = token;
    let pairTimeDone = false;
    let speechDone = false;
    let completed = false;

    const tryComplete = (): void => {
      if (completed || !pairTimeDone || !speechDone) return;
      completed = true;
      if (!this.sys.isActive() || token !== this.missPairId) return;
      this.hideQuestionModal();
      this.finishMissFlow(enemy, enemiesBefore, result, handCard, missedOnFirst);
    };

    this.time.delayedCall(WRONG_ANSWER_VIEW_MS, () => {
      pairTimeDone = true;
      tryComplete();
    });

    if (isMuted() || !isSpeechSupported()) {
      speechDone = true;
      tryComplete();
    } else {
      const started = speakEnglish(question.en, {
        rate: WORD_RATE_NORMAL,
        onEnd: () => {
          speechDone = true;
          tryComplete();
        },
      });
      if (!started) {
        speechDone = true;
        tryComplete();
      } else {
        // Bezpiecznik, gdy przeglądarka nie zgłosi końca mowy.
        this.time.delayedCall(estimateSpeechMs(question.en, WORD_RATE_NORMAL) + 500, () => {
          speechDone = true;
          tryComplete();
        });
      }
    }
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
      if (result.heartsLost > 0) this.showHeroHurt(result.heartsLost);
      this.feedback.setText(text('battle.cardBlocked')).setColor(FEEDBACK_BAD).setVisible(true);
    } else if (result.cardPlayed) {
      // Pudło przy ryzyku: karta działa z siłą x1, bez dodatkowego okrzyku.
      const played = playFromHand(
        this.deck,
        handCard.id,
        result.drawCount,
        this.rng,
        { words: CARD_WORDS, progress: this.progress, useMistakeQueue: false },
      );
      this.deck = played.deck;
      this.pendingDrawIds = played.drawn.map((card) => card.id);
      if (played.shuffled) this.animateShuffle();

      const miniIndex = this.table.played.length;
      this.table = recordPlay(this.table, handCard.card, result.allyBonus, {
        damage: result.damage,
        shield: result.shieldGained,
        hearts: result.healed,
        draw: result.drawCount,
      });
      this.tableArea.setItems(this.table.played, this.activeCardSource);
      this.cardViews[this.activeCardIndex]?.setVisible(false);
      this.showCardPopups(result, handCard.card, miniIndex);
      if (result.heartsLost > 0) this.showHeroHurt(result.heartsLost);
      if (result.damage > 0) {
        this.playAttack(this.hero, this.enemy, false);
        this.playHitEffect(false);
      }
    } else if (result.heartsLost > 0) {
      this.showHeroHurt(result.heartsLost);
    }

    this.pendingReward = result.enemyDefeated && result.status === 'ongoing';
    if (result.enemyDefeated) {
      this.pendingSummary = result.summary;
      if (!this.save.tutorialSeen) this.markTutorialSeen();
    }

    this.healthBar.setValue(result.enemyDefeated ? 0 : this.battle.enemyHp, enemy.hp);
    this.updateStatus(enemiesRemaining(this.battle) < enemiesBefore);
    this.updatePiles(false);
    if (!result.enemyDefeated) this.renderEnemyIntent();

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
        this.sayEnemyTaunt(enemy, () => this.finishMissTaunt(missId));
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

  /**
   * Po trafieniu wróg mówi losową kwestię w języku z ustawień (W-79):
   * okrzyk (`cries` / `criesPl`) albo kwestię z `hitLines*`. Przy angielskim
   * tekście dymek pokazuje polskie tłumaczenie w nawiasie. Kwestia sprzed
   * chwili się nie powtarza.
   *
   * Najpierw leci nagranie z `voices.json`; gdy pliku brak, wracamy do mowy
   * przeglądarki. Głos startuje po odgłosie trafienia, a następna karta
   * czeka na jego koniec (`markSpeechDone`).
   */
  private sayEnemyCry(enemy: Enemy, special: boolean, turn: number): void {
    const line = pickEnemyVoiceLine(this.voiceMemory, this.rng, enemy);
    // Tag emocji (np. "[sad]") to polecenie dla Seed-TTS, nie tekst dla dziecka.
    this.cryText =
      line.translation === null ? line.text : `${line.text}\n(${line.translation})`;
    this.showCry();

    const isCurrent = (): boolean => turn === this.turnId && this.sys.isActive();
    const onDone = (): void => this.markSpeechDone(turn);

    const delay = (special ? SPECIAL_SFX_MS : CORRECT_SFX_MS) + CRY_AFTER_SFX_MS;
    this.time.delayedCall(delay, () => {
      if (!isCurrent()) return;
      this.cutEnemyVoice();
      if (isMuted()) {
        onDone();
        return;
      }
      // Manifest prawie zawsze jest już pobrany (startuje przy wejściu do walki).
      // Gdy go jeszcze nie ma, zostaje mowa przeglądarki — nic nie czeka.
      const file = voiceFileFor(this.voiceManifest ?? emptyVoiceManifest(), line);
      if (file === null) {
        this.speakLineFallback(enemy, line, isCurrent, onDone);
        return;
      }
      this.playVoiceFile(
        file,
        isCurrent,
        () => this.speakLineFallback(enemy, line, isCurrent, onDone),
        onDone,
      );
    });
  }

  /**
   * Leniwe ładowanie nagrania: MP3 wchodzi do pamięci Phasera dopiero, gdy
   * naprawdę wypadnie, i zostaje tam do końca sesji. `fallback` gra, gdy
   * plik się nie pobierze albo pobieranie trwa zbyt długo.
   */
  private playVoiceFile(
    file: string,
    isCurrent: () => boolean,
    fallback: () => void,
    onDone: () => void,
  ): void {
    // Bez dźwięku w przeglądarce (np. wyłączony Web Audio) plik nigdy się nie odegra.
    if (this.sound instanceof Phaser.Sound.NoAudioSoundManager) {
      fallback();
      return;
    }

    const key = voiceAudioKey(file);
    if (this.cache.audio.exists(key)) {
      this.startVoiceSound(key, onDone);
      return;
    }

    let settled = false;
    const onLoaded = (loadedKey: string): void => {
      if (loadedKey !== key || settled) return;
      settled = true;
      cleanup();
      timer.remove(false);
      if (!isCurrent()) return;
      this.startVoiceSound(key, onDone);
    };
    const onError = (failed: { key?: string }): void => {
      if (failed.key !== key || settled) return;
      settled = true;
      cleanup();
      timer.remove(false);
      if (!isCurrent()) return;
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
      if (!isCurrent()) return;
      fallback();
    });

    this.load.start();
  }

  /** Puszcza nagranie z pamięci i woła `onDone` po jego zakończeniu (albo po bezpieczniku). */
  private startVoiceSound(key: string, onDone: () => void): void {
    if (isMuted() || !this.cache.audio.exists(key)) {
      onDone();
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
      onDone();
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
  private speakLineFallback(
    enemy: Enemy,
    line: EnemyVoiceLine,
    isCurrent: () => boolean,
    onDone: () => void,
  ): void {
    if (!isSpeechSupported()) {
      onDone();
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
      onEnd: () => onDone(),
    };
    const startedSpeech =
      line.lang === 'en'
        ? speakEnglish(line.text, options)
        : speakPolish(line.text, { ...options, voice: enemy.voice });
    if (!startedSpeech) {
      onDone();
      return;
    }

    this.time.delayedCall(SPEECH_START_TIMEOUT_MS, () => {
      if (!started && isCurrent()) onDone();
    });
    // Bezpiecznik: jeśli mowa ruszyła, ale nie zgłosi końca, i tak idziemy dalej.
    this.time.delayedCall(estimateSpeechMs(line.text, enemy.voiceRate), () => {
      if (isCurrent()) onDone();
    });
  }

  /** Ucina poprzednią kwestię wroga — nowa kwestia nie może się nakładać (W-77). */
  private cutEnemyVoice(): void {
    this.voiceGeneration += 1;
    if (this.activeVoice !== null) {
      const previous = this.activeVoice;
      this.activeVoice = null;
      previous.stop();
    }
    cancelSpeech();
  }

  /** Cisza od przycisku wyciszenia: ucina nagranie i mowę, żeby tura szła dalej. */
  private hushVoices(): void {
    this.cutEnemyVoice();
    this.markSpeechDone(this.turnId);
    this.tauntFinish?.();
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

  /** Ekran nagrody: trzy duże karty do wyboru po pokonaniu wroga. */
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
      .setText(text('battle.won'))
      .setColor(FEEDBACK_GOOD)
      .setVisible(true);
    this.feedback
      .setOrigin(0.5, 0)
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
    this.feedback.setVisible(false);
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
    this.status.setVisible(false);
    this.cancelTutorial();
    this.hideCardTip();
    this.deckOverlay.hide();
    this.deckButton.setVisible(false);
    this.endTurnButton.setVisible(false);
    this.muteButton.setVisible(false);
    this.tableArea.hide();
    this.drawPileView.setVisible(false);
    this.discardPileView.setVisible(false);
    this.table = resetTurn(this.table);
    this.hideCry();
    this.hitEffects.clear();
    this.hideAnswerButtons();
    this.hideCards();
    this.enemy.setVisible(false);
    this.enemyName.setVisible(false);
    this.healthBar.setVisible(false);
    this.hero.setVisible(false);
    this.hideIntent();
    this.hideQuestionModal();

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

  /** Karta leci ze stosu do ręki i odwraca się (scaleX 0 → 1). */
  private animateDrawnCards(): void {
    this.drawAnimToken += 1;
    const token = this.drawAnimToken;
    if (this.pendingDrawIds.length === 0) {
      if (this.drawAnimating) {
        this.drawAnimating = false;
        this.refreshExitButton();
      }
      return;
    }
    const ids = this.pendingDrawIds;
    this.pendingDrawIds = [];
    const source = this.drawPoint;

    // W czasie dobierania kart przycisk wyjścia jest nieaktywny (W-84).
    this.drawAnimating = true;
    this.refreshExitButton();
    this.time.delayedCall(280 + Math.max(0, ids.length - 1) * 40 + 40, () => {
      if (token !== this.drawAnimToken) return;
      this.drawAnimating = false;
      this.refreshExitButton();
    });

    ids.forEach((id, order) => {
      const index = this.deck.hand.findIndex((card) => card.id === id);
      const view = this.cardViews[index];
      const slot = this.handSlots[index];
      if (view === undefined || slot === undefined || !view.isVisible()) return;

      view.root.setPosition(Math.round(source.x), Math.round(source.y));
      view.root.setScale(0.2, 1);
      view.root.setAngle(0);
      view.root.setAlpha(1);
      this.tweens.add({
        targets: view.root,
        x: Math.round(slot.x),
        y: Math.round(slot.y),
        scaleX: 1,
        scaleY: 1,
        duration: 280,
        delay: order * 40,
        ease: 'Quad.easeOut',
      });
    });
  }

  /** Odrzucone lecą na stos do dobrania + napis „Tasowanie!”. */
  private animateShuffle(): void {
    const from = this.discardPoint;
    const to = this.drawPoint;
    for (let index = 0; index < 3; index += 1) {
      const graphics = this.add.graphics().setDepth(1400);
      graphics.fillStyle(0x241e3d, 1);
      graphics.fillRoundedRect(-12, -15, 24, 30, 3);
      graphics.lineStyle(2, 0x8b7fd0, 1);
      graphics.strokeRoundedRect(-12, -15, 24, 30, 3);
      const card = this.add.container(from.x, from.y, [graphics]).setDepth(1400);
      this.tweens.add({
        targets: card,
        x: to.x,
        y: to.y,
        alpha: 0.2,
        duration: 260,
        delay: index * 45,
        ease: 'Quad.easeIn',
        onComplete: () => card.destroy(true),
      });
    }

    const label = crispText(this, this.handCenterX, (from.y + to.y) / 2, text('battle.shuffle'), bodyStyle(MIN_BODY_SIZE, '#ffd166', {
        align: 'center',
      }))
      .setOrigin(0.5)
      .setPadding(3)
      .setDepth(1401)
      .setAlpha(0);

    this.tweens.add({
      targets: label,
      alpha: { from: 0, to: 1 },
      y: label.y - 14,
      duration: 180,
      yoyo: true,
      hold: 260,
      onComplete: () => label.destroy(),
    });
  }

  /** Koniec tury: karty z ręki lecą na stos odrzuconych. */
  private animateHandToDiscard(duration: number, onComplete: () => void): void {
    const visible = this.cardViews.filter((view) => view.isVisible());
    if (visible.length === 0) {
      onComplete();
      return;
    }

    for (const view of visible) {
      this.tweens.killTweensOf(view.root);
      this.tweens.add({
        targets: view.root,
        x: this.discardPoint.x,
        y: this.discardPoint.y,
        scale: 0.3,
        alpha: 0.2,
        duration,
        ease: 'Quad.easeIn',
        onComplete: () => view.setVisible(false),
      });
    }
    this.time.delayedCall(duration + 20, onComplete);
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
    this.layoutGap = 8;
    this.cryFont = bodySize(24);
    this.cryMaxWidth = Math.round(Math.min(320, l.table.x - l.hero.x - 16));
    if (this.cryText !== null) this.showCry();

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

    this.restartButton.setRect(
      centerX,
      Math.round(height * 0.6),
      Math.min(width - 24, 360),
      60,
      bodySize(24),
    );

    this.layoutModal(centerX, width, height, width - 24, 12, 8);
    this.layoutExitConfirm(centerX, width, height);
    if (this.deckOverlay.isOpen()) this.deckOverlay.layout();
    if (this.tutorialActive) this.refreshTutorialHint();
    if (this.mode === 'hand' || this.mode === 'answer') this.renderEnemyIntent();
    this.refreshExitButton();
  }

  /** Okno pytania: panel na środku, odpowiedzi 2×2. */
  private layoutModal(
    centerX: number,
    width: number,
    height: number,
    usable: number,
    margin: number,
    gap: number,
  ): void {
    this.modalBackdrop.setSize(width, height);
    if (this.modalBackdrop.input !== null) {
      const hitArea = this.modalBackdrop.input.hitArea as Phaser.Geom.Rectangle;
      hitArea.width = width;
      hitArea.height = height;
    }

    const panelWidth = Math.min(usable - margin, 720);
    const panelHeight = Math.min(Math.round(height * 0.76), 470);
    const panelLeft = centerX - panelWidth / 2;
    const panelTop = Math.round((height - panelHeight) / 2);

    this.modalPanel.clear();
    this.modalPanel.fillStyle(0x1b1730, 0.98);
    this.modalPanel.fillRoundedRect(panelLeft, panelTop, panelWidth, panelHeight, 12);
    this.modalPanel.lineStyle(3, 0xffd166, 0.95);
    this.modalPanel.strokeRoundedRect(panelLeft, panelTop, panelWidth, panelHeight, 12);

    const pad = Math.max(12, Math.round(panelWidth * 0.04));
    const titleFont = titleSize(Phaser.Math.Clamp(Math.round(panelHeight * 0.055), 16, 24));
    this.modalTitle
      .setFontSize(titleFont)
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPosition(centerX, panelTop + pad);

    const titleHeight = Math.round(titleFont * 1.4);
    // Kropki postępu słów pod nazwą karty (W-85).
    this.dotsX = centerX;
    this.dotsY = panelTop + pad + titleHeight + 10;
    this.drawModalDots();

    const wordFont = this.modalPhase === 'miss'
      ? bodySize(36)
      : bodySize(Phaser.Math.Clamp(Math.round(panelHeight * 0.12), 28, 52));
    const wordTop = this.dotsY + 12 + Math.round(gap * 0.4);
    this.modalWord
      .setFontSize(wordFont)
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPadding(Math.max(3, Math.round(wordFont * 0.1)))
      .setPosition(centerX, wordTop);

    const wordBottom = Math.round(this.modalWord.getBounds().bottom);
    const hintFont = MIN_BODY_SIZE;
    this.modalHint
      .setFontSize(hintFont)
      .setPosition(centerX, wordBottom + Math.round(gap * 0.4));

    const hintBottom = Math.round(this.modalHint.getBounds().bottom);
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

  /** Okienko potwierdzenia wyjścia z walki: panel na środku i dwa duże przyciski (W-84). */
  private layoutExitConfirm(centerX: number, width: number, height: number): void {
    if (!this.exitConfirmOpen) return;

    this.exitBackdrop.setSize(width, height);
    if (this.exitBackdrop.input !== null) {
      const hitArea = this.exitBackdrop.input.hitArea as Phaser.Geom.Rectangle;
      hitArea.width = width;
      hitArea.height = height;
    }

    const panelWidth = Math.min(width - 24, 560);
    const panelHeight = Math.min(Math.round(height * 0.52), 260);
    const panelLeft = centerX - panelWidth / 2;
    const panelTop = Math.round((height - panelHeight) / 2);
    const pad = Math.max(14, Math.round(panelWidth * 0.05));

    this.exitPanel.clear();
    this.exitPanel.fillStyle(0x1b1730, 0.98);
    this.exitPanel.fillRoundedRect(panelLeft, panelTop, panelWidth, panelHeight, 12);
    this.exitPanel.lineStyle(3, 0xffd166, 0.95);
    this.exitPanel.strokeRoundedRect(panelLeft, panelTop, panelWidth, panelHeight, 12);

    this.exitTitle
      .setFontSize(titleSize(16))
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPosition(centerX, panelTop + pad);
    const titleBottom = Math.round(this.exitTitle.getBounds().bottom);

    this.exitBody
      .setFontSize(bodySize(24))
      .setWordWrapWidth(panelWidth - pad * 2)
      .setPosition(centerX, titleBottom + 14);
    const bodyBottom = Math.round(this.exitBody.getBounds().bottom);

    const buttonHeight = 72;
    const buttonsTop = Math.max(bodyBottom + 14, panelTop + panelHeight - pad - buttonHeight);
    const [stay, leave] = layoutChoiceButtons(
      panelLeft + pad,
      buttonsTop,
      panelWidth - pad * 2,
      buttonHeight,
      16,
    );
    this.exitStayButton.setRect(rectCenterX(stay), rectCenterY(stay), stay.width, stay.height, 24);
    this.exitLeaveButton.setRect(
      rectCenterX(leave),
      rectCenterY(leave),
      leave.width,
      leave.height,
      24,
    );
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
