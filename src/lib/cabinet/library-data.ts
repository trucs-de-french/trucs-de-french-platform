// Дані для "Моя бібліотека" (/cabinet/library) — список куплених продуктів
// користувача з прогресом, зібраний кількома пакетними запитами (жодного
// запиту в циклі по продуктах/завданнях), тим самим підходом, що
// home-data.ts. isSceneCompleted/hasTaskAttempt — той самий предикат
// "здано", що й BILAN-лейбл "Scène terminée", навмисно імпортований
// звідти, а не продубльований.
import { createClient } from "@/lib/supabase/server";
import { GRADABLE_TASK_TYPES } from "@/lib/exercises/gradable-types";
import {
  hasTaskAttempt,
  isSceneCompleted,
  type ProgressRow,
  type SceneRow,
  type TaskRow,
} from "@/lib/cabinet/home-data";
import {
  buildGradableTasksByScene,
  buildVisibleContentBlockIds,
  type AttributableTaskGroup,
  type AttributableContentBlock,
} from "@/lib/cabinet/scene-task-attribution";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type LibraryItemStatus = "not_started" | "in_progress" | "completed";
export type LibraryUnitKind = "scenes" | "tasks";

export type LibraryItem = {
  productId: string;
  title: string;
  type: "film" | "delf";
  coverUrl: string | null;
  levels: string[];
  purchasedAt: string;
  unitsTotal: number;
  unitsDone: number;
  unitKind: LibraryUnitKind;
  status: LibraryItemStatus;
  lastAttemptAt: string | null;
  href: string;
  progressFraction: number;
  // Фільм-сторінка (/cabinet/library/[productId]) — клік по обкладинці/
  // назві картки (library-view.tsx), ЛИШЕ для фільмів (задача "films
  // only"); null для DELF — обкладинка/назва там лишаються нерухомі,
  // як і зараз, "Продовжити"/"Почати" — ОКРЕМЕ поле href вище.
  filmPageHref: string | null;
};

type EnrolledProduct = {
  id: string;
  title: string;
  type: "film" | "delf";
  coverUrl: string | null;
  levels: string[];
  purchasedAt: string;
};

