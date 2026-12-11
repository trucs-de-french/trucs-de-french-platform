import type { UiLang } from "@/lib/ui/product-lang";

// Задача-редизайн "about the film" — синопсис: поточна мова студента
// (profile.ui_lang), потім uk, потім старий description (єдине місце на
// цій сторінці, де description ще читається — задача прямо каже "Do not
// show the old description anywhere else on this page"). Порожній рядок
// трактується як відсутній (адмінська форма шле "" для незаповненого
// textarea) — "Empty fields are simply hidden, no placeholders".
export function resolveFilmSynopsis(
  lang: UiLang,
  synopsis: { uk: string | null; fr: string | null; en: string | null },
  description: string | null
): string | null {
  const byLang: Record<UiLang, string | null> = synopsis;
  const current = byLang[lang];
  if (current && current.trim()) return current;
  if (synopsis.uk && synopsis.uk.trim()) return synopsis.uk;
  return description && description.trim() ? description : null;
}
