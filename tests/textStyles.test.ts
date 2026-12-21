import { describe, expect, it } from 'vitest';
import {
  FONT_BODY,
  FONT_TITLE,
  MIN_BODY_SIZE,
  MIN_TITLE_SIZE,
  bodySize,
  bodyStyle,
  cardNameStyle,
  smallStyle,
  titleSize,
  titleStyle,
} from '../src/ui/textStyles';

describe('textStyles', () => {
  it('tytuły i nazwy kart mają wielokrotności 8 px, min. 16 px', () => {
    expect(titleSize(10)).toBe(MIN_TITLE_SIZE);
    expect(titleSize(17)).toBe(16);
    expect(titleSize(20)).toBe(24);
    expect(titleSize(45)).toBe(48);
    expect(titleStyle(19).fontSize).toBe('16px');
    expect(titleStyle(20).fontSize).toBe('24px');
    expect(cardNameStyle(12).fontSize).toBe('16px');
    expect(titleStyle(16).fontFamily).toBe(FONT_TITLE);
    expect(cardNameStyle().fontFamily).toBe(FONT_TITLE);
  });

  it('reszta tekstów ma VT323 i min. 20 px', () => {
    expect(bodySize(8)).toBe(MIN_BODY_SIZE);
    expect(bodySize(21.4)).toBe(21);
    expect(bodyStyle(12).fontSize).toBe('20px');
    expect(smallStyle().fontSize).toBe('20px');
    expect(bodyStyle(24).fontFamily).toBe(FONT_BODY);
    expect(smallStyle().fontFamily).toBe(FONT_BODY);
  });
});
