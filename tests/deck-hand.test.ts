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
  blockCard,
  createDeck,
  deckGroups,
  deckLists,
  discardHand,
  drawCards,
  instanceId,
  isCardBlocked,
  playFromHand,
  playableCards,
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
const context = { words: wordsData.words, chapter: 3, progress: {} };

function card() {
  return {
    id: 'cios',
    name: { pl: 'Uderzenie', en: 'Strike' },
    faction: 'kowale' as const,
    art: null,
    damage: 1,
    effect: null,
    ally: null,
  };
}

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
    const left = start.hand.slice(1).map((item) => item.id);

    const drawn = playFromHand(start, played.id, 1, rng, context);
    const deck = drawn.deck;

    expect(drawn.drawn).toHaveLength(1);
    expect(deck.hand).toHaveLength(HAND_SIZE);
    // Dwie stare karty zostały, trzecia to nowo dobrana.
    expect(deck.hand.slice(0, 2).map((item) => item.id)).toEqual(left);
    expect(deck.hand[2]!.id).toBe(drawn.drawn[0]!.id);
    expect(deck.hand[2]!.id).not.toBe(played.id);
    expect(deck.discardPile.some((item) => item.id === played.id)).toBe(true);
    expect(totalCards(deck)).toBe(total);
    expect(deckLists(deck).hand).toHaveLength(HAND_SIZE);
  });

  it('sojusz „dobierz +2”: ręka 3 kart → 4 karty', () => {
    const rng = createRng(3);
    const start = firstHand(3);
    const total = totalCards(start);

    const played = start.hand[0]!;
    const drawn = playFromHand(start, played.id, 2, rng, context);

    expect(drawn.drawn).toHaveLength(2);
    expect(drawn.deck.hand).toHaveLength(HAND_SIZE + 1);
    expect(totalCards(drawn.deck)).toBe(total);
  });

  it('bez efektu (drawCount 0): karta znika z ręki i nic nie ma dosłaniać', () => {
    const start = firstHand(10);
    const played = start.hand[0]!;
    const drawn = playFromHand(start, played.id, 0, createRng(10), context);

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
    const drawn = playFromHand(deck, played.id, 1, rng, context);

    expect(drawn.drawn).toHaveLength(1);
    // Jedyna karta w odrzuconych to właśnie zagrana karta — wraca do ręki.
    expect(drawn.drawn[0]!.id).toBe(played.id);
    expect(drawn.deck.hand).toHaveLength(HAND_SIZE);
  });

  it('pełna ręka: dobranie z efektu nie przekracza 6 kart', () => {
    let deck = newDeck(5);
    deck = drawCards(deck, HAND_LIMIT, createRng(5), context).deck;
    expect(deck.hand).toHaveLength(HAND_LIMIT);

    // Zagranie karty z „dobierz +2” zwalnia jedno miejsce, więc dojdzie najwyżej 1 karta.
    const played = deck.hand[0]!;
    const drawn = playFromHand(deck, played.id, 2, createRng(6), context);

    expect(drawn.drawn).toHaveLength(1);
    expect(drawn.deck.hand).toHaveLength(HAND_LIMIT);
  });

  it('ręka nigdy nie przekracza 6 kart, nawet przy wielu dobraniach', () => {
    let deck = firstHand(6);
    deck = drawCards(deck, 20, createRng(7), context).deck;

    expect(deck.hand.length).toBeLessThanOrEqual(HAND_LIMIT);
  });

  it('każda karta w talii ma unikalne id egzemplarza', () => {
    const deck = drawCards(newDeck(5), HAND_LIMIT, createRng(5), context).deck;
    const all = [...deck.hand, ...deck.drawPile, ...deck.discardPile].map((item) => item.id);

    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(STARTING.length);
    for (const id of all) expect(id).toMatch(/^[a-z-]+#\d+$/);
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
    const rewardId = deck.drawPile[deck.drawPile.length - 1]!.id;
    deck = discardHand(deck);
    deck = drawCards(deck, HAND_SIZE, rng, context).deck;

    const inHand = deck.hand.find((item) => item.id === rewardId);
    expect(inHand?.card.id).toBe('iskry');
  });
});

describe('pudło blokuje kartę do końca tury', () => {
  it('zablokowana karta zostaje w ręce i nie da się jej zagrać', () => {
    const deck = firstHand(21);
    const blockedCard = deck.hand[0]!;
    const next = blockCard(deck, blockedCard.id);

    expect(next.hand).toHaveLength(HAND_SIZE);
    expect(isCardBlocked(next, blockedCard.id)).toBe(true);
    expect(playableCards(next)).toHaveLength(HAND_SIZE - 1);
    expect(playableCards(next).some((card) => card.id === blockedCard.id)).toBe(false);
  });

  it('blokada nie zmienia starego stanu talii', () => {
    const deck = firstHand(22);
    const id = deck.hand[0]!.id;
    const next = blockCard(deck, id);

    expect(isCardBlocked(deck, id)).toBe(false);
    expect(isCardBlocked(next, id)).toBe(true);
  });

  it('odrzucenie ręki zdejmuje blokady i przenosi karty na stos', () => {
    let deck = firstHand(23);
    deck = blockCard(deck, deck.hand[0]!.id);
    const next = discardHand(deck);

    expect(next.hand).toHaveLength(0);
    expect(next.blocked).toEqual([]);
    expect(next.discardPile).toHaveLength(HAND_SIZE);
  });

  it('drugie zablokowanie tej samej karty niczego nie psuje', () => {
    const deck = firstHand(24);
    const id = deck.hand[0]!.id;
    const once = blockCard(deck, id);
    expect(blockCard(once, id)).toBe(once);
  });
});

describe('id egzemplarza i grupowanie w oknie „Talia”', () => {
  it('instanceId składa się z id karty i numeru, np. "cios#3"', () => {
    expect(instanceId(card(), 3)).toBe('cios#3');
  });

  it('te same karty są zgrupowane z licznikiem kopii', () => {
    const deck = createDeck(CARDS, ['cios', 'cios', 'grosz', 'cios'], createRng(31));
    const groups = deckGroups(deck);
    const cios = groups.draw.find((group) => group.card.id === 'cios');

    expect(cios?.count).toBe(3);
    expect(cios?.ids).toHaveLength(3);
    expect(new Set(cios?.ids).size).toBe(3);
    expect(groups.draw).toHaveLength(2);
    expect(groups.draw.find((group) => group.card.id === 'grosz')?.count).toBe(1);
  });

  it('pusta talia daje puste grupy', () => {
    const groups = deckGroups(createDeck(CARDS, ['cios'], createRng(32)));
    expect(groups.hand).toEqual([]);
    expect(groups.discard).toEqual([]);
    expect(groups.draw).toHaveLength(1);
  });
});
