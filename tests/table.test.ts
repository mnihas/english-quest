import { describe, expect, it } from 'vitest';
import { createTable, recordPlay, resetTurn } from '../src/systems/table';
import type { DeckCard } from '../src/systems/types';

function card(id: string, name = id): DeckCard {
  return {
    id,
    name: { pl: name, en: name },
    faction: 'kowale',
    art: null,
    damage: 1,
    effect: null,
    ally: null,
  };
}

function effects(damage = 0, shield = 0, hearts = 0, draw = 0) {
  return { damage, shield, hearts, draw };
}

describe('table', () => {
  it('zaczyna z pustym stołem i zerowym licznikiem', () => {
    const table = createTable();

    expect(table.played).toEqual([]);
    expect(table.stats).toEqual({ damage: 0, shield: 0 });
  });

  it('dokłada zagrane karty i sumuje obrażenia oraz tarczę', () => {
    let table = createTable();
    table = recordPlay(table, card('a'), false, effects(2, 1));
    table = recordPlay(table, card('b'), true, effects(3, 2));

    expect(table.played.map((item) => item.card.id)).toEqual(['a', 'b']);
    expect(table.played.map((item) => item.allyBonus)).toEqual([false, true]);
    expect(table.stats).toEqual({ damage: 5, shield: 3 });
  });

  it('pamięta wszystkie efekty karty do napisów nad miniaturą', () => {
    const table = recordPlay(
      createTable(),
      card('targ'),
      false,
      effects(0, 1, 2, 3),
    );

    expect(table.played[0]).toMatchObject({
      damage: 0,
      shield: 1,
      hearts: 2,
      draw: 3,
    });
    // Licznik tury pokazuje tylko obrażenia i tarczę.
    expect(table.stats).toEqual({ damage: 0, shield: 1 });
  });

  it('nie zmienia starego stołu', () => {
    const table = createTable();
    const next = recordPlay(table, card('a'), false, effects(4, 0));

    expect(table.played).toEqual([]);
    expect(table.stats).toEqual({ damage: 0, shield: 0 });
    expect(next.stats.damage).toBe(4);
  });

  it('pomija ujemne wartości w liczniku', () => {
    const table = recordPlay(createTable(), card('a'), false, effects(-3, -1, -2, -4));
    expect(table.stats).toEqual({ damage: 0, shield: 0 });
    expect(table.played[0]).toMatchObject({ damage: 0, shield: 0, hearts: 0, draw: 0 });
  });

  it('czyści stół na nową turę', () => {
    const table = recordPlay(createTable(), card('a'), true, effects(2, 1));
    const next = resetTurn(table);

    expect(next.played).toEqual([]);
    expect(next.stats).toEqual({ damage: 0, shield: 0 });
  });

  it('pusty stół zostaje tym samym obiektem', () => {
    const table = createTable();
    expect(resetTurn(table)).toBe(table);
  });
});
