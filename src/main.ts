import Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { FONT_BODY, FONT_TITLE, MIN_BODY_SIZE, MIN_TITLE_SIZE } from './ui/textStyles';
import './styles.css';
import './pwa';

/**
 * Rozmiar gry to zawsze pełny ekran (tryb RESIZE), więc gra działa
 * i w poziomie (iPad, komputer), i w pionie (iPhone).
 * Każda scena sama układa swoje elementy po zdarzeniu `resize`.
 */
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#14121f',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  scene: [BootScene, BattleScene, MenuScene],
};

/**
 * Phaser rysuje tekst na płótnie, więc czcionki muszą być już gotowe,
 * zanim powstanie pierwsza scena — inaczej na chwilę pojawia się zastępcza.
 */
async function startGame(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load(`${String(MIN_TITLE_SIZE)}px ${FONT_TITLE}`),
      document.fonts.load(`${String(MIN_BODY_SIZE)}px ${FONT_BODY}`),
    ]);
    await document.fonts.ready;
  } catch {
    // Gdy przeglądarka nie wspiera Font Loading API, gramy mimo to.
  }
  new Phaser.Game(config);
}

void startGame();
