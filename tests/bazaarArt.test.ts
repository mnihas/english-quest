import { describe, expect, it } from 'vitest';
import {
  hasGoodArt,
  paintBazaarGear,
  paintGift,
  paintGood,
} from '../src/systems/bazaarArt';
import { BAZAAR_UPGRADE_IDS, GOOD_COLORS } from '../src/systems/bazaarData';
import {
  BUBBLE,
  COUNTER_TOP,
  HAVE_NOT_BUTTON,
  HERE_YOU_ARE_BUTTON,
  PATIENCE_BAR,
  TEA_BUTTON,
  givenPlaces,
  offerPlaces,
  pricePlaces,
  shelfPlaces,
} from '../src/systems/bazaarLayout';
import { BAZAAR_DATA } from '../src/systems/gameData';
import type { Rect } from '../src/systems/layout';
import type { PixelBuffer } from '../src/systems/pixelBuffer';

const pixels = (image: PixelBuffer): string => Array.from(image.data).join(',');

describe('rysunki bazaru (W-100)', () => {
  it('każdy towar ma własny rysunek', () => {
    const images = BAZAAR_DATA.goods.map(({ id, colors }) => {
      expect(hasGoodArt(id), id).toBe(true);
      return pixels(paintGood(id, colors ? 'red' : null));
    });
    expect(new Set(images).size).toBe(BAZAAR_DATA.goods.length);
  });

  it('kolory jednego towaru się różnią', () => {
    for (const { id, colors } of BAZAAR_DATA.goods) {
      if (!colors) continue;
      const images = GOOD_COLORS.map((color) => pixels(paintGood(id, color)));
      expect(new Set(images).size, id).toBe(GOOD_COLORS.length);
    }
  });

  it('każdy poziom rozbudowy wygląda inaczej, a prezenty są różne', () => {
    for (const id of BAZAAR_UPGRADE_IDS) {
      const { prices } = BAZAAR_DATA.upgrades[id];
      const images = [0, ...prices].map((_, level) => pixels(paintBazaarGear(id, level)));
      expect(new Set(images).size, id).toBe(prices.length + 1);
    }
    const gifts = BAZAAR_DATA.regulars.map(({ gift }) => pixels(paintGift(gift.kind, gift.color)));
    expect(new Set(gifts).size).toBe(gifts.length);
  });

  it('odrzuca nieznany towar', () => {
    expect(() => paintGood('dragon', null)).toThrow(RangeError);
  });
});

describe('układ bazaru', () => {
  const overlap = (a: Rect, b: Rect): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  const check = (places: readonly Rect[]): void => {
    places.forEach((place, index) => {
      expect(place.x).toBeGreaterThanOrEqual(0);
      expect(place.x + place.width).toBeLessThanOrEqual(960);
      expect(place.y + place.height).toBeLessThanOrEqual(540);
      // Pole dotyku: co najmniej 44 px (W-22).
      expect(Math.min(place.width, place.height)).toBeGreaterThanOrEqual(44);
      for (const other of places.slice(index + 1)) expect(overlap(place, other)).toBe(false);
    });
  };

  it('towary i przyciski mieszczą się i nie nachodzą na siebie', () => {
    const { pack, twins, offer } = BAZAAR_DATA;
    check([...shelfPlaces(pack + twins), HAVE_NOT_BUTTON, TEA_BUTTON]);
    check([...givenPlaces(2), HERE_YOU_ARE_BUTTON]);
    check(offerPlaces(offer));
    check(pricePlaces(3));
    expect(overlap(BUBBLE, PATIENCE_BAR)).toBe(false);
    for (const place of givenPlaces(2)) {
      expect(place.y + place.height).toBeLessThanOrEqual(COUNTER_TOP);
    }
  });
});
