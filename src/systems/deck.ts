/**
 * Talia kart do walki.
 *
 * Walka działa jak prosta gra w budowanie talii: na początku jest 8 kart,
 * w turze dobieramy 3, zagrywamy je po kolei, a zużyte karty idą na stos
 * odrzuconych. Gdy stos do dobrania się skończy, odrzucone wracają po
 * przetasowaniu. Po wygranej walce gracz bierze jedną z trzech nowych kart.
 *
 * Każda karta w talii ma unikalne id egzemplarza, np. "cios#3". Dzięki temu
 * dwie kopie „Uderzenia” da się rozróżnić w ręce, na stole i w oknie talii.
 *
 * Pudło nie wyrzuca karty od razu: karta zostaje w ręce, ale jest zablokowana
 * do końca tury (`blocked`). Blokada znika razem z odrzuceniem ręki.
 *
 * Czysty TypeScript bez Phasera — wszystko da się sprawdzić w Vitest.
 */

import { pickChapterWord } from './difficulty';
import type { WordProgressMap } from './difficulty';
import { localizedText } from './i18n';
import { getCardLang } from './settings';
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
  /** Unikalne id egzemplarza, np. "cios#3". */
  readonly id: string;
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
  /** Id egzemplarzy zablokowanych do końca tury (po błędnej odpowiedzi). */
  readonly blocked: readonly string[];
  /**
   * Kolejka pomylonych słów (W-86) — wracają na pewno w następnej turze.
   * Słowo znika dopiero po odpowiedzi; gdy karta z nim nie została rozliczona,
   * zostaje w kolejce i wróci w kolejnej turze.
   */
  readonly mistakeQueue: readonly string[];
  /** Następny numer karty — rośnie przy każdej nowej karcie z nagrody. */
  readonly nextUid: number;
}

export interface DrawContext {
  /** Słówka wybranego rozdziału i wcześniejszych (W-117). */
  readonly words: readonly Word[];
  /** Wybrany rozdział — wypada 3 razy częściej niż powtórka. */
  readonly chapter: number;
  readonly progress: WordProgressMap;
  /**
   * Czy w tym dobraniu mają pierwszeństwo pomylone słowa z kolejki (W-86).
   * Domyślnie tak; efekt „dobierz” w środku tury przekazuje `false`, żeby
   * pomylone słowo wróciło dopiero na początku następnej tury.
   */
  readonly useMistakeQueue?: boolean;
}

export interface DrawResult {
  readonly deck: DeckState;
  readonly drawn: readonly HandCard[];
  /** Czy przy dobieraniu odrzucone wróciły na stos (tasowanie). */
  readonly shuffled: boolean;
}

/** Id egzemplarza karty, np. "cios#3". */
export function instanceId(card: DeckCard, uid: number): string {
  return `${card.id}#${String(uid)}`;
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
    return { uid: index, id: instanceId(card, index), card };
  });

  return {
    drawPile: rng.shuffle(pile),
    hand: [],
    discardPile: [],
    blocked: [],
    mistakeQueue: [],
    nextUid: pile.length,
  };
}

/**
 * Dokłada pomylone słowo do kolejki (W-86) — wróci na pewno w następnej turze.
 * To samo słowo nie trafia do kolejki dwa razy z rzędu.
 */
export function addMistakeWord(deck: DeckState, wordId: string): DeckState {
  if (deck.mistakeQueue.includes(wordId)) return deck;
  return { ...deck, mistakeQueue: [...deck.mistakeQueue, wordId] };
}

/**
 * Zdejmuje słowo z kolejki pomylonych — wołane po odpowiedzi na nie (W-86).
 * Gdy gracz nie zagrał karty, słowo zostaje w kolejce i wróci w następnej turze.
 */
export function resolveMistakeWord(deck: DeckState, wordId: string): DeckState {
  if (!deck.mistakeQueue.includes(wordId)) return deck;
  return { ...deck, mistakeQueue: deck.mistakeQueue.filter((id) => id !== wordId) };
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
  let shuffled = false;
  const drawn: HandCard[] = [];
  const usedWords = new Set(deck.hand.map((card) => card.wordId));
  // Kolejka pomylonych słów (W-86): jedno słowo na kartę, reszta czeka.
  const queueWords = context.useMistakeQueue === false ? [] : deck.mistakeQueue;
  const queuedWords = new Set(queueWords);
  const wordsById = new Map(context.words.map((word) => [word.id, word]));
  // Limit ręki pilnuje ten moduł, nie scena — inaczej łatwo o kartę bez widoku.
  const room = Math.max(0, HAND_LIMIT - deck.hand.length);
  const wanted = Math.min(count, room);

  for (let index = 0; index < wanted; index += 1) {
    if (drawPile.length === 0) {
      if (discardPile.length === 0) break;
      drawPile = rng.shuffle(discardPile);
      discardPile = [];
      shuffled = true;
    }

    const instance = drawPile.pop();
    if (instance === undefined) break;

    let word: Word | undefined = undefined;
    for (const wordId of queueWords) {
      if (!queuedWords.has(wordId)) continue;
      if (usedWords.has(wordId)) continue;
      const candidate = wordsById.get(wordId);
      if (candidate === undefined) continue;
      queuedWords.delete(wordId);
      word = candidate;
      break;
    }
    if (word === undefined) {
      word = pickChapterWord(rng, context.words, context.chapter, context.progress, [...usedWords]);
    }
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
    shuffled,
  };
}

