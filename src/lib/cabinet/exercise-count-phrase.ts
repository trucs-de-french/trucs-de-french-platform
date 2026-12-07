import { pluralizeExercisesNominative } from "@/lib/pluralize-exercises";
import type { UiLang } from "@/lib/ui/product-lang";

// Сторінка фільму (/cabinet/library/[productId]) — "{n} вправ(а/и)" як
// готова фраза (число + вже узгоджене слово), що підставляється в i18n-
// шаблон (напр. "Не почато · {total}") ЄДИНИМ {total}-параметром: t()
// (lib/i18n/t.ts) — лише плоска підстановка рядків, без ICU plural-правил
// усередині самого шаблону, тож слово обирається тут, одним спільним
// місцем для всіх трьох мов, а не дублюється по кожному ключу.
//
// uk — pluralizeExercisesNominative (лічильна форма "1 вправа, 2 вправи,
// 5 вправ", той самий mod10/mod100 принцип, що pluralizePoints) — ТОЧНІША
// версія, ніж наявний library.progress.scenes ("{total} сцен" без
// відмінювання за числом) — задача прямо вимагає "correct Ukrainian
// plural forms" тут, не той самий спрощений підхід.
// fr/en — лише однина/множина (без відмінків): n===1 на винятку.
export function exerciseCountPhrase(lang: UiLang, n: number): string {
  if (lang === "uk") return `${n} ${pluralizeExercisesNominative(n)}`;
  if (lang === "fr") return `${n} exercice${n === 1 ? "" : "s"}`;
  return `${n} exercise${n === 1 ? "" : "s"}`;
}
