// Дані для сторінки фільму (/cabinet/library/[productId]) — пакетні
// запити (жодного запиту в циклі по сценах), той самий принцип, що
// library-data.ts/home-data.ts. isSceneCompleted/hasTaskAttempt —
// навмисно імпортовані звідти (home-data.ts), не продубльовані: і
// підрахунок пройдених сцен (unitsDone/unitsTotal) тут, і той, що вже
// бачить студент у /cabinet/library, мають лишатись ТОЧНО тим самим
// предикатом — задача прямо каже "must not change how isSceneCompleted
// or the library counts work".
import { createClient } from "@/lib/supabase/server";
import { isGradableTaskType } from "@/lib/exercises/gradable-types";
import { hasTaskAttempt, isSceneCompleted, type ProgressRow } from "@/lib/cabinet/home-data";
import { validateR2ImageUrl } from "@/lib/validate-r2-url";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type FilmSceneStatus = "completed" | "in_progress" | "not_started" | "coming_soon";

export type FilmSceneRow = {
  id: string;
  number: number; // 1-based позиція за order_index — той самий номер, що бейдж на мініатюрі й "Продовжити сцену N".
  title: string;
  thumbnailUrl: string | null;
  status: FilmSceneStatus;
  tasksDone: number;
  tasksTotal: number;
  href: string | null; // null лише для coming_soon (рядок неклікабельний).
};

export type FilmHeaderAction = {
  kind: "continue" | "start" | "repeat";
  href: string;
  sceneNumber: number;
};

export type FilmPageData = {
  scenes: FilmSceneRow[];
  unitsDone: number;
  unitsTotal: number;
  progressFraction: number;
  headerAction: FilmHeaderAction | null;
};

type SceneRecord = {
  id: string;
  title: string;
  thumbnail_url: string | null;
  video_url: string | null;
  dialogue: unknown[] | null;
  order_index: number;
};

type TaskRecord = {
  id: string;
  type: string;
  scene_id: string | null;
  task_group_id: string | null;
};

type TaskGroupRecord = {
  id: string;
  scene_id: string | null;
  scene_content_block_id: string | null;
};

