// Точка фокусу обкладинки курсу (products.cover_focus_x/y,
// 0079_cover_focus_point.sql) — студентська сторона НІКОЛИ не бачить
// самі числа (задача "No percentages are shown to students"), лише цей
// CSS-рядок у object-position/background-position. Number() + clamp —
// той самий захист, що validCoverFocus на сервері (admin/courses/
// actions.ts): колонка NOT NULL default 50, але будь-яке значення з
// клієнтського типу тут трактуємо як недовірене (null/undefined — поки
// міграція не застосована, product.cover_focus_x просто відсутнє в
// рядку).
export type CoverFocusFields = {
  cover_focus_x: number | string | null | undefined;
  cover_focus_y: number | string | null | undefined;
};

function clampedFocusValue(raw: number | string | null | undefined): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 50;
  return Math.min(100, Math.max(0, n));
}

export function coverObjectPosition(
  x: number | string | null | undefined,
  y: number | string | null | undefined
): string {
  return `${clampedFocusValue(x)}% ${clampedFocusValue(y)}%`;
}

// Задача "add an optional second, wide course cover" — одне місце, що
// вирішує "широка чи основна" для продуктових карток (home-data.ts/
// library-data.ts/progress-data.ts): широка (cover_wide_url) і своя точка
// фокусу, коли вона є, інакше основна обкладинка з основною точкою — та
// сама умова скрізь, не копіпаста if/else по кожному файлу.
export type CoverRow = {
  cover_image_url: string | null;
  cover_focus_x: number | string | null | undefined;
  cover_focus_y: number | string | null | undefined;
  cover_wide_url?: string | null;
  cover_wide_focus_x?: number | string | null | undefined;
  cover_wide_focus_y?: number | string | null | undefined;
};

export function effectiveCover(row: CoverRow): {
  url: string | null;
  focusX: number | string | null | undefined;
  focusY: number | string | null | undefined;
} {
  if (row.cover_wide_url) {
    return { url: row.cover_wide_url, focusX: row.cover_wide_focus_x, focusY: row.cover_wide_focus_y };
  }
  return { url: row.cover_image_url, focusX: row.cover_focus_x, focusY: row.cover_focus_y };
}
