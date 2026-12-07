// "Робота над помилками" (standalone сторінка /cabinet/mistakes), крок 1 —
// чиста модель групування (без Supabase/React), спільна з серверним
// фетчем (page.tsx) і тестами (mistakes-overview.test.ts). Повторює
// семантику сценової сторінки (scenes/[sceneId]/page.tsx ~518-610) і
// buildErrorReviewEntry (error-review.ts) НАПРЯМУ (та сама функція, не
// копія правила), щоб "нерозв'язано" тут завжди означало те саме, що на
// сторінці сцени.
//
// Ефективний scene_id завдання — resolveTaskSceneId (scene-task-
// attribution.ts, той самий спільний хелпер, що home-data.ts/achievements.ts/
// library-data.ts/progress-data.ts/film-page-data.ts): tasks.scene_id,
// якщо задано, інакше scene_id ГРУПИ (tasks.task_group_id -> task_groups.
// scene_id), інакше, для групи, прикріпленої до content-блоку, task_groups.
// scene_content_block_id -> scene_content_blocks.scene_id — ЛИШЕ коли цей
// content-блок реально видимий студенту (visibleContentBlockIds,
// задача-виправлення "A: ... which miss block-attached groups" — попередня
// версія тут перевіряла лише task_groups.scene_id напряму, пропускаючи
// групи, прикріплені через content-блок). Завдання без жодного ефективного
// scene_id (DELF-завдання продукту без групи й без прямої сцени) лишаються
// виключені, як і раніше: єдиний існуючий UI виправлення (ErrorReviewBlock/
// ErrorReviewBlock-похідна сторінка /cabinet/mistakes/[sceneId]) прив'язана
// до сцени — для задач без жодної сцени такого блоку немає ніде в застосунку.
import {
  buildErrorReviewEntry,
  isMistakePracticeSupported,
  type MistakeRowLike,
} from "@/lib/exercises/error-review";
import {
  resolveTaskSceneId,
  type AttributableTaskGroup,
  type AttributableContentBlock,
} from "@/lib/cabinet/scene-task-attribution";

export type MistakeRawRow = { taskId: string; createdAt: string; detail: unknown };

export type MistakeTaskRow = {
  id: string;
  type: string;
  title: string | null;
  config: Record<string, unknown> | null;
  // Сирі (не ефективні) колонки tasks — резолюція в groupSceneById нижче.
  sceneId: string | null;
  taskGroupId: string | null;
  productId: string;
  orderIndex: number;
};

// sceneContentBlockId — опційний (не всі викликачі/старі тести його
// передають): undefined/відсутній трактується як null (не прикріплена до
// content-блоку), той самий no-op, що й раніше для груп без цього поля.
export type MistakeTaskGroupRow = { id: string; sceneId: string | null; sceneContentBlockId?: string | null };
export type MistakeContentBlockRow = { id: string; sceneId: string };
export type MistakeSceneRow = { id: string; title: string; productId: string; orderIndex: number };
export type MistakeProductRow = { id: string; title: string };
export type MistakeProgressRow = { taskId: string; score: number | null };
export type MistakeCorrectionStateRow = {
  taskId: string;
  correctedItemIds: string[];
  failedAttempts: Record<string, number>;
};

export type MistakeTaskEntry = {
  taskId: string;
  taskType: string;
  title: string;
  config: Record<string, unknown> | null;
  productId: string;
  sceneId: string;
  unresolvedCount: number;
};

export type MistakeSceneGroup = {
  sceneId: string;
  sceneTitle: string;
  productId: string;
  courseTitle: string;
  sceneOrderIndex: number;
  totalUnresolved: number;
  tasks: MistakeTaskEntry[];
};

export type MistakesOverview = {
  scenes: MistakeSceneGroup[];
  totalMistakes: number;
  scenesCount: number;
};

export const EMPTY_MISTAKES_OVERVIEW: MistakesOverview = { scenes: [], totalMistakes: 0, scenesCount: 0 };

// "Прийшло через групу" — прапорець, потрібен лише для порядку карток
// усередині сцени нижче (пряме tasks.scene_id завжди перед груповими, той
// самий порядок, що й конкатенація directTasks+groupedTasks у
// scene-error-review.ts — НЕ єдиний відсортований за order_index список).
// Ефективний scene_id сам — resolveTaskSceneId (scene-task-attribution.ts).
function isViaGroup(task: MistakeTaskRow): boolean {
  return task.sceneId === null && task.taskGroupId !== null;
}