export async function getLibraryData(
  supabase: SupabaseClient,
  userId: string
): Promise<LibraryItem[]> {
  let enrolledProducts: EnrolledProduct[] = [];
  try {
    const { data } = await supabase
      .from("enrollments")
      .select(
        "purchased_at, products!inner(id, title, type, cover_image_url, levels, level, archived_at, is_published)"
      )
      .eq("user_id", userId)
      .eq("status", "active");
    type EnrollmentRow = {
      purchased_at: string;
      products: {
        id: string;
        title: string;
        type: "film" | "delf";
        cover_image_url: string | null;
        levels: string[] | null;
        level: string | null;
        archived_at: string | null;
        is_published: boolean;
      } | null;
    };
    enrolledProducts = ((data ?? []) as unknown as EnrollmentRow[])
      .filter((row) => row.products && row.products.archived_at === null && row.products.is_published)
      .map((row) => {
        const product = row.products!;
        const levels = product.levels && product.levels.length > 0
          ? product.levels
          : product.level
            ? [product.level]
            : [];
        return {
          id: product.id,
          title: product.title,
          type: product.type,
          coverUrl: product.cover_image_url,
          levels,
          purchasedAt: row.purchased_at,
        };
      });
  } catch {
    return [];
  }

  if (enrolledProducts.length === 0) return [];

  const productIds = enrolledProducts.map((p) => p.id);

  let scenes: SceneRow[] = [];
  try {
    const { data } = await supabase
      .from("scenes")
      .select("id, product_id, title, order_index")
      .in("product_id", productIds)
      .order("order_index");
    scenes = (data ?? []) as SceneRow[];
  } catch {
    scenes = [];
  }

  let tasks: TaskRow[] = [];
  try {
    const { data } = await supabase
      .from("tasks")
      .select("id, type, config, scene_id, task_group_id, product_id")
      .in("product_id", productIds)
      .in("type", GRADABLE_TASK_TYPES as unknown as string[]);
    tasks = (data ?? []) as TaskRow[];
  } catch {
    tasks = [];
  }

  const sceneIds = scenes.map((s) => s.id);

  // Задача-виправлення "A: gradable tasks inside task groups are not
  // counted" — ефективна сцена завдання-члена групи (той самий
  // resolveTaskSceneId/buildGradableTasksByScene, що film-page-data.ts/
  // home-data.ts/achievements.ts/progress-data.ts) потребує ще двох
  // пакетних запитів поверх уже наявних tasks/scenes, без запиту в
  // циклі по продуктах/сценах.
  let taskGroups: AttributableTaskGroup[] = [];
  try {
    const { data } = await supabase
      .from("task_groups")
      .select("id, scene_id, scene_content_block_id")
      .in("product_id", productIds);
    taskGroups = (data ?? []) as AttributableTaskGroup[];
  } catch {
    taskGroups = [];
  }

  let contentBlocks: AttributableContentBlock[] = [];
  let sceneBlocksRaw: { block_type: string; ref_id: string | null }[] = [];
  if (sceneIds.length > 0) {
    try {
      const { data } = await supabase.from("scene_content_blocks").select("id, scene_id").in("scene_id", sceneIds);
      contentBlocks = (data ?? []) as AttributableContentBlock[];
    } catch {
      contentBlocks = [];
    }
    try {
      const { data } = await supabase.from("scene_blocks").select("block_type, ref_id").in("scene_id", sceneIds);
      sceneBlocksRaw = data ?? [];
    } catch {
      sceneBlocksRaw = [];
    }
  }

  const taskGroupsById = new Map(taskGroups.map((g) => [g.id, g]));
  const contentBlocksById = new Map(contentBlocks.map((b) => [b.id, b]));
  const visibleContentBlockIds = buildVisibleContentBlockIds(sceneBlocksRaw);

  let progressRows: ProgressRow[] = [];
  const taskIds = tasks.map((t) => t.id);
  if (taskIds.length > 0) {
    try {
      const { data } = await supabase
        .from("progress")
        .select("task_id, score, best_score, attempts, last_attempt_at, block_progress")
        .eq("user_id", userId)
        .in("task_id", taskIds);
      progressRows = (data ?? []) as ProgressRow[];
    } catch {
      progressRows = [];
    }
  }

  const progressByTaskId = new Map(progressRows.map((p) => [p.task_id, p]));
  const scenesByProduct = new Map<string, SceneRow[]>();
  for (const scene of scenes) {
    const list = scenesByProduct.get(scene.product_id) ?? [];
    list.push(scene);
    scenesByProduct.set(scene.product_id, list);
  }
  const tasksByProduct = new Map<string, TaskRow[]>();
  for (const task of tasks) {
    const byProduct = tasksByProduct.get(task.product_id) ?? [];
    byProduct.push(task);
    tasksByProduct.set(task.product_id, byProduct);
  }
  // Задача-виправлення "A" — ефективна сцена (пряма/group/прикріплена до
  // content-блоку, лише видимі), не лише task.scene_id напряму.
  const tasksByScene = buildGradableTasksByScene(tasks, taskGroupsById, contentBlocksById, visibleContentBlockIds);

  const items: LibraryItem[] = enrolledProducts.map((product) => {
    const productScenes = (scenesByProduct.get(product.id) ?? []).sort(
      (a, b) => a.order_index - b.order_index
    );
    const productTasks = tasksByProduct.get(product.id) ?? [];
    const unitKind: LibraryUnitKind = productScenes.length > 0 ? "scenes" : "tasks";

    let unitsTotal: number;
    let unitsDone: number;
    if (unitKind === "scenes") {
      unitsTotal = productScenes.length;
      unitsDone = productScenes.filter((scene) =>
        isSceneCompleted(tasksByScene.get(scene.id) ?? [], progressByTaskId)
      ).length;
    } else {
      unitsTotal = productTasks.length;
      unitsDone = productTasks.filter((task) => hasTaskAttempt(progressByTaskId.get(task.id))).length;
    }

    const attempted = productTasks.some((task) => hasTaskAttempt(progressByTaskId.get(task.id)));
    const status: LibraryItemStatus =
      unitsTotal > 0 && unitsDone === unitsTotal ? "completed" : attempted ? "in_progress" : "not_started";

    let lastAttemptAt: string | null = null;
    for (const task of productTasks) {
      const p = progressByTaskId.get(task.id);
      if (p?.last_attempt_at && (!lastAttemptAt || p.last_attempt_at > lastAttemptAt)) {
        lastAttemptAt = p.last_attempt_at;
      }
    }

    // Фолбек "немає конкретної сцени" (жодної спроби ще не знайдено /
    // курс узагалі без сцен / усе пройдено) — для фільму веде на нову
    // сторінку фільму (/cabinet/library/[productId]), не на стару
    // /courses/[productId]: задача прямо каже "targets that currently
    // fall back to /courses/[productId] for films go to the film page".
    // Коли конкретну сцену знайдено (continue/not_started) — як і раніше,
    // напряму на сцену, фільмову сторінку не чіпаємо.
    const filmFallbackHref = product.type === "film" ? `/cabinet/library/${product.id}` : `/courses/${product.id}`;

    let href: string;
    if (status === "in_progress") {
      let latestTask: TaskRow | null = null;
      let latestAt: string | null = null;
      for (const task of productTasks) {
        const p = progressByTaskId.get(task.id);
        if (p?.last_attempt_at && (!latestAt || p.last_attempt_at > latestAt)) {
          latestAt = p.last_attempt_at;
          latestTask = task;
        }
      }
      const scene = latestTask?.scene_id
        ? productScenes.find((s) => s.id === latestTask!.scene_id) ?? null
        : null;
      href = scene ? `/courses/${product.id}/scenes/${scene.id}#task-${latestTask!.id}` : filmFallbackHref;
    } else if (status === "not_started") {
      const firstScene = productScenes[0] ?? null;
      href = firstScene ? `/courses/${product.id}/scenes/${firstScene.id}` : filmFallbackHref;
    } else {
      href = filmFallbackHref;
    }

    return {
      productId: product.id,
      title: product.title,
      type: product.type,
      coverUrl: product.coverUrl,
      levels: product.levels,
      purchasedAt: product.purchasedAt,
      unitsTotal,
      unitsDone,
      unitKind,
      status,
      lastAttemptAt,
      href,
      progressFraction: unitsTotal > 0 ? unitsDone / unitsTotal : 0,
      filmPageHref: product.type === "film" ? `/cabinet/library/${product.id}` : null,
    };
  });

  const statusRank: Record<LibraryItemStatus, number> = { in_progress: 0, not_started: 1, completed: 2 };
  items.sort((a, b) => {
    const rankDiff = statusRank[a.status] - statusRank[b.status];
    if (rankDiff !== 0) return rankDiff;
    if (a.status === "in_progress" || a.status === "completed") {
      return (b.lastAttemptAt ?? "").localeCompare(a.lastAttemptAt ?? "");
    }
    return b.purchasedAt.localeCompare(a.purchasedAt);
  });

  return items;
}
