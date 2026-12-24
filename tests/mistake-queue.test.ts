import { describe, expect, it } from 'vitest';
import rawDeck from '../src/data/deck.json';
import rawWords from '../src/data/words.json';
import {
  HAND_SIZE,
  addMistakeWord,
  createDeck,
  discardHand,
  drawCards,
  resolveMistakeWord,
} from '../src/systems/deck';
import { createRng } from '../src/systems/rng';
import type { DeckData, WordsData } from '../src/systems/types';

const DECK_DATA = rawDeck as unknown as DeckData;
const wordsData = rawWords as unknown as WordsData;
const context = { words: wordsData.words, chapter: 3, progress: {} };
const STARTING = DECK_DATA.startingDeck;

function newDeck(seed = 1) {
  return createDeck(DECK_DATA.cards, STARTING, createRng(seed));
}

describe('kolejka pomylonych słów (W-86)', () => {
  it('nowa talia (nowa runa) zaczyna z pustą kolejką', () => {
    expect(newDeck().mistakeQueue).toEqual([]);
  });

  it('pomylone słowo trafia na jedną z kart dobranych w następnej turze', () => {
    let deck = drawCards(newDeck(2), HAND_SIZE, createRng(2), context).deck;
    const missedWord = deck.hand[0]!.wordId;
    deck = addMistakeWord(deck, missedWord);
    expect(deck.mistakeQueue).toEqual([missedWord]);

    // Koniec tury: ręka idzie na odrzucone, nowa tura dobiera 3 karty.
    deck = discardHand(deck);
    const next = drawCards(deck, HAND_SIZE, createRng(3), context);

    expect(next.drawn.map((card) => card.wordId)).toContain(missedWord);
    // Słowo zostaje w kolejce, dopóki gracz na nie nie odpowie.
    expect(next.deck.mistakeQueue).toEqual([missedWord]);
  });

  it('kilka pomylonych: po jednym na kartę, reszta czeka na kolejną turę', () => {
    const words = wordsData.words.slice(0, 4).map((word) => word.id);
    let deck = newDeck(4);
    for (const wordId of words) deck = addMistakeWord(deck, wordId);

    const firstTurn = drawCards(deck, HAND_SIZE, createRng(5), context);
    const drawnWords = firstTurn.drawn.map((card) => card.wordId);
    expect(new Set(drawnWords).size).toBe(HAND_SIZE);
    for (const card of firstTurn.drawn) {
      expect(words).toContain(card.wordId);
    }

    // Jedno słowo czekało na kolejną turę.
    let afterAnswers = firstTurn.deck;
    for (const wordId of drawnWords) {
      afterAnswers = resolveMistakeWord(afterAnswers, wordId);
    }
    expect(afterAnswers.mistakeQueue).toHaveLength(1);

    const secondTurn = drawCards(discardHand(afterAnswers), HAND_SIZE, createRng(6), context);
    expect(secondTurn.drawn[0]!.wordId).toBe(afterAnswers.mistakeQueue[0]);
  });

  it('słowo znika z kolejki dopiero po odpowiedzi — niezagrana karta wraca', () => {
    let deck = addMistakeWord(newDeck(7), 'jacket');
    const first = drawCards(deck, HAND_SIZE, createRng(8), context);
    const cardWithMiss = first.drawn.find((card) => card.wordId === 'jacket');
    expect(cardWithMiss).toBeDefined();
    // Gracz nie odpowiedział na kartę (np. skończył turę).
    const afterTurn = discardHand(first.deck);
    expect(afterTurn.mistakeQueue).toContain('jacket');

    const next = drawCards(afterTurn, HAND_SIZE, createRng(9), context);
    expect(next.drawn.map((card) => card.wordId)).toContain('jacket');
  });

  it('odpowiedź zdejmuje słowo z kolejki i nie wraca ono bez powodu', () => {
    let deck = addMistakeWord(newDeck(10), 'jacket');
    const torn = drawCards(deck, HAND_SIZE, createRng(10), context);
    expect(torn.deck.mistakeQueue).toEqual(['jacket']);

    deck = resolveMistakeWord(torn.deck, 'jacket');
    expect(deck.mistakeQueue).toEqual([]);

    const next = drawCards(discardHand(deck), HAND_SIZE, createRng(11), context);
    expect(next.deck.mistakeQueue).toEqual([]);
  });

  it('to samo pomylone słowo nie dubluje się w kolejce', () => {
    let deck = addMistakeWord(newDeck(12), 'jacket');
    deck = addMistakeWord(deck, 'jacket');
    expect(deck.mistakeQueue).toEqual(['jacket']);
  });

  it('efekt „dobierz” w środku tury nie ściąga pomylonego słowa przed czasem', () => {
    let deck = addMistakeWord(newDeck(15), 'jacket');
    const hand = drawCards(deck, HAND_SIZE, createRng(15), context).deck;
    deck = discardHand(hand);
    const started = drawCards(deck, HAND_SIZE, createRng(16), { ...context, useMistakeQueue: false });
    expect(started.drawn.map((card) => card.wordId)).not.toContain('jacket');
  });

  it('reszta losowania działa jak wcześniej (W-20), a słowa w ręce się nie powtarzają', () => {
    let deck = addMistakeWord(newDeck(13), 'jacket');
    const torn = drawCards(deck, HAND_SIZE, createRng(13), context);
    const ids = torn.drawn.map((card) => card.wordId);
    expect(ids).toContain('jacket');
    expect(new Set(ids).size).toBe(ids.length);

    const other = drawCards(newDeck(14), HAND_SIZE, createRng(14), context);
    expect(new Set(other.drawn.map((card) => card.wordId)).size).toBe(HAND_SIZE);
  });
});
