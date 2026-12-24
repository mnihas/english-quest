import { text } from './texts';

/** Nazwa zestawu słówek, np. „Jedzenie”. Gracz nie widzi numerów rozdziałów (W-116). */
export function chapterName(chapter: number): string {
  return text(`chapter.name.${String(chapter)}`);
}