export function buildMistakesOverview(input: {
  mistakeRows: MistakeRawRow[];
  tasks: MistakeTaskRow[];
  taskGroups: MistakeTaskGroupRow[];
  scenes: MistakeSceneRow[];
  products: MistakeProductRow[];
  progress: MistakeProgressRow[];
  correctionStates: MistakeCorrectionStateRow[];
  // Опційні — відсутні/порожні для викликачів/тестів, що не передають
  // content-блоки взагалі (ефективна сцена тоді резолвиться так само, як
  // ДО цієї задачі: пряма scene_id чи сценова група, без content-block-
  // прикріплених груп). visibleContentBlockIds — ids scene_content_blocks,
  // що РЕАЛЬНО мають відповідний рядок scene_blocks (block_type='content'),
  // той самий критерій видимості, що film-page-data.ts/scene-task-
  // attribution.ts.
  contentBlocks?: MistakeContentBlockRow[];
  visibleContentBlockIds?: string[];
}): MistakesOverview {
  const taskById = new Map(input.tasks.map((t) => [t.id, t]));
  const taskGroupsById = new Map<string, AttributableTaskGroup>(
    input.taskGroups.map((g) => [g.id, { id: g.id, scene_id: g.sceneId, scene_content_block_id: g.sceneContentBlockId ?? null }])
  );
  const contentBlocksById = new Map<string, AttributableContentBlock>(
    (input.contentBlocks ?? []).map((b) => [b.id, { id: b.id, scene_id: b.sceneId }])
  );
  const visibleContentBlockIds = new Set(input.visibleContentBlockIds ?? []);
  const sceneById = new Map(input.scenes.map((s) => [s.id, s]));
  const productTitleById = new Map(input.products.map((p) => [p.id, p.title]));
  const latestScoreByTask = new Map(input.progress.map((p) => [p.taskId, p.score]));
  const correctionStateByTask = new Map(input.correctionStates.map((s) => [s.taskId, s]));

  const rowsByTask = new Map<string, MistakeRowLike[]>();
  for (const row of input.mistakeRows) {
    const arr = rowsByTask.get(row.taskId) ?? [];
    arr.push({ createdAt: row.createdAt, detail: row.detail });
    rowsByTask.set(row.taskId, arr);
  }

  const sceneGroups = new Map<string, MistakeSceneGroup>();

  for (const taskId of rowsByTask.keys()) {
    const task = taskById.get(taskId);
    if (!task) continue;
    const effectiveSceneId = resolveTaskSceneId(
      { id: task.id, scene_id: task.sceneId, task_group_id: task.taskGroupId },
      taskGroupsById,
      contentBlocksById,
      visibleContentBlockIds
    );
    if (!effectiveSceneId) continue;
    if (!isMistakePracticeSupported(task.type)) continue;
    if (latestScoreByTask.get(taskId) === 100) continue;

    const state = correctionStateByTask.get(taskId);
    const entry = buildErrorReviewEntry({
      taskId,
      taskType: task.type,
      mistakeRows: rowsByTask.get(taskId) ?? [],
      correctedItemIds: state?.correctedItemIds ?? [],
      failedAttempts: state?.failedAttempts ?? {},
      config: task.config,
    });

    const unresolvedCount = entry.remainingItemIds.length;
    if (unresolvedCount === 0) continue;

    const scene = sceneById.get(effectiveSceneId);
    if (!scene) continue;

    let group = sceneGroups.get(scene.id);
    if (!group) {
      group = {
        sceneId: scene.id,
        sceneTitle: scene.title,
        productId: scene.productId,
        courseTitle: productTitleById.get(scene.productId) ?? "",
        sceneOrderIndex: scene.orderIndex,
        totalUnresolved: 0,
        tasks: [],
      };
      sceneGroups.set(scene.id, group);
    }
    group.tasks.push({
      taskId,
      taskType: task.type,
      title: task.title ?? "",
      config: task.config,
      productId: task.productId,
      sceneId: scene.id,
      unresolvedCount,
    });
    group.totalUnresolved += unresolvedCount;
  }

  const scenes = [...sceneGroups.values()];
  for (const group of scenes) {
    // Той самий порядок, що scene-error-review.ts: усі ПРЯМІ завдання
    // сцени (за order_index), потім усі ГРУПОВІ (за order_index) — не
    // єдиний злитий сорт за order_index (значення order_index завдання і
    // групи не порівнювані одне з одним напряму).
    group.tasks.sort((a, b) => {
      const ta = taskById.get(a.taskId);
      const tb = taskById.get(b.taskId);
      const bucketA = ta && isViaGroup(ta) ? 1 : 0;
      const bucketB = tb && isViaGroup(tb) ? 1 : 0;
      if (bucketA !== bucketB) return bucketA - bucketB;
      return (ta?.orderIndex ?? 0) - (tb?.orderIndex ?? 0);
    });
  }
  scenes.sort((a, b) => b.totalUnresolved - a.totalUnresolved || a.sceneOrderIndex - b.sceneOrderIndex);

  const totalMistakes = scenes.reduce((sum, g) => sum + g.totalUnresolved, 0);

  return { scenes, totalMistakes, scenesCount: scenes.length };
}
