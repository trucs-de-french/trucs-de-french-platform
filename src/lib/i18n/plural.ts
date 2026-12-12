import type { UiLang } from "@/lib/ui/product-lang";
import { t, type MessageKey } from "./t";

const LOCALE: Record<UiLang, string> = { uk: "uk", fr: "fr", en: "en" };

export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

// Intl.PluralRules.select(n) повертає категорію ("one"/"few"/"many"/"other"
// для uk, лише "one"/"other" для fr/en) — forms може не мати всіх категорій
// (fr/en ніколи не дають few/many), тоді падаємо на forms.other.
export function plural(lang: UiLang, n: number, forms: PluralForms): string {
  const category = new Intl.PluralRules(LOCALE[lang]).select(n);
  return forms[category] ?? forms.other;
}

// tPlural — той самий Intl.PluralRules.select, але категорія підставляється
// в i18n-КЛЮЧ ("{baseKey}.one"/".few"/".many"/".other", lib/i18n/messages/
// *.ts), а не в об'єкт forms{} у викличному коді — для фраз, де сама форма
// слова живе в словнику (перекладачка редагує текст, не код), на відміну
// від plural() вище (forms{} прямо в компоненті, короткі разові випадки).
// `${baseKey}.${category}` — динамічний ключ, `as MessageKey` (той самий
// паттерн, що film.genre.${id} у film-about-block.tsx) — TS не може
// перевірити конкатенацію рядків на етапі компіляції, тож словники
// (uk.ts/fr.ts/en.ts) мусять мати всі чотири суфікси для кожного baseKey.
export function tPlural(
  lang: UiLang,
  baseKey: string,
  n: number,
  params?: Record<string, string | number>
): string {
  const category = new Intl.PluralRules(LOCALE[lang]).select(n);
  const key = `${baseKey}.${category}` as MessageKey;
  return t(lang, key, params);
}
