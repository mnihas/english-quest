import Phaser from 'phaser';
import { AchievementsScene } from './scenes/AchievementsScene';
import { TrophiesScene } from './scenes/TrophiesScene';
import { PotatoesScene } from './scenes/PotatoesScene';
import { SchoolScene } from './scenes/SchoolScene';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { ForgeScene } from './scenes/ForgeScene';
import { BazaarScene } from './scenes/BazaarScene';
import { HarbourScene } from './scenes/HarbourScene';
import { MineScene } from './scenes/MineScene';
import { StatsScene } from './scenes/StatsScene';
import { installSpeechUnlock } from './systems/speech';
import { SEA_COLOR } from './systems/worldMapArt';
import { startPlayClock } from './ui/playClock';
import { FONT_BODY, FONT_TITLE, MIN_BODY_SIZE, MIN_TITLE_SIZE } from './ui/textStyles';
import './styles.css';
import './pwa';

/**
 * Stała rozdzielczość logiczna 960×540. Tryb EXPAND trzyma wysokość 540,
 * a na szerszych ekranach (iPad, komputer) poszerza obszar gry w poziomie.
 * Każda scena sama układa elementy po zdarzeniu `resize`.
 */
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  // Kolor morza z mapy: widać go, zanim wczyta się ekran główny (W-109).
  backgroundColor: SEA_COLOR,
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 540,
  },
  scene: [
    BootScene,
    BattleScene,
    MenuScene,
    MineScene,
    ForgeScene,
    BazaarScene,
    HarbourScene,
    StatsScene,
    AchievementsScene,
    TrophiesScene,
    PotatoesScene,
    SchoolScene,
  ],
};

/** Telefon trzymany pionowo: pokazujemy ekran „Obróć telefon poziomo”. */
function updateOrientationOverlay(): void {
  const overlay = document.getElementById('rotate-overlay');
  if (overlay === null) return;
  const portrait = window.innerHeight > window.innerWidth;
  const phoneSized = Math.min(window.innerWidth, window.innerHeight) <= 820;
  overlay.hidden = !(portrait && phoneSized);
}

/**
 * Phaser rysuje tekst na płótnie, więc czcionki muszą być już gotowe,
 * zanim powstanie pierwsza scena — inaczej na chwilę pojawia się zastępcza.
 */
async function startGame(): Promise<void> {
  installSpeechUnlock(window);
  updateOrientationOverlay();
  window.addEventListener('resize', updateOrientationOverlay);
  window.addEventListener('orientationchange', updateOrientationOverlay);

  try {
    await Promise.all([
      document.fonts.load(`${String(MIN_TITLE_SIZE)}px ${FONT_TITLE}`),
      document.fonts.load(`${String(MIN_BODY_SIZE)}px ${FONT_BODY}`),
    ]);
    await document.fonts.ready;
  } catch {
    // Gdy przeglądarka nie wspiera Font Loading API, gramy mimo to.
  }
  const game = new Phaser.Game(config);
  startPlayClock(game);
  // Puste płótno WebGL jest czarne, więc pokazujemy je dopiero po pierwszej klatce.
  game.events.once(Phaser.Core.Events.POST_RENDER, () => {
    document.getElementById('game')?.classList.add('ready');
  });
}

void startGame();
