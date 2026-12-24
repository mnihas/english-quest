import { describe, expect, it } from 'vitest';
import bootScene from '../src/scenes/BootScene.ts?raw';
import mainSource from '../src/main.ts?raw';
import { SEA_COLOR } from '../src/systems/worldMapArt';
import indexHtml from '../index.html?raw';

describe('start gry bez ekranu z tytułem (W-109)', () => {
  it('BootScene nie rysuje napisów i nie czeka przed ekranem głównym', () => {
    expect(bootScene).not.toMatch(/crispText|add\.text|delayedCall/);
    expect(bootScene).toContain("this.scene.start('Menu')");
  });

  it('tło przed mapą ma kolor morza na każdym etapie wczytywania', () => {
    const css = `#${SEA_COLOR.toString(16).padStart(6, '0')}`;
    expect(indexHtml).toMatch(new RegExp(`#game:not\\(\\.ready\\) \\{\\s*background: ${css};`));
    expect(mainSource).toContain("classList.add('ready')");
    expect(mainSource).toContain('backgroundColor: SEA_COLOR');
    expect(bootScene).toContain('setBackgroundColor(SEA_COLOR)');
  });
});
