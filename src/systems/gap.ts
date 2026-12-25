/**
 * Luka w zdaniu na ekranie: jedno podkreślenie na każdy znak brakującego wyrazu (W-163).
 *
 * W danych luka to zawsze `___`; liczbę podkreśleń dobiera dopiero widok.
 */

/** Twarda spacja: rozdziela podkreślenia, ale nie pozwala złamać luki między linie. */
const NBSP = '\u00a0';
const GAP = /_{2,}/u;

/**
 * „those” → „_ _ _ _ _”. Apostrof też dostaje podkreślenie, żeby luka nie zdradzała,
 * że chodzi o „can't”. Bez odstępów czcionka zlewa podkreślenia w jedną kreskę.
 */
export function gapFor(answer: string): string {
  return Array.from(answer, (char) => (char === ' ' ? NBSP : '_')).join(NBSP);
}

/** Zdanie z danych z luką dopasowaną do odpowiedzi; napis bez luki zostaje bez zmian. */
export function withGap(sentence: string, answer: string): string {
  return sentence.replace(GAP, () => gapFor(answer));
}
