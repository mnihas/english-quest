import { describe, expect, it } from 'vitest';
import {
  HAND_SIZE,
  REWARD_CHOICES,
  addCard,
  createDeck,
  deckLists,
  discardFromHand,
  discardHand,
  drawCards,
  pickRewardCards,
  rewardPool,
  totalCards,
} from '../src/systems/deck';
import type { DeckState } from '../src/systems/deck';
import { createRng } from '../src/systems/rng';
import type { DeckCard, WordsData } from '../src/systems/types';
import rawWords from '../src/data/words.json';

const wordsData = rawWords as unknown as WordsData;
const context = { words: wordsData.words, chapter: 3, progress: {} };

function card(id: string, damage = 1): DeckCard {
  return {
    id,
    name: { pl: id, en: id },
    faction: 'kowale',
    art: null,
    damage,
    effect: null,
    ally: null,
  };
}

const CARDS: DeckCard[] = [card('a'), card('b'), card('c'), card('d'), card('e')];
const STARTING = ['a', 'b', 'c', 'd'];

function newDeck(): DeckState {
  return createDeck(CARDS, STARTING, createRng(1));
}

describe('createDeck', () => {
  it('buduje talię z talii startowej i tasuje ją', () => {
    const deck = newDeck();

    expect(deck.drawPile).toHaveLength(STARTING.length);
    expect(deck.hand).toEqual([]);
    expect(deck.discardPile).toEqual([]);
    expect(deck.nextUid).toBe(STARTING.length);
    expect(totalCards(deck)).toBe(STARTING.length);
  });

  it('odrzuca nieznaną kartę i powtórzone id', () => {
    expect(() => createDeck(CARDS, ['nie-ma'], createRng(1))).toThrow(RangeError);
    expect(() =>
      createDeck([...CARDS, card('a')], ['a'], createRng(1)),
    ).toThrow(RangeError);
  });

  it('odrzuca pustą talię startową', () => {
    expect(() => createDeck(CARDS, [], createRng(1))).toThrow(RangeError);
  });
});

describe('drawCards', () => {
  it('dobiera 3 karty i przypisuje im różne słówka', () => {
    const result = drawCards(newDeck(), HAND_SIZE, createRng(2), context);

    expect(result.drawn).toHaveLength(HAND_SIZE);
    expect(result.deck.hand).toHaveLength(HAND_SIZE);
    expect(result.deck.drawPile).toHaveLength(STARTING.length - HAND_SIZE);
    expect(new Set(result.drawn.map((item) => item.wordId)).size).toBe(HAND_SIZE);
    for (const item of result.drawn) {
      // Karta zawsze pokazuje polskie słowo, więc pytanie jest zawsze PL→EN.
      expect(item.kind).toBe('pl-en');
    }
  });

  it('tasuje stos odrzuconych, gdy stos do dobrania się skończy', () => {
    let deck = createDeck([card('a'), card('b')], ['a', 'b'], createRng(3));
    deck = drawCards(deck, 2, createRng(4), context).deck;
    expect(deck.drawPile).toHaveLength(0);

    deck = discardHand(deck);
    expect(deck.discardPile).toHaveLength(2);

    deck = drawCards(deck, 2, createRng(5), context).deck;
    expect(deck.hand).toHaveLength(2);
    expect(deck.discardPile).toHaveLength(0);
    expect(deck.drawPile).toHaveLength(0);
  });

  it('nie dobiera więcej, niż jest kart', () => {
    const deck = createDeck([card('a')], ['a'], createRng(6));
    const result = drawCards(deck, 3, createRng(7), context);

    expect(result.drawn).toHaveLength(1);
    expect(totalCards(result.deck)).toBe(1);
  });

  it('odrzuca złą liczbę kart', () => {
    expect(() => drawCards(newDeck(), -1, createRng(1), context)).toThrow(RangeError);
    expect(() => drawCards(newDeck(), 1.5, createRng(1), context)).toThrow(RangeError);
  });
});

describe('discardFromHand', () => {
  it('przenosi wybraną kartę na stos odrzuconych', () => {
    const drawn = drawCards(newDeck(), 2, createRng(8), context);
    const id = drawn.drawn[0]!.id;
    const after = discardFromHand(drawn.deck, id);

    expect(after.hand).toHaveLength(1);
    expect(after.discardPile).toHaveLength(1);
    expect(after.discardPile[0]!.id).toBe(id);
    expect(totalCards(after)).toBe(STARTING.length);
  });

  it('rzuca błąd, gdy karty nie ma w ręce', () => {
    expect(() => discardFromHand(newDeck(), 'nie-ma#999')).toThrow(RangeError);
  });
});

describe('deckLists', () => {
  it('zwraca nazwy kart z trzech stosów po kolei', () => {
    let deck = createDeck(CARDS, STARTING, createRng(10));
    const drawn = drawCards(deck, 2, createRng(11), context);
    deck = discardFromHand(drawn.deck, drawn.drawn[0]!.id);

    const lists = deckLists(deck);

    expect(lists.hand).toHaveLength(1);
    expect(lists.discard).toHaveLength(1);
    expect(lists.draw).toHaveLength(STARTING.length - 2);
    expect([...lists.draw].sort()).toEqual(lists.draw);
    expect([...lists.discard].sort()).toEqual(lists.discard);
    expect([...lists.hand].sort()).toEqual(lists.hand);
  });

  it('pusta talia daje puste listy', () => {
    const lists = deckLists(createDeck([card('a')], ['a'], createRng(12)));
    expect(lists.discard).toEqual([]);
    expect(lists.hand).toEqual([]);
    expect(lists.draw).toEqual(['a#0']);
  });
});

describe('nagroda po walce', () => {
  it('pula nagród nie zawiera kart z talii startowej', () => {
    const pool = rewardPool(CARDS, STARTING);
    expect(pool.map((item) => item.id)).toEqual(['e']);
  });

  it('losuje trzy różne karty', () => {
    const reward = pickRewardCards(createRng(9), CARDS, ['a']);
    expect(reward).toHaveLength(REWARD_CHOICES);
    expect(new Set(reward.map((item) => item.id)).size).toBe(REWARD_CHOICES);
    expect(reward.some((item) => item.id === 'a')).toBe(false);
  });

  it('dołożona karta trafia na wierzch stosu do dobrania i zwiększa numer', () => {
    const deck = newDeck();
    const after = addCard(deck, CARDS[4]!);

    expect(after.drawPile).toHaveLength(deck.drawPile.length + 1);
    // Wierzch stosu to koniec tablicy — z niego `drawCards` dobiera jako pierwsze.
    expect(after.drawPile[after.drawPile.length - 1]!.card.id).toBe('e');
    expect(after.drawPile[after.drawPile.length - 1]!.uid).toBe(deck.nextUid);
    expect(after.discardPile).toHaveLength(0);
    expect(after.nextUid).toBe(deck.nextUid + 1);
    expect(totalCards(after)).toBe(STARTING.length + 1);
  });
});
