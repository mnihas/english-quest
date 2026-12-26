import { describe, expect, it } from 'vitest';
import {
  FISH_HEIGHT,
  FISH_WIDTH,
  GEAR_ART_SIZE,
  hasFishLook,
  paintFish,
  paintGear,
} from '../src/systems/harbourArt';
import { HARBOUR_UPGRADE_IDS, HARBOUR_ZONES } from '../src/systems/harbourData';
import { FISH_SWAY, HARBOUR_HEADER, SEA_LEVEL, fishPlaces } from '../src/systems/harbourLayout';
import { HARBOUR_DATA } from '../src/systems/gameData';
import { layoutGameFrame } from '../src/systems/gameFrame';
import { bottom, intersects, right } from '../src/systems/layout';

const PHONE = { top: 0, right: 47, bottom: 21, left: 47 };
const NONE = { top: 0, right: 0, bottom: 0, left: 0 };

describe('układ przystani (W-99)', () => {
  it('środkowe pole stoi na środku, a na iPadzie także w pionie', () => {
    expect(layoutGameFrame(1168, 540, PHONE)).toMatchObject({ x: 104, y: 0, left: 47, right: 1121 });
    expect(layoutGameFrame(960, 720, NONE)).toMatchObject({ x: 0, y: 90 });
  });

  it('ryby pływają w wodzie, nie nachodzą na siebie i mieszczą się na telefonie', () => {
    for (const zone of HARBOUR_ZONES) {
      const places = fishPlaces(zone, HARBOUR_DATA.choices[zone]);
      expect(places).toHaveLength(HARBOUR_DATA.choices[zone]);
      for (const place of places) {
        expect(place.y).toBeGreaterThan(Math.max(SEA_LEVEL, HARBOUR_HEADER));
        expect(bottom(place)).toBeLessThanOrEqual(540 - PHONE.bottom);
        expect(place.x - FISH_SWAY).toBeGreaterThanOrEqual(0);
        expect(right(place) + FISH_SWAY).toBeLessThanOrEqual(960);
        expect(place.height).toBeGreaterThanOrEqual(44);
      }
      for (let i = 0; i < places.length; i += 1) {
        for (let j = i + 1; j < places.length; j += 1) {
          // Najgorszy przypadek: jedna ryba odpływa w lewo, a druga w prawo.
          const wide = { ...places[i]!, x: places[i]!.x - FISH_SWAY, width: places[i]!.width + FISH_SWAY * 2 };
          expect(intersects(wide, places[j]!)).toBe(false);
        }
      }
    }
  });
});

describe('rysunki przystani (W-99, W-140)', () => {
  it('każdy gatunek ma własny rysunek z obrysem, a cień ma jeden kolor', () => {
    const seen = new Set<string>();
    for (const { id } of HARBOUR_DATA.fish) {
      expect(hasFishLook(id), id).toBe(true);
      const art = paintFish(id);
      expect([art.width, art.height]).toEqual([FISH_WIDTH, FISH_HEIGHT]);
      seen.add(art.data.join());
      const shadow = paintFish(id, 0x0a2038);
      const colors = new Set<string>();
      for (let at = 0; at < shadow.data.length; at += 4) {
        if (shadow.data[at + 3]! > 0) colors.add(shadow.data.slice(at, at + 3).join());
      }
      expect([...colors]).toEqual(['10,32,56']);
    }
    expect(seen.size).toBe(HARBOUR_DATA.fish.length);
    expect(() => paintFish('smok')).toThrow(/nieznana/);
  });

  it('sprzęt z szopy wygląda inaczej na każdym poziomie', () => {
    for (const id of HARBOUR_UPGRADE_IDS) {
      const levels = HARBOUR_DATA.upgrades[id].prices.length + 1;
      const looks = new Set(
        Array.from({ length: levels }, (_, level) => paintGear(id, level).data.join()),
      );
      expect(looks.size).toBe(levels);
      expect(paintGear(id, 0).width).toBe(GEAR_ART_SIZE);
    }
  });
});
