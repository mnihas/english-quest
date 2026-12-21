/**
 * Talia kart do walki.
 *
 * Walka działa jak prosta gra w budowanie talii: na początku jest 8 kart,
 * w turze dobieramy 3, zagrywamy je po kolei, a zużyte karty idą na stos
 * odrzuconych. Gdy stos do dobrania się skończy, odrzucone wracają po
 * przetasowaniu. Po wygranej walce gracz bierze jedną z trzech nowych kart.
 *
 * Każda karta w ręce dostaje własne losowe słówko (rozdział 3 + powtórki),
 * wybierane z wagami z `difficulty.ts`.
 *
 * Czysty TypeScript bez Phasera — wszystko da się sprawdzić w Vitest.
 */

import { pickWord } from './difficulty';
import type { WordProgressMap } from './difficulty';
import type { QuestionKind } from './questions';
import type { Rng } from './rng';
import type { DeckCard, Word } from './types';

/** Ile kart gracz ma w ręce na początku tury. */
export const HAND_SIZE = 3;

/** Najwięcej kart w ręce — od tego limitu ręka się nie powiększa. */
export const HAND_LIMIT = 6;

/** Ile kart do wyboru dostaje gracz po wygranej walce. */
export const REWARD_CHOICES = 3;

/** Karta w talii — bez słówka, bo słówko dostaje dopiero przy dobraniu. */
export interface CardInstance {
  /** Numer karty w obrębie talii (rozróżnia kopie tej samej karty). */
  readonly uid: number;
  readonly card: DeckCard;
}

/** Karta w ręce: karta akcji plus przypisane słówko i kierunek odpowiedzi. */
export interface HandCard extends CardInstance {
  /** id słówka z words.json. */
  readonly wordId: string;
  /** Czy pytanie jest PL→EN, czy EN→PL. */
  readonly kind: QuestionKind;
}

/** Cała talia: stos do dobrania, ręka i stos odrzuconych. */
export interface DeckState {
  readonly drawPile: readonly CardInstance[];
  readonly hand: readonly HandCard[];
  readonly discardPile: readonly CardInstance[];
  /** Następny numer karty — rośnie przy każdej nowej karcie z nagrody. */
  readonly nextUid: number;
}

export interface DrawContext {
  readonly words: readonly Word[];
  readonly progress: WordProgressMap;
}

export interface DrawResult {
  readonly deck: DeckState;
  readonly drawn: readonly HandCard[];
}

/** Buduje talię z listy id (talia startowa) i tasuje ją. */
export function createDeck(
  cards: readonly DeckCard[],
  startingDeck: readonly string[],
  rng: Rng,
): DeckState {
  if (startingDeck.length === 0) {
    throw new RangeError('deck: pusta talia startowa');
  }

  const byId = new Map<string, DeckCard>();
  for (const card of cards) {
    if (byId.has(card.id)) {
      throw new RangeError(`deck: powtórzone id karty "${card.id}"`);
    }
    byId.set(card.id, card);
  }

  const pile: CardInstance[] = startingDeck.map((id, index) => {
    const card = byId.get(id);
    if (card === undefined) {
      throw new RangeError(`deck: brak karty "${id}" w deck.json`);
    }
    return { uid: index, card };
  });

  return {
    drawPile: rng.shuffle(pile),
    hand: [],
    discardPile: [],
    nextUid: pile.length,
  };
}

/**
 * Dobiera karty do ręki i przypisuje im słówka.
 * Gdy stos do dobrania jest pusty, odrzucone wracają po przetasowaniu.
 * Gdy nie ma już żadnych kart albo ręka jest pełna (`HAND_LIMIT`),
 * dobierze mniej niż proszono (albo zero).
 */
export function drawCards(
  deck: DeckState,
  count: number,
  rng: Rng,
  context: DrawContext,
): DrawResult {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError(`deck: zła liczba kart do dobrania ${String(count)}`);
  }

  let drawPile = deck.drawPile.slice();
  let discardPile = deck.discardPile.slice();
  const drawn: HandCard[] = [];
  const usedWords = new Set(deck.hand.map((card) => card.wordId));
  // Limit ręki pilnuje ten moduł, nie scena — inaczej łatwo o kartę bez widoku.
  const room = Math.max(0, HAND_LIMIT - deck.hand.length);
  const wanted = Math.min(count, room);

  for (let index = 0; index < wanted; index += 1) {
    if (drawPile.length === 0) {
      if (discardPile.length === 0) break;
      drawPile = rng.shuffle(discardPile);
      discardPile = [];
    }

    const instance = drawPile.pop();
    if (instance === undefined) break;

    const word = pickWord(rng, context.words, context.progress, [...usedWords]);
    usedWords.add(word.id);

    drawn.push({
      ...instance,
      wordId: word.id,
      // Karta zawsze pokazuje polskie słowo, więc pytanie jest zawsze PL→EN.
      kind: 'pl-en',
    });
  }

  return {
    deck: {
      ...deck,
      drawPile,
      discardPile,
      hand: [...deck.hand, ...drawn],
    },
    drawn,
  };
}

