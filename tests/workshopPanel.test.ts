import { describe, expect, it } from 'vitest';
import tutorialPanel from '../src/ui/tutorialPanel.ts?raw';
import mineTutorial from '../src/ui/mineTutorial.ts?raw';
import workshopPanel from '../src/ui/upgradePanel.ts?raw';
import mineWorkshop from '../src/ui/mineWorkshop.ts?raw';
import backdropUi from '../src/ui/mineBackdrop.ts?raw';

const workshopUi = workshopPanel + mineWorkshop;
const tutorialUi = tutorialPanel + mineTutorial;

describe('okienko warsztatu (W-111)', () => {
  it('używa ModalPanel i układu z mineLayout', () => {
    expect(workshopUi).toContain('new ModalPanel(scene');
    expect(workshopUi).toContain('layoutMineWorkshop(');
    expect(workshopUi).toContain('new PixelButton(scene');
    expect(workshopUi).toContain("'mine.workshop.close'");
  });

  it('pokazuje ceny, brak rudy, brak słówek i najwyższy poziom', () => {
    expect(workshopUi).toContain("'mine.workshop.buy'");
    expect(workshopUi).toContain("'mine.workshop.needOre'");
    expect(workshopUi).toContain("'mine.workshop.needWords'");
    expect(workshopUi).toContain("'mine.workshop.max'");
    expect(workshopUi).toContain("'mine.workshop.valuePercent'");
    expect(workshopUi).toContain("'mine.workshop.valueSeconds'");
    expect(workshopUi).toContain("'mine.workshop.valueCracks'");
  });

  it('po zakupie gra dźwięk stars i rysunek rośnie do 1.15 na 200 ms', () => {
    expect(workshopUi).toContain("playSfx(this.scene, 'stars')");
    expect(workshopUi).toContain('WORKSHOP_POP_SCALE = 1.15');
    expect(workshopUi).toContain('WORKSHOP_POP_MS = 200');
    expect(workshopUi).toContain('WORKSHOP_BUY_DELAY_MS');
    expect(workshopUi).toContain('workshopArtTexture(');
    expect(workshopUi).toContain('clampUpgradeLevel(');
  });

  it('timer po zakupie zeruje blokadę i jest usuwany przy zamknięciu oraz przed nowym (W-111)', () => {
    expect(workshopUi).toContain('private unlockTimer: Phaser.Time.TimerEvent | null = null;');
    expect(workshopUi).toMatch(
      /close\(\): void \{[\s\S]*this\.unlockTimer\?\.remove\(false\);[\s\S]*this\.unlockTimer = null;/,
    );
    expect(workshopUi).toMatch(
      /this\.unlockTimer\?\.remove\(false\);\s*const timer = this\.scene\.time\.delayedCall\(WORKSHOP_BUY_DELAY_MS/,
    );
    expect(workshopUi).toMatch(
      /this\.unlockTimer !== timer\) return;[\s\S]*this\.unlockTimer = null;[\s\S]*this\.buyReadyAt = 0;[\s\S]*this\.rebuild\(\);/,
    );
  });

  it('kilof bohatera zmienia kolor na kupiony poziom, poziom 0 bez zmian', () => {
    expect(backdropUi).toContain('setPickaxeLevel(');
    expect(backdropUi).toContain('PICKAXE_FRAME');
    expect(backdropUi).toContain("workshopArtTexture(this.scene, 'pickaxe'");
  });
});

describe('samouczek po ulepszeniach (W-111, W-106)', () => {
  it('bierze liczby kopalni z konfiguracji po ulepszeniach', () => {
    expect(tutorialUi).toContain('getConfig: () => MineConfig');
    expect(tutorialUi).toContain('mineTutorialPageText(page, this.getConfig())');
    expect(tutorialUi).toContain('oreForLevel(level, config)');
    expect(tutorialUi).toContain('oreForLevel(config.goldEvery, config)');
    expect(tutorialUi).toContain('config.cracksToCollapse');
    expect(tutorialUi).toMatch(/private buildPages[\s\S]*for \(const page of this\.pages\) page\.destroy\(true\)/);
  });
});
