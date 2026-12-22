// Пошук фраз-доказів (EVIDENCE) усередині ОДНОГО рядка тексту (texte АБО
// accroche окремо — офсети локальні щодо ЦЬОГО рядка, не об'єднаного)
// для панелі "Explication" (задача "add an Explication panel to the
// student CE exercise rows"). Чистий, React-вільний хелпер.
import type { ExplicationItem } from "./parse-explication";

export type ExplicationHighlightRange = { start: number; end: number; n: number };

function rangesOverlap(a: ExplicationHighlightRange, start: number, end: number): boolean {
  return start < a.end && end > a.start;
}

// "add the Explication feature to the stacked DELF CE exercises", п.6 —
// нормалізація ЛИШЕ для ПОШУКУ (офсети лишаються офсетами в ОРИГІНАЛЬНОМУ
// тексті): кожна заміна — РІВНО один символ на один символ (escape-коди,
// щоб не покладатись на видимий гліф у джерелі), тож довжина (і кожен
// індекс) рядка не змінюється — normalizeForMatch(text).indexOf повертає
// offset, чинний напряму для text.slice()/підсвітки. U+00A0 (NBSP) <->
// звичайний пробіл, типографічні апострофи (U+2018/U+2019/U+02BC) <->
// прямий "'" — EVIDENCE у [[explication]] може використовувати інший
// варіант символу, ніж авторський texte.
function normalizeForMatch(s: string): string {
  return s.replace(/ /g, " ").replace(/[‘’ʼ]/g, "'");
}

// Перше входження, нормалізоване за пробілами/апострофами (п.6), інакше
// чутливе до регістру (EXACT substring, п.3 початкової задачі). Фраза,
// якої немає в тексті, — пропускається мовчки (і далі лишається видимою
// праворуч без підсвітки зліва — той самий принцип, п.6: "still show the
// row on the right and name it in the report"). Перетин із уже прийнятим
// діапазоном — теж пропускається ("keep the first and skip the
// overlapping one"), порядок перевірки — порядок N, потім порядок фраз
// усередині EVIDENCE.
export function computeExplicationHighlights(text: string, items: ExplicationItem[]): ExplicationHighlightRange[] {
  const normalizedText = normalizeForMatch(text);
  const ranges: ExplicationHighlightRange[] = [];
  for (const item of items) {
    for (const phrase of item.evidence) {
      if (!phrase) continue;
      const idx = normalizedText.indexOf(normalizeForMatch(phrase));
      if (idx === -1) continue;
      const start = idx;
      const end = idx + phrase.length;
      if (ranges.some((r) => rangesOverlap(r, start, end))) continue;
      ranges.push({ start, end, n: item.n });
    }
  }
  return ranges.sort((a, b) => a.start - b.start);
}
