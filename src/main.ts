import Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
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

new Phaser.Game(config);
