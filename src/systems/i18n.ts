/**
 * Obsługa języków gry (W-92).
 *
 * Lista języków jest w jednym miejscu. Nowy język to dopisanie kodu do
 * `SUPPORTED_LANGS` i tłumaczeń w danych (`src/data/*.json`) — sceny i logika
 * nie wymagają zmian. Teksty w danych są mapami po kodzie języka, np.
 * `{ "pl": "Śluz", "en": "Slime" }`. Brak tłumaczenia w wybranym języku
 * oznacza pokazanie tekstu domyślnego (polskiego), bez błędu.
 *
 * Czysty TypeScript bez Phasera — da się testować w Vitest.
 */
/** Wszystkie języki obsługiwane przez grę. Kolejność = kolejność przełącznika. */
export const SUPPORTED_LANGS = ['pl', 'en'] as const;

/** Kod języka, np. `'pl'` albo `'en'`. */
export type Lang = (typeof SUPPORTED_LANGS)[number];

/** Język używany, gdy brakuje tłumaczenia. */
export const DEFAULT_LANG: Lang = 'pl';

/** Tekst w kilku językach — mapa kod języka → napis. */
export type LocalizedText = Readonly<Partial<Record<Lang, string>>>;

/** Lista tekstów (np. kwestie wroga) w kilku językach. */
export type LocalizedList = Readonly<Partial<Record<Lang, readonly string[]>>>;

/** Czy wartość jest znanym kodem języka. */
export function isSupportedLang(value: unknown): value is Lang {
  return typeof value === 'string' && (SUPPORTED_LANGS as readonly string[]).includes(value);
}

/** Następny język na liście (zawija na początek) — do przełącznika w ustawieniach. */
export function nextLang(lang: Lang): Lang {
  const index = SUPPORTED_LANGS.indexOf(lang);
  return SUPPORTED_LANGS[(index + 1) % SUPPORTED_LANGS.length]!;
}

/**
 * Zwraca tekst w podanym języku, a gdy go brak — po polsku (domyślny język).
 * Zwraca `undefined`, gdy mapa nie ma żadnego z tych tekstów.
 */
export function localizedText(
  map: LocalizedText | null | undefined,
  lang: Lang = DEFAULT_LANG,
): string | undefined {
  if (map === null || map === undefined) return undefined;
  const direct = map[lang];
  if (typeof direct === 'string' && direct.trim() !== '') return direct;
  const fallback = map[DEFAULT_LANG];
  if (typeof fallback === 'string' && fallback.trim() !== '') return fallback;
  return undefined;
}

/**
 * Zwraca listę w podanym języku, a gdy jej brak — po polsku (domyślny język).
 * Gdy nie ma żadnej z nich, zwraca pustą listę.
 */
export function localizedList(
  map: LocalizedList | null | undefined,
  lang: Lang = DEFAULT_LANG,
): readonly string[] {
  if (map === null || map === undefined) return [];
  const direct = map[lang];
  if (Array.isArray(direct)) return direct;
  const fallback = map[DEFAULT_LANG];
  if (Array.isArray(fallback)) return fallback;
  return [];
}
