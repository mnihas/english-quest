/**
 * Marginesy bezpiecznego obszaru ekranu (notch, wyspa, pasek gestów).
 *
 * Safari na iPhonie z `viewport-fit=cover` rysuje grę pod notchem, więc scena
 * musi sama odsunąć serca, przyciski odpowiedzi i stopkę od krawędzi.
 * Wartości pochodzą z CSS `env(safe-area-inset-*)`; na komputerze są zerowe.
 */
export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const NO_SAFE_INSETS: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Zamienia `"47px"` na `47`; puste albo błędne wartości dają 0. */
export function parseInset(value: string | null | undefined): number {
  if (value === null || value === undefined || value.trim() === '') return 0;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * Czyta aktualne marginesy bezpiecznego obszaru z przeglądarki.
 * Tworzy na chwilę niewidoczny element z paddingiem `env(...)`, bo tylko tak
 * da się poznać te wartości niezawodnie (także w Safari na iOS).
 */
export function readSafeAreaInsets(): SafeAreaInsets {
  if (typeof document === 'undefined') return NO_SAFE_INSETS;

  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = [
    'position:fixed',
    'top:0',
    'left:0',
    'width:0',
    'height:0',
    'visibility:hidden',
    'pointer-events:none',
    'padding-top:env(safe-area-inset-top, 0px)',
    'padding-right:env(safe-area-inset-right, 0px)',
    'padding-bottom:env(safe-area-inset-bottom, 0px)',
    'padding-left:env(safe-area-inset-left, 0px)',
  ].join(';');

  document.body.appendChild(probe);
  const style = getComputedStyle(probe);
  const insets: SafeAreaInsets = {
    top: parseInset(style.paddingTop),
    right: parseInset(style.paddingRight),
    bottom: parseInset(style.paddingBottom),
    left: parseInset(style.paddingLeft),
  };
  probe.remove();
  return insets;
}