/** Przenosi kartę z ręki na stos odrzuconych (zagrana albo przepadła). */
export function discardFromHand(deck: DeckState, id: string): DeckState {
  const card = deck.hand.find((item) => item.id === id);
  if (card === undefined) {
    throw new RangeError(`deck: brak karty ${id} w ręce`);
  }

  return {
    ...deck,
    hand: deck.hand.filter((item) => item.id !== id),
    discardPile: [...deck.discardPile, { uid: card.uid, id: card.id, card: card.card }],
    blocked: deck.blocked.filter((item) => item !== id),
  };
}

/**
 * Zagrywa kartę z ręki: odrzuca ją, a potem dobiera karty z efektu (np. „dobierz +1”).
 * Jeden krok zamiast dwóch wywołań w scenie — dzięki temu efekt da się przetestować
 * i nie zależy od kolejności działań w scenie.
 */
export function playFromHand(
  deck: DeckState,
  id: string,
  drawCount: number,
  rng: Rng,
  context: DrawContext,
): DrawResult {
  if (!Number.isInteger(drawCount) || drawCount < 0) {
    throw new RangeError(`deck: zła liczba kart do dobrania ${String(drawCount)}`);
  }

  return drawCards(discardFromHand(deck, id), drawCount, rng, context);
}

/** Blokuje kartę w ręce do końca tury (błędna odpowiedź). */
export function blockCard(deck: DeckState, id: string): DeckState {
  if (!deck.hand.some((item) => item.id === id)) {
    throw new RangeError(`deck: brak karty ${id} w ręce`);
  }
  if (deck.blocked.includes(id)) return deck;
  return { ...deck, blocked: [...deck.blocked, id] };
}

/** Czy karta jest zablokowana do końca tury. */
export function isCardBlocked(deck: DeckState, id: string): boolean {
  return deck.blocked.includes(id);
}

/** Karty w ręce, które można jeszcze zagrać w tej turze. */
export function playableCards(deck: DeckState): readonly HandCard[] {
  return deck.hand.filter((card) => !deck.blocked.includes(card.id));
}

/** Odrzuca całą rękę (koniec walki albo tury) i czyści blokady. */
export function discardHand(deck: DeckState): DeckState {
  if (deck.hand.length === 0 && deck.blocked.length === 0) return deck;

  return {
    ...deck,
    hand: [],
    discardPile: [
      ...deck.discardPile,
      ...deck.hand.map((card) => ({ uid: card.uid, id: card.id, card: card.card })),
    ],
    blocked: [],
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
    drawPile: [
      ...deck.drawPile,
      { uid: deck.nextUid, id: instanceId(card, deck.nextUid), card },
    ],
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

/** Ile różnych srebrnych i złotych kart jest w talii, razem z ręką („Kuta talia”, W-160). */
export function countUpgradedCards(deck: DeckState): number {
  const upgraded = [...deck.drawPile, ...deck.hand, ...deck.discardPile].filter(
    ({ card }) => (card.quality ?? 0) >= 2,
  );
  return new Set(upgraded.map(({ card }) => card.id)).size;
}

/** Ile kart jest w całej talii (bez ręki). */
export function totalCards(deck: DeckState): number {
  return deck.drawPile.length + deck.hand.length + deck.discardPile.length;
}

/** Etykieta karty z numerem egzemplarza, np. „Uderzenie#3” — kopie są rozróżnialne. */
export function cardLabel(instance: CardInstance): string {
  return `${localizedText(instance.card.name, getCardLang()) ?? ''}#${String(instance.uid)}`;
}

/** Jedna grupa w oknie „Talia”: karta i liczba jej kopii. */
export interface DeckGroup {
  readonly card: DeckCard;
  readonly count: number;
  readonly ids: readonly string[];
}

/** Trzy pogrupowane listy — do okna „Talia” z miniaturami. */
export interface DeckGroupLists {
  readonly draw: readonly DeckGroup[];
  readonly discard: readonly DeckGroup[];
  readonly hand: readonly DeckGroup[];
}

function groupPile(pile: readonly CardInstance[]): DeckGroup[] {
  const groups = new Map<string, { card: DeckCard; ids: string[] }>();
  for (const item of pile) {
    const found = groups.get(item.card.id);
    if (found === undefined) {
      groups.set(item.card.id, { card: item.card, ids: [item.id] });
    } else {
      found.ids.push(item.id);
    }
  }

  return [...groups.values()]
    .map((group) => ({ card: group.card, count: group.ids.length, ids: group.ids }))
    .sort((a, b) => {
      const lang = getCardLang();
      const nameA = localizedText(a.card.name, lang) ?? '';
      const nameB = localizedText(b.card.name, lang) ?? '';
      return nameA.localeCompare(nameB, lang === 'pl' ? 'pl' : 'en');
    });
}

/** Trzy listy kart (do dobrania, odrzucone, w ręce) pogrupowane po nazwie. */
export function deckGroups(deck: DeckState): DeckGroupLists {
  return {
    draw: groupPile(deck.drawPile),
    discard: groupPile(deck.discardPile),
    hand: groupPile(deck.hand),
  };
}

/** Nazwy kart w trzech stosach — starszy, tekstowy widok okna „Talia”. */
export interface DeckLists {
  readonly draw: readonly string[];
  readonly discard: readonly string[];
  readonly hand: readonly string[];
}

function expandedLabels(groups: readonly DeckGroup[]): string[] {
  const lang = getCardLang();
  return groups.flatMap((group) => {
    const name = localizedText(group.card.name, lang) ?? '';
    return group.ids.map((id) => id.replace(/^[^#]*#/, `${name}#`));
  });
}

/** Trzy listy kart z numerami egzemplarzy, posortowane po nazwie. */
export function deckLists(deck: DeckState): DeckLists {
  const groups = deckGroups(deck);
  return {
    draw: expandedLabels(groups.draw),
    discard: expandedLabels(groups.discard),
    hand: expandedLabels(groups.hand),
  };
}
