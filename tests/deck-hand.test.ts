/**
 * Ręka, efekt „dobierz” i nagroda po walce.
 *
 * Pilnuje czterech rzeczy:
 * - zagranie karty z „dobierz” dokłada karty do ręki (2 stare + dobrane),
 * - ręka nigdy nie przekracza `HAND_LIMIT` (6 kart),
 * - karta z nagrody trafia na wierzch stosu do dobrania, więc jest w następnej ręce,
 * - karty w okienku „Talia” mają numer egzemplarza, więc kopie są rozróżnialne.
 */

import { describe, expect, it } from 'vitest';
import {
  HAND_LIMIT,
  HAND_SIZE,
  addCard,
  createDeck,
  deckLists,
  discardHand,
  drawCards,
  playFromHand,
  totalCards,
} from '../src/systems/deck';
import type { DeckState } from '../src/systems/deck';
import { createRng } from '../src/systems/rng';
import type { DeckData, WordsData } from '../src/systems/types';
import rawDeck from '../src/data/deck.json';
import rawWords from '../src/data/words.json';

const DECK_DATA = rawDeck as unknown as DeckData;
const CARDS = DECK_DATA.cards;
const STARTING = DECK_DATA.startingDeck;
const wordsData = rawWords as unknown as WordsData;
const context = { words: wordsData.words, progress: {} };

function newDeck(seed: number): DeckState {
  return createDeck(CARDS, STARTING, createRng(seed));
}

/** Pierwsza tura: ręka 3 kart. */
function firstHand(seed: number): DeckState {
  return drawCards(newDeck(seed), HAND_SIZE, createRng(seed), context).deck;
}

describe('zagranie karty z efektem „dobierz”', () => {
  it('„dobierz +1”: ręka 3 kart → 2 stare + 1 dobrana', () => {
    const rng = createRng(2);
    const start = firstHand(2);
    const total = totalCards(start);
    expect(start.hand).toHaveLength(HAND_SIZE);

    const played = start.hand[0]!;
    const left = start.hand.slice(1).map((item) => item.uid);

    const drawn = playFromHand(start, played.uid, 1, rng, context);
    const deck = drawn.deck;

    expect(drawn.drawn).toHaveLength(1);
    expect(deck.hand).toHaveLength(HAND_SIZE);
    // Dwie stare karty zostały, trzecia to nowo dobrana.
    expect(deck.hand.slice(0, 2).map((item) => item.uid)).toEqual(left);
    expect(deck.hand[2]!.uid).toBe(drawn.drawn[0]!.uid);
    expect(deck.hand[2]!.uid).not.toBe(played.uid);
    expect(deck.discardPile.some((item) => item.uid === played.uid)).toBe(true);
    expect(totalCards(deck)).toBe(total);
    expect(deckLists(deck).hand).toHaveLength(HAND_SIZE);
  });

  it('sojusz „dobierz +2”: ręka 3 kart → 4 karty', () => {
    const rng = createRng(3);
    const start = firstHand(3);
    const total = totalCards(start);

    const played = start.hand[0]!;
    const drawn = playFromHand(start, played.uid, 2, rng, context);

    expect(drawn.drawn).toHaveLength(2);
    expect(drawn.deck.hand).toHaveLength(HAND_SIZE + 1);
    expect(totalCards(drawn.deck)).toBe(total);
  });

  it('bez efektu (drawCount 0): karta znika z ręki i nic nie ma dosłaniać', () => {
    const start = firstHand(10);
    const played = start.hand[0]!;
    const drawn = playFromHand(start, played.uid, 0, createRng(10), context);

    expect(drawn.drawn).toEqual([]);
    expect(drawn.deck.hand).toHaveLength(HAND_SIZE - 1);
  });

  it('pusty stos do dobrania: karty wracają z odrzuconych po przetasowaniu', () => {
    const rng = createRng(4);
    // Mała talia: 3 karty to cała ręka, stos do dobrania jest pusty od początku.
    let deck = createDeck(CARDS, ['cios', 'grosz', 'zaslona'], createRng(4));
    deck = drawCards(deck, HAND_SIZE, rng, context).deck;
    expect(deck.drawPile).toHaveLength(0);

    const played = deck.hand[0]!;
    const drawn = playFromHand(deck, played.uid, 1, rng, context);

    expect(drawn.drawn).toHaveLength(1);
    // Jedyna karta w odrzuconych to właśnie zagrana karta — wraca do ręki.
    expect(drawn.drawn[0]!.uid).toBe(played.uid);
    expect(drawn.deck.hand).toHaveLength(HAND_SIZE);
  });

  it('pełna ręka: dobranie z efektu nie przekracza 6 kart', () => {
    let deck = newDeck(5);
    deck = drawCards(deck, HAND_LIMIT, createRng(5), context).deck;
    expect(deck.hand).toHaveLength(HAND_LIMIT);

    // Zagranie karty z „dobierz +2” zwalnia jedno miejsce, więc dojdzie najwyżej 1 karta.
    const played = deck.hand[0]!;
    const drawn = playFromHand(deck, played.uid, 2, createRng(6), context);

    expect(drawn.drawn).toHaveLength(1);
    expect(drawn.deck.hand).toHaveLength(HAND_LIMIT);
  });

  it('ręka nigdy nie przekracza 6 kart, nawet przy wielu dobraniach', () => {
    let deck = firstHand(6);
    deck = drawCards(deck, 20, createRng(7), context).deck;

    expect(deck.hand.length).toBeLessThanOrEqual(HAND_LIMIT);
  });

  it('każda karta w talii ma unikalny numer egzemplarza (uid)', () => {
    const deck = drawCards(newDeck(5), HAND_LIMIT, createRng(5), context).deck;
    const all = [...deck.hand, ...deck.drawPile, ...deck.discardPile].map((item) => item.uid);

    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(STARTING.length);
  });

  it('okienko „Talia” pokazuje numer egzemplarza, więc kopie są rozróżnialne', () => {
    // Talia startowa ma 5 × „Uderzenie”, więc w pełnej ręce są kopie tej samej karty.
    const deck = drawCards(newDeck(8), HAND_LIMIT, createRng(9), context).deck;
    const hand = deckLists(deck).hand;

    expect(hand).toHaveLength(HAND_LIMIT);
    // Każdy wpis kończy się numerem egzemplarza, np. „Uderzenie#3”.
    for (const entry of hand) expect(entry).toMatch(/#\d+$/);
    // Dwie kopie tej samej karty to dwa różne wpisy.
    expect(new Set(hand).size).toBe(hand.length);
  });
});

describe('karta z nagrody po pokonaniu wroga', () => {
  it('trafia na wierzch stosu do dobrania i jest w ręce od razu w następnej turze', () => {
    const rng = createRng(11);
    let deck = firstHand(11);
    const reward = CARDS.find((item) => item.id === 'iskry')!;
    expect(reward).toBeDefined();

    // Koniec walki: wybrana nagroda, reszta ręki odrzucona, nowa tura.
    deck = addCard(deck, reward);
    const rewardUid = deck.nextUid - 1;
    deck = discardHand(deck);
    deck = drawCards(deck, HAND_SIZE, rng, context).deck;

    const inHand = deck.hand.find((item) => item.uid === rewardUid);
    expect(inHand?.card.id).toBe('iskry');
  });
});
