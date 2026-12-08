"use client";

import { useSavedWords } from "./saved-words-provider";

// Задача-редизайн BILAN ("У моєму словнику" має оновлюватись без reload) —
// ОКРЕМИЙ маленький клієнтський компонент, не весь bilan-card.tsx: BilanCard
// лишається серверним (і решта картки, і сам BilanCard НЕ потребують жодного
// клієнтського стану), тож у клієнтський бандл тягнеться лише ЦЕ число, а
// не вся розмітка вердикту/підсумку/статкарт. fallback — число з сервера
// (page.tsx, savedWordsForScene.length), показується, поки немає
// SavedWordsProvider (студент не залогінений — тоді й сам BilanCard-блок із
// кнопкою тренування все одно не рендериться вище по дереву) чи на першому
// кадрі до монтування контексту.
export function SavedWordsCount({ fallback }: { fallback: number }) {
  const ctx = useSavedWords();
  return <>{ctx ? ctx.savedCount : fallback}</>;
}