/** Przenosi kartę z ręki na stos odrzuconych (zagrana albo przepadła). */
export function discardFromHand(deck: DeckState, uid: number): DeckState {
  const card = deck.hand.find((item) => item.uid === uid);
  if (card === undefined) {
    throw new RangeError(`deck: brak karty ${String(uid)} w ręce`);
  }

  return {
    ...deck,
    hand: deck.hand.filter((item) => item.uid !== uid),
    discardPile: [...deck.discardPile, { uid: card.uid, card: card.card }],
  };
}

/**
 * Zagrywa kartę z ręki: odrzuca ją, a potem dobiera karty z efektu (np. „dobierz +1”).
 * Jeden krok zamiast dwóch wywołań w scenie — dzięki temu efekt da się przetestować
 * i nie zależy od kolejności działań w scenie.
 */
export function playFromHand(
  deck: DeckState,
  uid: number,
  drawCount: number,
  rng: Rng,
  context: DrawContext,
): DrawResult {
  if (!Number.isInteger(drawCount) || drawCount < 0) {
    throw new RangeError(`deck: zła liczba kart do dobrania ${String(drawCount)}`);
  }

  return drawCards(discardFromHand(deck, uid), drawCount, rng, context);
}

/** Odrzuca całą rękę (koniec walki albo tury). */
export function discardHand(deck: DeckState): DeckState {
  if (deck.hand.length === 0) return deck;

  return {
    ...deck,
    hand: [],
    discardPile: [
      ...deck.discardPile,
      ...deck.hand.map((card) => ({ uid: card.uid, card: card.card })),
    ],
  };
}

/**
 * Dokłada nową kartę z nagrody na wierzch stosu do dobrania.
 * Dzięki temu gracz dostaje ją w następnej ręce, zamiast czekać, aż odrzucone
 * wrócą po przetasowaniu.
 */
export function addCard(deck: DeckState, card: DeckCard): DeckState {
  return {
    ...deck,
    drawPile: [...deck.drawPile, { uid: deck.nextUid, card }],
    nextUid: deck.nextUid + 1,
  };
}

/** Karty, które mogą pojawić się w nagrodzie — wszystkie spoza talii startowej. */
export function rewardPool(
  cards: readonly DeckCard[],
  startingDeck: readonly string[],
): readonly DeckCard[] {
  const starting = new Set(startingDeck);
  return cards.filter((card) => !starting.has(card.id));
}

/** Losuje trzy różne karty do wyboru po wygranej walce. */
export function pickRewardCards(
  rng: Rng,
  cards: readonly DeckCard[],
  startingDeck: readonly string[],
  count: number = REWARD_CHOICES,
): readonly DeckCard[] {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`deck: zła liczba kart nagrody ${String(count)}`);
  }

  return rng.shuffle(rewardPool(cards, startingDeck)).slice(0, count);
}

/** Ile kart jest w całej talii (bez ręki). */
export function totalCards(deck: DeckState): number {
  return deck.drawPile.length + deck.hand.length + deck.discardPile.length;
}

/** Nazwy kart w trzech stosach — do okienka „Talia”. */
export interface DeckLists {
  readonly draw: readonly string[];
  readonly discard: readonly string[];
  readonly hand: readonly string[];
}

function sortedNames(pile: readonly CardInstance[]): string[] {
  return pile
    .map((item) => cardLabel(item))
    .sort((a, b) => a.localeCompare(b, 'pl'));
}

/** Etykieta karty z numerem egzemplarza, np. „Uderzenie#3” — kopie są rozróżnialne. */
export function cardLabel(instance: CardInstance): string {
  return `${instance.card.name}#${String(instance.uid)}`;
}

/** Trzy listy kart (do dobrania, odrzucone, w ręce) z numerami egzemplarzy, posortowane po nazwie. */
export function deckLists(deck: DeckState): DeckLists {
  return {
    draw: sortedNames(deck.drawPile),
    discard: sortedNames(deck.discardPile),
    hand: sortedNames(deck.hand),
  };
}
