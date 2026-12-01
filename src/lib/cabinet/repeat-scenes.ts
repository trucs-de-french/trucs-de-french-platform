// "Час повторити" (Home) — чиста (без DB/React) вибірка СЦЕН для
// повторення, окремо від задачо-рівневого RedoList/redoCount
// (home-data.ts, той самий BILAN_REDO_THRESHOLD_PERCENT, не копія
// порогу). Кандидати (SceneResultCandidate) готує викликач
// (home-data.ts) через buildSceneSummary (scene-summary.ts) — ТУ САМУ
// агрегацію, що картка BILAN сцени, тут лише відбір/сортування/ліміт.
export type RepeatSceneCandidate = {
  sceneId: string;
  productId: string;
  title: string;
  pointsEarned: number;
  pointsPossible: number;
  // internal only — ніколи не показується студенту (percent лишається
  // лише критерієм відбору/сортування, той самий принцип, що redoList
  // у home-data.ts позбувається percent перед поверненням).
  percent: number;
  lastAttemptAt: string;
};

export type RepeatSceneItem = Omit<RepeatSceneCandidate, "percent">;

export const REPEAT_SCENES_MAX = 3;
export const REPEAT_STALE_DAYS = 7;
export const REPEAT_WEAK_THRESHOLD_PERCENT = 70; // == BILAN_REDO_THRESHOLD_PERCENT, перевірено в тесті

export type RepeatScenesState = "items" | "empty" | "fresh";

export type RepeatScenesResult = {
  state: RepeatScenesState;
  items: RepeatSceneItem[];
};

function dropPercent(c: RepeatSceneCandidate): RepeatSceneItem {
  const { percent, ...rest } = c;
  void percent;
  return rest;
}

// "empty" — студент узагалі не має жодної здаваної сцени (candidates
// порожній, бо лише attempted-сцени доходять до цього масиву взагалі —
// фільтр "at least one attempted task" робить сам викликач). "fresh" —
// здавані сцени є, але жодна не слабка (percent<70) і не застаріла
// (>7 днів без спроби) — нічого повторювати зараз.
export function selectRepeatScenes(scenes: RepeatSceneCandidate[], now: Date): RepeatScenesResult {
  // Дедуп по sceneId (захист від дубля на вході — та сама сцена не має
  // потрапити у вибірку двічі, навіть якщо викликач помилково передав
  // її двічі).
  const bySceneId = new Map<string, RepeatSceneCandidate>();
  for (const c of scenes) bySceneId.set(c.sceneId, c);
  const unique = [...bySceneId.values()];

  if (unique.length === 0) return { state: "empty", items: [] };

  // Слабкі — percent < порогу, за зростанням відсотка (найгірше спершу),
  // далі за старішою lastAttemptAt (довше занедбане спершу).
  const weak = unique
    .filter((s) => s.percent < REPEAT_WEAK_THRESHOLD_PERCENT)
    .sort((a, b) => {
      if (a.percent !== b.percent) return a.percent - b.percent;
      return a.lastAttemptAt < b.lastAttemptAt ? -1 : a.lastAttemptAt > b.lastAttemptAt ? 1 : 0;
    });

  // Застарілі — percent >= порогу (бо weak вище вже взяв усе percent<70,
  // множини не перетинаються за конструкцією) І lastAttemptAt СТРОГО
  // старіша за now-7днів (рівно 7 днів — ще не застаріла).
  const staleBefore = new Date(now.getTime() - REPEAT_STALE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const stale = unique
    .filter((s) => s.percent >= REPEAT_WEAK_THRESHOLD_PERCENT && s.lastAttemptAt < staleBefore)
    .sort((a, b) => (a.lastAttemptAt < b.lastAttemptAt ? -1 : a.lastAttemptAt > b.lastAttemptAt ? 1 : 0));

  const combined = [...weak, ...stale].slice(0, REPEAT_SCENES_MAX);

  if (combined.length === 0) return { state: "fresh", items: [] };
  return { state: "items", items: combined.map(dropPercent) };
}
