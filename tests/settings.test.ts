import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  areEnemyBubblesEnabled,
  getEnemyCryLang,
  getEnemyLineLang,
  getSettings,
  resetSettings,
  setEnemyBubblesEnabled,
  setEnemyCryLang,
  setEnemyLineLang,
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

  it('domyślnie okrzyki i kwestie wrogów są po polsku (W-79)', () => {
    expect(DEFAULT_SETTINGS.enemyCryLang).toBe('pl');
    expect(DEFAULT_SETTINGS.enemyLineLang).toBe('pl');
    expect(getEnemyCryLang()).toBe('pl');
    expect(getEnemyLineLang()).toBe('pl');
    expect(getSettings().enemyCryLang).toBe('pl');
    expect(getSettings().enemyLineLang).toBe('pl');
  });

  it('język okrzyków i kwestii zmienia się osobno (W-79)', () => {
    setEnemyCryLang('en');
    expect(getEnemyCryLang()).toBe('en');
    expect(getEnemyLineLang()).toBe('pl');
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, enemyCryLang: 'en' });

    setEnemyLineLang('en');
    expect(getEnemyCryLang()).toBe('en');
    expect(getEnemyLineLang()).toBe('en');

    setEnemyCryLang('pl');
    expect(getEnemyCryLang()).toBe('pl');
    expect(getEnemyLineLang()).toBe('en');

    resetSettings();
    expect(getEnemyCryLang()).toBe('pl');
    expect(getEnemyLineLang()).toBe('pl');
  });

  it('getSettings nie pozwala zmienić ustawień z zewnątrz', () => {
    expect(Object.isFrozen(getSettings())).toBe(true);
  });
});
