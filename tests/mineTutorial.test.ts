import { beforeEach, describe, expect, it } from 'vitest';
import rawTexts from '../src/data/texts.json';
import mineTutorialSource from '../src/ui/mineTutorial.ts?raw';
import tutorialPanelSource from '../src/ui/tutorialPanel.ts?raw';
import mineScene from '../src/scenes/MineScene.ts?raw';
import { MINE_DATA } from '../src/systems/gameData';
import { mineWithUpgrades } from '../src/systems/workshop';
import { text } from '../src/systems/texts';
import type { TextsData } from '../src/systems/types';
import {
  MINE_TUTORIAL_PAGES,
  MINE_TUTORIAL_PAGE_COUNT,
  clampTutorialPage,
  isLastTutorialPage,
  mineTutorialPageText,
  nextTutorialPage,
  prevTutorialPage,
} from '../src/systems/mineTutorial';
import { resetSettings, setUiLang } from '../src/systems/settings';

const uiSource = tutorialPanelSource + mineTutorialSource;

describe('samouczek kopalni — treść (W-106)', () => {
  beforeEach(() => {
    resetSettings(null);
  });

  it('ma 5 stron, każda z obrazkiem i własnym kluczem tekstu', () => {
    expect(MINE_TUTORIAL_PAGE_COUNT).toBe(5);
    expect(MINE_TUTORIAL_PAGES).toHaveLength(5);
    expect(new Set(MINE_TUTORIAL_PAGES.map((page) => page.image)).size).toBe(5);
    expect(new Set(MINE_TUTORIAL_PAGES.map((page) => page.textKey)).size).toBe(5);
  });

  it('zdania po polsku zgadzają się z tabelą w UI.md 5.3', () => {
    setUiLang('pl');
    expect(mineTutorialPageText(0)).toBe(
      'Przeczytaj polskie słowo i rozbij skałę z jego angielską nazwą.',
    );
    expect(mineTutorialPageText(1)).toBe(
      'Dobra skała daje rudę i prowadzi głębiej. Im głębiej, tym więcej rudy!',
    );
    expect(mineTutorialPageText(2)).toBe(
      'Zła skała to pęknięcie. Po 3 pęknięciach strop się wali i tracisz połowę rudy.',
    );
    expect(mineTutorialPageText(3)).toBe(
      'Windą wracasz, kiedy chcesz, z całą rudą. Wracasz czy ryzykujesz?',
    );
    expect(mineTutorialPageText(4)).toBe(
      'Co 5 poziomów jest złota żyła i nowy przystanek. Od poziomu 11 pilnuj lampy, bo gaśnie!',
    );
  });

  it('zdania po angielsku zgadzają się z tabelą w UI.md 5.3', () => {
    setUiLang('en');
    const normalize = (value: string): string => value.replace(/\n/g, ' ');
    expect(normalize(mineTutorialPageText(0))).toBe(
      'Read the Polish word and smash the rock with its English name.',
    );
    expect(normalize(mineTutorialPageText(1))).toBe(
      'The right rock gives you ore and takes you deeper. Deeper means more ore!',
    );
    expect(normalize(mineTutorialPageText(2))).toBe(
      'A wrong rock makes a crack. After 3 cracks the roof falls and you lose half your ore.',
    );
    expect(normalize(mineTutorialPageText(3))).toBe(
      'Take the lift back any time and keep all your ore. Go back or risk it?',
    );
    expect(normalize(mineTutorialPageText(4))).toBe(
      'Every 5 levels there is gold and a new stop. From level 11 watch the lamp, it goes out!',
    );
  });

  it('liczby w zdaniach pochodzą z danych, nie są wpisane na stałe', () => {
    setUiLang('pl');
    const custom = { cracksToCollapse: 7, goldEvery: 4, lampFrom: 9 };
    expect(mineTutorialPageText(2, custom)).toContain('7 pęknięciach');
    expect(mineTutorialPageText(4, custom)).toContain('Co 4 poziomów');
    expect(mineTutorialPageText(4, custom)).toContain('Od poziomu 9');
    expect(mineTutorialPageText(2, MINE_DATA)).toContain(
      `${String(MINE_DATA.cracksToCollapse)} pęknięciach`,
    );
  });

  it('po ulepszeniach warsztatu pęknięcia w samouczku liczą się z nowych liczb (W-111)', () => {
    setUiLang('pl');
    const support1 = mineWithUpgrades(MINE_DATA, { pickaxe: 0, lamp: 0, support: 1 });
    const support2 = mineWithUpgrades(MINE_DATA, { pickaxe: 0, lamp: 0, support: 2 });
    expect(mineTutorialPageText(2, support1)).toContain('Po 4 pęknięciach');
    expect(mineTutorialPageText(2, support2)).toContain('Po 5 pęknięciach');
    expect(mineTutorialPageText(2, MINE_DATA)).toContain('Po 3 pęknięciach');
  });

  it('nieznana strona daje pusty tekst', () => {
    expect(mineTutorialPageText(5)).toBe('');
    expect(mineTutorialPageText(-1)).toBe('');
  });

  it('każda strona w każdym języku mieści się w 2 liniach przy 56 znakach', () => {
    const texts = (rawTexts as unknown as TextsData).texts;
    const vars = {
      cracks: MINE_DATA.cracksToCollapse,
      gold: MINE_DATA.goldEvery,
      lamp: MINE_DATA.lampFrom,
    };
    const wrap = (value: string, max: number): string[] => {
      const lines: string[] = [];
      let current = '';
      for (const word of value.trim().split(/\s+/)) {
        const candidate = current === '' ? word : `${current} ${word}`;
        if (candidate.length <= max) current = candidate;
        else {
          if (current !== '') lines.push(current);
          current = word;
        }
      }
      if (current !== '') lines.push(current);
      return lines;
    };
    for (let page = 1; page <= MINE_TUTORIAL_PAGE_COUNT; page += 1) {
      const key = `mine.tutorial.page${String(page)}`;
      for (const lang of ['pl', 'en'] as const) {
        const raw = texts[key]?.[lang] ?? '';
        expect(raw, key).not.toContain('\n');
        const filled = text(key, vars, lang);
        expect(wrap(filled, 56).length, `${key}.${lang}: "${filled}"`).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe('samouczek kopalni — strony (W-106)', () => {
  it('Dalej i Wstecz nie wychodzą poza 5 stron', () => {
    expect(nextTutorialPage(0)).toBe(1);
    expect(nextTutorialPage(4)).toBe(4);
    expect(prevTutorialPage(0)).toBe(0);
    expect(prevTutorialPage(4)).toBe(3);
    expect(clampTutorialPage(99)).toBe(4);
    expect(clampTutorialPage(-5)).toBe(0);
    expect(isLastTutorialPage(3)).toBe(false);
    expect(isLastTutorialPage(4)).toBe(true);
  });
});

describe('samouczek kopalni — podpięcie w scenie i okienku (W-106)', () => {
  it('okienko samouczka korzysta z ModalPanel i układu z mineLayout', () => {
    expect(uiSource).toContain('new ModalPanel(scene');
    expect(uiSource).toContain('layoutMineTutorial(');
    expect(uiSource).toContain('mine.tutorial.title');
    expect(uiSource).toContain("'mine.tutorial.done'");
    expect(uiSource).toContain('roomTexture(this.scene, 7, false)');
    expect(uiSource).toMatch(
      /private changePage[\s\S]*this\.layout\(this\.lastWidth, this\.lastHeight, this\.lastInsets\)/,
    );
  });

  it('scena ma „?” na pasku, „Jak grać?” w okienku przystanków i zapis flagi', () => {
    expect(mineScene).toContain("import { MineTutorial } from '../ui/mineTutorial'");
    expect(mineScene).toContain("label: '?'");
    expect(mineScene).toContain("text('mine.tutorial.button')");
    expect(mineScene).toContain('this.startHelpButton');
    expect(mineScene).toContain('if (!this.save.mineTutorialSeen) this.openTutorial');
    expect(mineScene).toContain('mineTutorialSeen: true');
    expect(mineScene).toContain('writeSave(this.save)');
  });

  it('otwarty samouczek zatrzymuje lampę i blokuje skały, windę i wyciszenie', () => {
    expect(mineScene).toMatch(/override update[\s\S]*if \(this\.tutorialOpen\) return;/);
    expect(mineScene).toMatch(/private onRock[\s\S]*this\.tutorialOpen/);
    expect(mineScene).toMatch(/private onElevator[\s\S]*this\.tutorialOpen/);
    expect(mineScene).toMatch(/private toggleMute[\s\S]*if \(this\.tutorialOpen\) return;/);
    expect(mineScene).toMatch(
      /private openTutorial[\s\S]*this\.muteButton\.setEnabled\(false\)/,
    );
    expect(mineScene).toContain('this.helpButton.setEnabled(false)');
  });

  it('po zamknięciu wyprawa wznawia się po 350 ms bez zmiany stanu rundy', () => {
    expect(mineScene).toMatch(
      /private closeTutorial[\s\S]*this\.inputReadyAt = inputReadyAt\(this\.time\.now, NEW_ROUND_INPUT_DELAY_MS\)/,
    );
    const closeBlock = mineScene.slice(
      mineScene.indexOf('private closeTutorial'),
      mineScene.indexOf('private hideGameplay'),
    );
    expect(closeBlock).not.toContain('showRound(');
    expect(closeBlock).not.toContain('lampRemainingMs =');
    expect(closeBlock).not.toContain('startRun(');
  });
});
