"use client";

import Link from "next/link";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { useSavedWords } from "@/components/dictionary/saved-words-provider";

// Задача-фікс "кнопка/підказка мають перемикатись одразу" — ОКРЕМИЙ
// клієнтський компонент (той самий принцип, що SavedWordsCount поруч):
// BilanCard лишається серверним, у клієнтський бандл тягнеться лише ЦЕ
// перемикання button<->hint, а не вся розмітка картки. Той самий
// SavedWordsProvider.savedCount, що вже рахує "У моєму словнику" живим —
// однакове правило "які слова можна тренувати" (просто "є збережене
// слово цієї сцени") лишається ТИМ САМИМ, що й до задачі: сама перевірка
// "чи є бодай один переклад" лишається на setup-екрані тренування
// (startCount===0 -> вимкнена кнопка "Почати" + "Немає слів під цей
// вибір" там, не тут) — тут лише "є взагалі ЩО тренувати".
export function BilanTrainCta({
  lang,
  trainHref,
  fallbackCount,
  sceneVocabCount,
}: {
  lang: UiLang;
  trainHref: string;
  fallbackCount: number;
  // Задача-фікс: bilan.trainHint раніше показувався при БУДЬ-якому
  // count===0, навіть коли у сцені Є слова ("Слова сцени" > 0), просто
  // жодне з них ще не збережене — тоді підказка "Натисніть на слово в
  // субтитрах..." хибна (студент УЖЕ бачив слова, йому нема що тиснути
  // заново пояснювати). Підказка доречна лише коли в сцені взагалі НЕМА
  // слів для тренування (sceneVocabCount===0) — тоді й немає сенсу
  // показувати кнопку/якийсь інший текст.
  sceneVocabCount: number;
}) {
  const ctx = useSavedWords();
  const count = ctx ? ctx.savedCount : fallbackCount;

  if (count > 0) {
    return (
      <Link
        href={trainHref}
        className="font-heading flex min-h-[56px] items-center justify-center rounded-[18px] bg-[linear-gradient(180deg,#5a55e6,#3b36c4)] px-8 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-90"
      >
        {t(lang, "bilan.trainButton")}
      </Link>
    );
  }

  if (sceneVocabCount === 0) {
    return <p className="text-left text-sm text-[#55546b] dark:text-[#b8b6d9]">{t(lang, "bilan.trainHint")}</p>;
  }

  return null;
}
