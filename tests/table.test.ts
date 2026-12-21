import { describe, expect, it } from 'vitest';
import { createTable, recordPlay, resetTurn } from '../src/systems/table';
import type { DeckCard } from '../src/systems/types';

function card(id: string, name = id): DeckCard {
  return {
    id,
    name,
    faction: 'kowale',
    damage: 1,
    effect: null,
    ally: null,
  };
}

describe('table', () => {
  it('zaczyna z pustym stołem i zerowym licznikiem', () => {
    const table = createTable();

    expect(table.played).toEqual([]);
    expect(table.stats).toEqual({ damage: 0, shield: 0 });
  });

  it('dokłada zagrane karty i sumuje obrażenia oraz tarczę', () => {
    let table = createTable();
    table = recordPlay(table, card('a'), false, 2, 1);
    table = recordPlay(table, card('b'), true, 3, 2);

    expect(table.played.map((item) => item.card.id)).toEqual(['a', 'b']);
    expect(table.played.map((item) => item.allyBonus)).toEqual([false, true]);
    expect(table.stats).toEqual({ damage: 5, shield: 3 });
  });

  it('nie zmienia starego stołu', () => {
    const table = createTable();
    const next = recordPlay(table, card('a'), false, 4, 0);

    expect(table.played).toEqual([]);
    expect(table.stats).toEqual({ damage: 0, shield: 0 });
    expect(next.stats.damage).toBe(4);
  });

  it('pomija ujemne wartości w liczniku', () => {
    const table = recordPlay(createTable(), card('a'), false, -3, -1);
    expect(table.stats).toEqual({ damage: 0, shield: 0 });
  });

  it('czyści stół na nową turę', () => {
    const table = recordPlay(createTable(), card('a'), true, 2, 1);
    const next = resetTurn(table);

    expect(next.played).toEqual([]);
    expect(next.stats).toEqual({ damage: 0, shield: 0 });
  });

  it('pusty stół zostaje tym samym obiektem', () => {
    const table = createTable();
    expect(resetTurn(table)).toBe(table);
  });
});
