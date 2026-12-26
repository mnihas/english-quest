import { NO_SAFE_INSETS } from '../src/systems/layout';
import { describe, expect, it } from 'vitest';
import { parseInset } from '../src/ui/safeArea';

describe('parseInset', () => {
  it('czyta piksele z CSS', () => {
    expect(parseInset('47px')).toBe(47);
    expect(parseInset('12.5px')).toBe(12.5);
  });

  it('brak wartości albo zero daje 0', () => {
    expect(parseInset('')).toBe(0);
    expect(parseInset(null)).toBe(0);
    expect(parseInset(undefined)).toBe(0);
    expect(parseInset('0px')).toBe(0);
  });

  it('nieznany format i wartości ujemne dają 0', () => {
    expect(parseInset('auto')).toBe(0);
    expect(parseInset('-10px')).toBe(0);
  });

  it('domyślne marginesy są zerowe', () => {
    expect(NO_SAFE_INSETS).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });
});
