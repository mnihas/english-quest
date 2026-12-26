/** Wspólne sprawdzanie danych z plików JSON przy starcie gry. */

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Czy wartość jest obiektem z polami (nie tablicą). */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Kolor `#rrggbb` jako liczba; `where` mówi w błędzie, które dane są zepsute. */
export function parseHexColor(value: unknown, where: string): number {
  if (typeof value !== 'string' || !HEX_COLOR.test(value)) {
    throw new RangeError(`zły kolor (${where})`);
  }
  return Number.parseInt(value.slice(1), 16);
}
