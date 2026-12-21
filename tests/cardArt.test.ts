import { describe, expect, it } from 'vitest';
import { cardArtTextureKey, cardArtUrl, uniqueCardArt } from '../src/systems/cardArt';
import type { DeckData } from '../src/systems/types';
import rawDeck from '../src/data/deck.json';

const DECK_DATA = rawDeck as unknown as DeckData;

describe('cardArt', () => {
  it('buduje unikalny klucz tekstury z paczki i numeru kafelka', () => {
    expect(cardArtTextureKey({ set: 'dungeon', tile: 104 })).toBe('card-art-dungeon-0104');
    expect(cardArtTextureKey({ set: 'town', tile: 17 })).toBe('card-art-town-0017');
  });

  it('buduje adres pliku w public/assets', () => {
    const url = cardArtUrl({ set: 'town', tile: 93 });
    expect(url).toContain('assets/kenney-tiny-town/Tiles/tile_0093.png');
  });

  it('zwraca tylko unikalne kafelki użyte w deck.json', () => {
    const arts = uniqueCardArt(DECK_DATA.cards);
    const keys = arts.map((art) => cardArtTextureKey(art));

    expect(arts.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
    // Karty rysowane kodem (art: null) nie trafiają na listę wczytywania.
    expect(arts.every((art) => Number.isInteger(art.tile))).toBe(true);
  });
});
