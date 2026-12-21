/**
 * Grafiki kart: kafelki 16×16 z paczek Kenney (Tiny Dungeon, Tiny Town).
 *
 * Numer kafelka i paczka leżą w `deck.json` w polu `art`, więc nowa karta
 * nie wymaga nowego kodu — wystarczy wpis w danych. Karty bez kafelka
 * (`art: null`) rysuje `ui/cardArtGraphics.ts`.
 *
 * Czysty TypeScript bez Phasera — ścieżki i klucze tekstur można testować.
 */

import { assetUrl } from './assets';
import type { CardArt, DeckCard } from './types';

const PACK_DIRS: Record<CardArt['set'], string> = {
  dungeon: 'kenney-tiny-dungeon',
  town: 'kenney-tiny-town',
};

/** Klucz tekstury w Phaserze, np. "card-art-dungeon-0104". */
export function cardArtTextureKey(art: CardArt): string {
  return `card-art-${art.set}-${String(art.tile).padStart(4, '0')}`;
}

/** Pełny adres pliku kafelka w `public/assets/`. */
export function cardArtUrl(art: CardArt): string {
  const pack = PACK_DIRS[art.set];
  const file = `tile_${String(art.tile).padStart(4, '0')}.png`;
  return assetUrl(`assets/${pack}/Tiles/${file}`);
}

/** Czy grafika jest kafelkiem (true) czy rysowana kodem (false). */
export function hasCardArt(card: DeckCard): boolean {
  return card.art !== null;
}

/** Unikalne kafelki użyte przez karty — tylko te wczytuje BootScene. */
export function uniqueCardArt(cards: readonly DeckCard[]): readonly CardArt[] {
  const seen = new Map<string, CardArt>();
  for (const card of cards) {
    if (card.art === null) continue;
    seen.set(cardArtTextureKey(card.art), card.art);
  }
  return [...seen.values()];
}
