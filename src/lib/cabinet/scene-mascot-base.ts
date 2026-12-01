import { stableIndexFromId } from "./motivation-cats";

// Задача "real scene ordinal for mascot picking" (owner report) — чиста
// арифметика, БЕЗ "use client" і без Supabase: і сервер (page.tsx,
// рахує sceneBase ОДИН раз і передає його вниз пропсом), і клієнт
// (mistakes-mascots.tsx — НЕ перераховує це сам, лише читає пропс, але
// формула лишається тут, а не розмножена по файлах, якщо колись
// знадобиться і там) бачать ОДНУ цю функцію.
//
// sceneOrdinal — 0-based позиція сцени в РЕАЛЬНОМУ списку /cabinet/mistakes
// (той самий порядок, scene-mascot-ordinal.ts) або null, якщо сцена не
// знайдена в тому списку (усі її помилки вже виправлені, прибрана з
// нього, чи RLS її приховала) — у такому разі фолбек на stableIndexFromId
// (FNV-1a хеш sceneId), щоб коти й далі показувались детерміновано,
// просто без гарантії "сусідні сцени — різні коти", яку дає справжній
// ординал.
//
// Крок 5 (не 1, не 2) — ВЗАЄМНО ПРОСТИЙ із n=13 (кількість котів,
// motivation-cats.ts): жодний спільний множник >1 (13 — просте число,
// тож усе, крім кратних 13, взаємно просте з ним) — leftCat/rightCat
// формули (CATS[(2*idx)%n]) тоді проходять УСІ 13 котів по черзі, поки
// idx зростає крок за кроком (сусідні сцени, той самий activeOrdinal),
// а не застрягають у короткому підциклі.
const SCENE_STRIDE = 5;

export function sceneMascotBase(sceneOrdinal: number | null, sceneId: string): number {
  if (sceneOrdinal === null) return stableIndexFromId(sceneId);
  return sceneOrdinal * SCENE_STRIDE;
}
