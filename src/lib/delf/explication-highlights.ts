// Пошук фраз-доказів (EVIDENCE) усередині ОДНОГО рядка тексту (texte АБО
// accroche окремо — офсети локальні щодо ЦЬОГО рядка, не об'єднаного)
// для панелі "Explication" (задача "add an Explication panel to the
// student CE exercise rows"). Чистий, React-вільний хелпер.
import type { ExplicationItem } from "./parse-explication";

export type ExplicationHighlightRange = { start: number; end: number; n: number };

function rangesOverlap(a: ExplicationHighlightRange, start: number, end: number): boolean {
  return start < a.end && end > a.start;
}

// Перше входження, чутливе до регістру (EXACT substring, п.3 задачі).
// Фраза, якої немає в тексті, — пропускається мовчки. Перетин із уже
// прийнятим діапазоном — теж пропускається ("keep the first and skip
// the overlapping one"), порядок перевірки — порядок N, потім порядок
// фраз усередині EVIDENCE.
export function computeExplicationHighlights(text: string, items: ExplicationItem[]): ExplicationHighlightRange[] {
  const ranges: ExplicationHighlightRange[] = [];
  for (const item of items) {
    for (const phrase of item.evidence) {
      if (!phrase) continue;
      const idx = text.indexOf(phrase);
      if (idx === -1) continue;
      const start = idx;
      const end = idx + phrase.length;
      if (ranges.some((r) => rangesOverlap(r, start, end))) continue;
      ranges.push({ start, end, n: item.n });
    }
  }
  return ranges.sort((a, b) => a.start - b.start);
}
