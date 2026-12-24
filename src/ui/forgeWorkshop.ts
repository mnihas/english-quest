import type Phaser from 'phaser';
import { FORGE_ART } from '../systems/assets';
import {
  forgeUpgradeOffer,
  forgeUpgradeValue,
  type ForgeSave,
  type ForgeUpgradeId,
} from '../systems/forgeAlbum';
import { FORGE_DATA } from '../systems/gameData';
import { text } from '../systems/texts';
import { UpgradePanel } from './upgradePanel';

/** Kolejność kart w okienku i kolumna rysunku w `forge-upgrades.png`. */
const ITEMS: ReadonlyArray<{ readonly id: ForgeUpgradeId; readonly column: number }> = [
  { id: 'hearth', column: 1 },
  { id: 'bellows', column: 0 },
  { id: 'rack', column: 2 },
];
const ART_COLUMNS = 3;

export function forgeUpgradeFrame(id: ForgeUpgradeId, level: number): number {
  return level * ART_COLUMNS + ITEMS.find((item) => item.id === id)!.column;
}

export interface ForgeWorkshopCallbacks {
  getForge: () => ForgeSave;
  getOre: () => number;
  getMasteredWords: () => number;
  onBuy: (id: ForgeUpgradeId) => boolean;
  onClose: () => void;
}

/** Rozbudowa kuźni (W-130): palenisko, miech i stojak. */
export class ForgeWorkshop extends UpgradePanel {
  constructor(scene: Phaser.Scene, callbacks: ForgeWorkshopCallbacks) {
    super(scene, {
      titleKey: 'forge.workshop.title',
      artScale: 4,
      getOre: callbacks.getOre,
      getItems: () => {
        const forge = callbacks.getForge();
        return ITEMS.map(({ id }) => ({
          name: text(`forge.workshop.${id}`),
          desc: text(`forge.workshop.${id}.desc`),
          offer: forgeUpgradeOffer(
            forge,
            FORGE_DATA,
            id,
            callbacks.getOre(),
            callbacks.getMasteredWords(),
          ),
          value: (level: number) => {
            const n = forgeUpgradeValue(FORGE_DATA, id, level);
            return id === 'hearth' ? text('mine.workshop.valuePercent', { n }) : String(n);
          },
          texture: FORGE_ART.upgrades.key,
          frame: forgeUpgradeFrame(id, forge.upgrades[id]),
        }));
      },
      onBuy: (index) => callbacks.onBuy(ITEMS[index]!.id),
      onClose: callbacks.onClose,
    });
  }
}
