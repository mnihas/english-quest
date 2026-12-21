import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  areEnemyBubblesEnabled,
  getSettings,
  resetSettings,
  setEnemyBubblesEnabled,
} from '../src/systems/settings';

describe('ustawienia gry', () => {
  beforeEach(() => {
    resetSettings();
  });

  it('domyślnie dymki wrogów są ukryte', () => {
    expect(DEFAULT_SETTINGS.showEnemyBubbles).toBe(false);
    expect(areEnemyBubblesEnabled()).toBe(false);
    expect(getSettings().showEnemyBubbles).toBe(false);
  });

  it('włączenie i wyłączenie dymków zmienia tylko to jedno ustawienie', () => {
    setEnemyBubblesEnabled(true);
    expect(areEnemyBubblesEnabled()).toBe(true);
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, showEnemyBubbles: true });

    setEnemyBubblesEnabled(false);
    expect(areEnemyBubblesEnabled()).toBe(false);
  });

  it('reset przywraca wartości domyślne', () => {
    setEnemyBubblesEnabled(true);
    resetSettings();
    expect(areEnemyBubblesEnabled()).toBe(false);
  });

  it('getSettings nie pozwala zmienić ustawień z zewnątrz', () => {
    expect(Object.isFrozen(getSettings())).toBe(true);
  });
});