export async function getFilmPageData(
  supabase: SupabaseClient,
  userId: string,
  productId: string
): Promise<FilmPageData> {
  const { data: scenesData } = await supabase
    .from("scenes")
    .select("id, title, thumbnail_url, video_url, dialogue, order_index")
    .eq("product_id", productId)
    .order("order_index");
  const scenes = (scenesData ?? []) as SceneRecord[];
  const sceneIds = scenes.map((s) => s.id);

  if (scenes.length === 0) {
    return { scenes: [], unitsDone: 0, unitsTotal: 0, progressFraction: 0, headerAction: null };
  }

  const [{ data: tasksData }, { data: contentBlocksData }, { data: sceneBlocksData }, { data: taskGroupsData }] =
    await Promise.all([
      // Усі типи (не лише гарадовані) — потрібно для "coming soon"
      // (існування БУДЬ-ЯКОГО завдання), гарадовані рахунки на бейджах
      // рядків фільтруються з цього самого масиву нижче, окремого запиту
      // не потрібно.
      supabase.from("tasks").select("id, type, scene_id, task_group_id").eq("product_id", productId),
      supabase.from("scene_content_blocks").select("id, scene_id").in("scene_id", sceneIds),
      supabase.from("scene_blocks").select("id, scene_id").in("scene_id", sceneIds),
      supabase.from("task_groups").select("id, scene_id, scene_content_block_id").eq("product_id", productId),
    ]);

  const allTasks = (tasksData ?? []) as TaskRecord[];
  const contentBlocks = (contentBlocksData ?? []) as { id: string; scene_id: string }[];
  const sceneBlocks = (sceneBlocksData ?? []) as { id: string; scene_id: string }[];
  const taskGroups = (taskGroupsData ?? []) as TaskGroupRecord[];

  // contentBlockId -> sceneId (для task_groups, прив'язаних до content-
  // блоку, а не напряму до сцени — той самий непрямий зв'язок, що
  // duplicate_scene проходить через tmp_content_block_id_map).
  const sceneByContentBlockId = new Map(contentBlocks.map((b) => [b.id, b.scene_id]));

  // groupId -> sceneId (пряма scene_id АБО через content-блок вище) —
  // для "будь-яке завдання цієї сцени" нижче, що само теж іде через
  // task_group_id, не лише напряму scene_id.
  const sceneByGroupId = new Map<string, string>();
  for (const group of taskGroups) {
    const sceneId =
      group.scene_id ?? (group.scene_content_block_id ? sceneByContentBlockId.get(group.scene_content_block_id) : null);
    if (sceneId) sceneByGroupId.set(group.id, sceneId);
  }

  const contentBlockScenes = new Set(contentBlocks.map((b) => b.scene_id));
  const sceneBlockScenes = new Set(sceneBlocks.map((b) => b.scene_id));
  const taskGroupScenes = new Set(sceneByGroupId.values());

  // "Будь-яке завдання присутнє" (coming_soon, усі типи) — пряма scene_id
  // ЧИ непряма через task_group_id (sceneByGroupId вище).
  const anyTaskSceneIds = new Set<string>();
  for (const task of allTasks) {
    const sceneId = task.scene_id ?? (task.task_group_id ? sceneByGroupId.get(task.task_group_id) : null);
    if (sceneId) anyTaskSceneIds.add(sceneId);
  }

  // Гарадовані ЛИШЕ з ПРЯМОЮ scene_id — той самий підмножина, що
  // tasksByScene у library-data.ts/home-data.ts (завдання-члени
  // task_group НЕ входять у рахунок сцени там; лишається тим самим тут,
  // щоб підрахунок "N з M вправ" і isSceneCompleted не розійшлись із
  // тим, що вже показує /cabinet/library).
  const gradableByScene = new Map<string, TaskRecord[]>();
  for (const task of allTasks) {
    if (!task.scene_id || !isGradableTaskType(task.type)) continue;
    const list = gradableByScene.get(task.scene_id) ?? [];
    list.push(task);
    gradableByScene.set(task.scene_id, list);
  }

  const gradableTaskIds = allTasks.filter((t) => t.scene_id && isGradableTaskType(t.type)).map((t) => t.id);
  let progressRows: ProgressRow[] = [];
  if (gradableTaskIds.length > 0) {
    const { data } = await supabase
      .from("progress")
      .select("task_id, score, best_score, attempts, last_attempt_at, block_progress")
      .eq("user_id", userId)
      .in("task_id", gradableTaskIds);
    progressRows = (data ?? []) as ProgressRow[];
  }
  const progressByTaskId = new Map(progressRows.map((p) => [p.task_id, p]));

  const rows: FilmSceneRow[] = scenes.map((scene, i) => {
    const sceneTasks = gradableByScene.get(scene.id) ?? [];
    const tasksTotal = sceneTasks.length;
    const tasksDone = sceneTasks.filter((t) => hasTaskAttempt(progressByTaskId.get(t.id))).length;
    const completed = isSceneCompleted(sceneTasks, progressByTaskId);
    const attempted = sceneTasks.some((t) => hasTaskAttempt(progressByTaskId.get(t.id)));

    const hasDialogue = Array.isArray(scene.dialogue) && scene.dialogue.length > 0;
    const hasAnyMaterial =
      !!scene.video_url ||
      hasDialogue ||
      contentBlockScenes.has(scene.id) ||
      sceneBlockScenes.has(scene.id) ||
      taskGroupScenes.has(scene.id) ||
      anyTaskSceneIds.has(scene.id);

    const status: FilmSceneStatus = !hasAnyMaterial
      ? "coming_soon"
      : completed
        ? "completed"
        : attempted
          ? "in_progress"
          : "not_started";

    return {
      id: scene.id,
      number: i + 1,
      title: scene.title,
      thumbnailUrl: validateR2ImageUrl(scene.thumbnail_url),
      status,
      tasksDone,
      tasksTotal,
      href: status === "coming_soon" ? null : `/courses/${productId}/scenes/${scene.id}`,
    };
  });

  const unitsTotal = scenes.length;
  const unitsDone = scenes.filter((scene) => isSceneCompleted(gradableByScene.get(scene.id) ?? [], progressByTaskId))
    .length;
  const attemptedAny = scenes.some((scene) =>
    (gradableByScene.get(scene.id) ?? []).some((t) => hasTaskAttempt(progressByTaskId.get(t.id)))
  );

  let headerAction: FilmHeaderAction | null = null;
  if (rows.length > 0) {
    if (unitsTotal > 0 && unitsDone === unitsTotal) {
      const first = rows[0];
      if (first.href) headerAction = { kind: "repeat", href: first.href, sceneNumber: first.number };
    } else if (attemptedAny) {
      let latestAt: string | null = null;
      let latestSceneId: string | null = null;
      for (const scene of scenes) {
        for (const task of gradableByScene.get(scene.id) ?? []) {
          const p = progressByTaskId.get(task.id);
          if (p?.last_attempt_at && (!latestAt || p.last_attempt_at > latestAt)) {
            latestAt = p.last_attempt_at;
            latestSceneId = scene.id;
          }
        }
      }
      const row = latestSceneId ? rows.find((r) => r.id === latestSceneId) : undefined;
      if (row?.href) headerAction = { kind: "continue", href: row.href, sceneNumber: row.number };
    } else {
      const firstAvailable = rows.find((r) => r.href);
      if (firstAvailable) headerAction = { kind: "start", href: firstAvailable.href!, sceneNumber: firstAvailable.number };
    }
  }

  return {
    scenes: rows,
    unitsDone,
    unitsTotal,
    progressFraction: unitsTotal > 0 ? unitsDone / unitsTotal : 0,
    headerAction,
  };
}
