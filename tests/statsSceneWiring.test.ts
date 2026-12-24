import { describe, expect, it } from 'vitest';
import mainSource from '../src/main.ts?raw';
import menuScene from '../src/scenes/MenuScene.ts?raw';
import statsScene from '../src/scenes/StatsScene.ts?raw';

describe('ekran „Postępy” w scenach (W-110)', () => {
  it('scena Stats czyta zapis, używa wspólnych klocków i wraca na mapę', () => {
    expect(statsScene).toContain("this.scene.start('Menu')");
    expect(statsScene).toContain('layoutStats(');
    expect(statsScene).toContain('weekView(this.save.days, localDateKey(new Date()))');
    expect(statsScene).toContain('wordHintKey(this.progress[word.id], localDateKey(new Date()))');
    expect(statsScene).toContain('countWordStages(this.progress, chapterWords(this.chapter))');
    expect(statsScene).toContain('weekBarHeight(day.count, maxCount)');
    expect(statsScene).toContain('readSafeAreaInsets()');
  });

  it('dotknięcie słówka czyta je (chyba że wyciszone) i pokazuje podpowiedź', () => {
    expect(statsScene).toContain('speakWord(tile.word.en)');
    expect(statsScene).toContain('if (isMuted())');
    expect(statsScene).toContain('cancelSpeech()');
    expect(statsScene).toContain("text('stats.tapHint')");
    expect(statsScene).toContain("text('stats.wordPairRest'");
  });

  it('menu ma przycisk „Postępy” i otwiera scenę Stats', () => {
    expect(menuScene).toContain('paintProgressIcon');
    expect(menuScene).toContain('this.scene.start(\'Stats\')');
    expect(menuScene).toContain("this.progressButton.setLabel(text('stats.title'))");
  });

  it('każde otwarcie ekranu od razu układa elementy (nie tylko przy RESIZE)', () => {
    expect(statsScene).toMatch(/this\.refreshTexts\(\);\s*this\.layout\(\);/);
  });

  it('scena Stats jest zarejestrowana w grze', () => {
    expect(mainSource).toContain("import { StatsScene } from './scenes/StatsScene'");
    expect(mainSource).toContain('StatsScene');
  });
});
