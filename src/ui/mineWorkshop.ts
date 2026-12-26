import type Phaser from 'phaser';
import type { MineSaveState } from '../systems/mine';
import { text } from '../systems/texts';
import type { MineData } from '../systems/types';
import {
  UPGRADE_IDS,
  clampUpgradeLevel,
  upgradeDisplayValue,
  upgradeOffer,
  type UpgradeId,
} from '../systems/workshop';
import { UpgradePanel } from './upgradePanel';
import { workshopArtTexture } from './workshopArtTextures';

/** Skala rysunku 16×16 w karcie (96×96, W-111). */
export const WORKSHOP_ART_SCALE = 6;

export interface MineWorkshopCallbacks {
  getConfig: () => MineData;
  getMine: () => MineSaveState;
  getMasteredWords: () => number;
  /** Kupuje ulepszenie i zapisuje stan; zwraca true, gdy zakup się udał. */
  onBuy: (id: UpgradeId) => boolean;
  onClose: () => void;
}

function valueLabel(id: UpgradeId, value: number): string {
  if (id === 'pickaxe') return text('mine.workshop.valuePercent', { n: value });
  if (id === 'lamp') return text('mine.workshop.valueSeconds', { n: value });
  return text('mine.workshop.valueCracks', { n: value });
}

/** Warsztat przy kopalni (W-111): kilof, lampa i podpora. */
export class MineWorkshop extends UpgradePanel {
  constructor(scene: Phaser.Scene, callbacks: MineWorkshopCallbacks) {
    super(scene, {
      titleKey: 'mine.workshop.title',
      artScale: WORKSHOP_ART_SCALE,
      getOre: () => callbacks.getMine().ore,
      getItems: () => {
        const config = callbacks.getConfig();
        const mine = callbacks.getMine();
        const mastered = callbacks.getMasteredWords();
        return UPGRADE_IDS.map((id) => {
          const offer = upgradeOffer(config, mine.upgrades, id, mine.ore, mastered);
          const artLevel = clampUpgradeLevel(mine.upgrades[id], offer.maxLevel);
          return {
            name: text(`mine.workshop.${id}`),
            desc: text(`mine.workshop.${id}.desc`),
            offer,
            value: (level: number) => valueLabel(id, upgradeDisplayValue(config, id, level)),
            texture: workshopArtTexture(scene, id, artLevel),
          };
        });
      },
      onBuy: (index) => callbacks.onBuy(UPGRADE_IDS[index]!),
      onClose: callbacks.onClose,
    });
  }
}
