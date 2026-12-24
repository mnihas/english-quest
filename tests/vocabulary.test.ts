import { describe, expect, it } from 'vitest';
import vocabulary from '../docs/SLOWNICTWO.md?raw';
import { ALL_WORDS } from '../src/systems/gameData';
import { layoutMineSummary } from '../src/systems/mineLayout';
import { fitListSize } from '../src/ui/textStyles';

/** Angielskie wpisy z tabel w rozdziałach 1–13 (słówka, bez wyrażeń i gramatyki). */
function listedWords(): string[] {
  const words = vocabulary.slice(vocabulary.indexOf('## 1. '), vocabulary.indexOf('## 14. '));
  return [...words.matchAll(/^\| ([^|]+) \| [^|]+ \|$/gm)]
    .map((match) => match[1]!)
    .filter((en) => en !== 'Angielski' && !en.startsWith('---'));
}

describe('słówka w grze i lista w SLOWNICTWO.md (W-121)', () => {
  const inGame = new Set(ALL_WORDS.map((word) => word.en));

  it('każde słówko z listy jest w grze', () => {
    // „fast, quickly” to jeden wpis z dwiema formami; gra pyta o pierwszą.
    const missing = listedWords().filter((en) => !inGame.has(en) && !inGame.has(en.split(', ')[0]!));
    expect(missing).toEqual([]);
  });

  it('każde słówko z gry jest na liście', () => {
    const listed = new Set(listedWords().flatMap((en) => [en, ...en.split(', ')]));
    expect(ALL_WORDS.map((word) => word.en).filter((en) => !listed.has(en))).toEqual([]);
  });

  it('każda para mieści się w jednym wierszu podsumowania kopalni', () => {
    const insets = { top: 0, right: 59, bottom: 21, left: 59 };
    for (const width of [layoutMineSummary(960, 540), layoutMineSummary(1168, 540, insets)].map((l) => l.advancedList.width - 4)) {
      for (const word of ALL_WORDS) {
        const pair = `${word.en} = ${word.pl}`;
        expect(pair.length * fitListSize(pair, width, 22) * 0.4, pair).toBeLessThanOrEqual(width);
      }
    }
  });
});
