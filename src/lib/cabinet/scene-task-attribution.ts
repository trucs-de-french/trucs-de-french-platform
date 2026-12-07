// Єдине джерело правди "яке завдання належить якій сцені" — чисті функції
// (жодного Supabase/React тут), той самий факт, що сторінка сцени сама
// вже реалізує (courses/[productId]/scenes/[sceneId]/page.tsx,
// allSceneTaskEntries, ~390-432), повторений тут ОДИН раз замість п'яти
// (home-data.ts/achievements.ts/library-data.ts/progress-data.ts/
// film-page-data.ts), де досі кожен файл окремо будував tasksByScene
// лише з ПРЯМОЮ task.scene_id, повністю ігноруючи завдання-члени
// task_groups (0031_task_groups.sql обнуляє власний tasks.scene_id
// завдання, щойно воно стає членом групи — ефективна сцена тоді лише в
// task_groups.scene_id чи, для груп, прикріплених до content-блоку,
// task_groups.scene_content_block_id -> scene_content_blocks.scene_id).
//
// "Видимість" — ТОЧНО та сама умова, що тримає сторінку сцени й кабінет
// у згоді (задача: "tasks in groups or blocks that students cannot see
// must not be counted"):
// - пряме завдання (task.scene_id) чи завдання сценового task_group
//   (task_groups.scene_id) — завжди видиме: сторінка сцени рендерить блок
//   "Завдання" БЕЗУМОВНО (DEFAULT_SCENE_BLOCK_ORDER-фолбек, якщо
//   scene_blocks порожній) — немає сценарію, де такий блок існує, але
//   невидимий студенту.
// - завдання групи, прикріпленої до content-блоку (task_groups.
//   scene_content_block_id) — видиме ЛИШЕ коли сам content-блок реально
//   увімкнений у порядок сцени: є рядок scene_blocks із block_type='content'
//   і ref_id, що вказує саме на цей content-блок (сторінка сцени: `if
//   (!content) return null;` перед доступом до attachedGroupByContentBlockId,
//   page.tsx:426 і :1090-1091) — content-блок, створений, але ніколи не
//   доданий у порядок сцени (чи вилучений з нього), і його прикріплена
//   група лишаються НЕВИДИМИМИ, тож завдання такої групи НЕ рахуються.
import { isGradableTaskType } from "@/lib/exercises/gradable-types";

export type AttributableTask = {
  id: string;
  scene_id: string | null;
  task_group_id: string | null;
};

export type AttributableTaskGroup = {
  id: string;
  scene_id: string | null;
  scene_content_block_id: string | null;
};

export type AttributableContentBlock = {
  id: string;
  scene_id: string;
};

// visibleContentBlockIds — ids scene_content_blocks, що РЕАЛЬНО мають
// відповідний рядок scene_blocks (block_type='content', ref_id=цей id);
// викликач будує цей набір одним батч-запитом (scene_blocks, filtered
// block_type='content') — той самий принцип, що решта агрегатів тут,
// жодного запиту в циклі по сценах.
export function resolveTaskSceneId(
  task: AttributableTask,
  taskGroupsById: Map<string, AttributableTaskGroup>,
  contentBlocksById: Map<string, AttributableContentBlock>,
  visibleContentBlockIds: Set<string>
): string | null {
  if (task.scene_id) return task.scene_id;
  if (!task.task_group_id) return null;
  const group = taskGroupsById.get(task.task_group_id);
  if (!group) return null;
  if (group.scene_id) return group.scene_id;
  if (!group.scene_content_block_id) return null;
  if (!visibleContentBlockIds.has(group.scene_content_block_id)) return null;
  const block = contentBlocksById.get(group.scene_content_block_id);
  return block?.scene_id ?? null;
}

// Побудова tasksByScene (ЛИШЕ гарадовані типи — GRADABLE_TASK_TYPES,
// isGradableTaskType, той самий єдиний визначник "гарадований" у проєкті)
// — спільний замінник п'яти незалежних копій такого самого циклу.
// Generic T — викликач зберігає свою ж повну форму рядка (config/
// product_id/... понад обов'язкові поля AttributableTask), функція лише
// фільтрує й групує, не звужує тип.
export function buildGradableTasksByScene<T extends AttributableTask & { type: string }>(
  tasks: T[],
  taskGroupsById: Map<string, AttributableTaskGroup>,
  contentBlocksById: Map<string, AttributableContentBlock>,
  visibleContentBlockIds: Set<string>
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const task of tasks) {
    if (!isGradableTaskType(task.type)) continue;
    const sceneId = resolveTaskSceneId(task, taskGroupsById, contentBlocksById, visibleContentBlockIds);
    if (!sceneId) continue;
    const list = map.get(sceneId) ?? [];
    list.push(task);
    map.set(sceneId, list);
  }
  return map;
}

// Допоміжний будівельник visibleContentBlockIds із сирих рядків
// scene_blocks (той самий batch-запит, фільтрований block_type='content'
// на боці викликача або тут — приймає вже відфільтрований чи повний
// масив, перевіряє block_type сама, щоб викликачу не треба було
// пам'ятати фільтрувати ДО передачі).
export function buildVisibleContentBlockIds(
  sceneBlocks: { block_type: string; ref_id: string | null }[]
): Set<string> {
  const ids = new Set<string>();
  for (const block of sceneBlocks) {
    if (block.block_type === "content" && block.ref_id) ids.add(block.ref_id);
  }
  return ids;
}
