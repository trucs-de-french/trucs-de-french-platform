// Дані для сторінки фільму (/cabinet/library/[productId]) — пакетні
// запити (жодного запиту в циклі по сценах), той самий принцип, що
// library-data.ts/home-data.ts. isSceneCompleted/hasTaskAttempt —
// навмисно імпортовані звідти (home-data.ts), не продубльовані: і
// підрахунок пройдених сцен (unitsDone/unitsTotal) тут, і той, що вже
// бачить студент у /cabinet/library, мають лишатись ТОЧНО тим самим
// предикатом — задача прямо каже "must not change how isSceneCompleted
// or the library counts work".
import { createClient } from "@/lib/supabase/server";
import { hasTaskAttempt, isSceneCompleted, type ProgressRow } from "@/lib/cabinet/home-data";
import { validateR2ImageUrl } from "@/lib/validate-r2-url";
import { contentBlockHasRenderableContent } from "@/lib/exercises/task-visibility";
import {
  resolveTaskSceneId,
  buildGradableTasksByScene,
  buildVisibleContentBlockIds,
  type AttributableTaskGroup,
  type AttributableContentBlock,
} from "@/lib/cabinet/scene-task-attribution";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type FilmSceneStatus = "completed" | "in_progress" | "not_started" | "coming_soon";

export type FilmSceneRow = {
  id: string;
  number: number; // 1-based позиція за order_index — той самий номер, що бейдж на мініатюрі й "Продовжити сцену N".
  title: string;
  thumbnailUrl: string | null;
  // Точка кадрування (0-100%, thumbnail_focus_x/y, 0075_scene_thumbnail_
  // position.sql) — null, коли вчителька жодного разу не клікнула (чи
  // немає картинки взагалі): FilmSceneRow (film-scene-row.tsx) застосовує
  // object-position: center у цьому випадку (задача "with no position,
  // keep it centered").
  thumbnailFocusX: number | null;
  thumbnailFocusY: number | null;
  status: FilmSceneStatus;
  tasksDone: number;
  tasksTotal: number;
  href: string | null; // null лише для coming_soon (рядок неклікабельний).
};

export type FilmHeaderAction = {
  // "start" — ще жодної спроби в усьому фільмі взагалі, ціль — перша
  // доступна сцена (без номера в лейблі, "Почати"). "startNext" — остання
  // спробувана сцена вже завершена, ціль — наступна доступна незавершена
  // сцена, яку САМУ ще НЕ пробували (0 спроб) — "Почати сцену N" (з
  // номером, на відміну від "start" — інакший лейбл-ключ нижче).
  kind: "continue" | "start" | "startNext" | "repeat";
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
  thumbnail_focus_x: number | null;
  thumbnail_focus_y: number | null;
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

type ContentBlockRecord = {
  id: string;
  scene_id: string;
  content_type: string;
  content_text: string | null;
  media_url: string | null;
  dialogue: unknown[] | null;
};

type SceneLinkRecord = {
  id: string;
  scene_id: string;
  content_block_id: string | null;
};

export async function getFilmPageData(
  supabase: SupabaseClient,
  userId: string,
  productId: string
): Promise<FilmPageData> {
  const { data: scenesData } = await supabase
    .from("scenes")
    .select("id, title, thumbnail_url, thumbnail_focus_x, thumbnail_focus_y, video_url, dialogue, order_index")
    .eq("product_id", productId)
    .order("order_index");
  const scenes = (scenesData ?? []) as SceneRecord[];
  const sceneIds = scenes.map((s) => s.id);

  if (scenes.length === 0) {
    return { scenes: [], unitsDone: 0, unitsTotal: 0, progressFraction: 0, headerAction: null };
  }

  const [
    { data: tasksData },
    { data: contentBlocksData },
    { data: sceneLinksData },
    { data: taskGroupsData },
    { data: sceneBlocksData },
  ] = await Promise.all([
    // Усі типи (не лише гарадовані) — потрібно для "coming soon"
    // (існування БУДЬ-ЯКОГО завдання), гарадовані рахунки на бейджах
    // рядків фільтруються з цього самого масиву нижче, окремого запиту
    // не потрібно.
    supabase.from("tasks").select("id, type, scene_id, task_group_id").eq("product_id", productId),
    // content_text/media_url/dialogue — потрібні, щоб відрізнити
    // РЕАЛЬНИЙ вміст від порожнього плейсхолдера (той самий предикат,
    // що й сама сторінка сцени, contentBlockHasRenderableContent нижче)
    // — задача-виправлення "'coming soon' is not detected for empty
    // scenes": сам РЯДОК scene_content_blocks/scene_blocks може існувати
    // без жодного реального вмісту (адмінка завжди створює порожню
    // "оболонку" блоку одразу при додаванні).
    supabase
      .from("scene_content_blocks")
      .select("id, scene_id, content_type, content_text, media_url, dialogue")
      .in("scene_id", sceneIds),
    // scene_links — ОБИДВА джерела разом: фіксована Практика сцени
    // (content_block_id null, scene_id напряму) і посилання всередині
    // додаткового content-блоку типу 'links' (content_block_id set) —
    // обидва мають scene_id напряму (0001_init.sql: not null), тож один
    // запит по scene_id дає й те, й те, розрізнене нижче по
    // content_block_id.
    supabase.from("scene_links").select("id, scene_id, content_block_id").in("scene_id", sceneIds),
    supabase.from("task_groups").select("id, scene_id, scene_content_block_id").eq("product_id", productId),
    // Лише для buildVisibleContentBlockIds (scene-task-attribution.ts) —
    // "видимість" групи, прикріпленої до content-блоку: задача "tasks in
    // groups or blocks that students cannot see must not be counted",
    // той самий ref_id-реєстр, що сторінка сцени сама перевіряє (`if
    // (!content) return null`) перед доступом до її прикріпленої групи.
    supabase.from("scene_blocks").select("block_type, ref_id").in("scene_id", sceneIds),
  ]);

  const allTasks = (tasksData ?? []) as TaskRecord[];
  const contentBlocks = (contentBlocksData ?? []) as ContentBlockRecord[];
  const sceneLinks = (sceneLinksData ?? []) as SceneLinkRecord[];
  const taskGroups = (taskGroupsData ?? []) as TaskGroupRecord[];

  const taskGroupsById = new Map<string, AttributableTaskGroup>(taskGroups.map((g) => [g.id, g]));
  const contentBlocksById = new Map<string, AttributableContentBlock>(
    contentBlocks.map((b) => [b.id, { id: b.id, scene_id: b.scene_id }])
  );
  const visibleContentBlockIds = buildVisibleContentBlockIds(sceneBlocksData ?? []);

  // Посилання всередині content-блоку типу 'links' — content_block_id
  // set, groupId -> links[] для contentBlockHasRenderableContent нижче.
  const linksByContentBlockId = new Map<string, SceneLinkRecord[]>();
  // Фіксована Практика сцени (той самий scene_blocks "link"-плейсхолдер,
  // ref_id null) — content_block_id null, scene_id напряму: реальний
  // вміст лише якщо ХОЧ ОДНЕ таке посилання існує.
  const fixedLinkScenes = new Set<string>();
  for (const link of sceneLinks) {
    if (link.content_block_id) {
      const list = linksByContentBlockId.get(link.content_block_id) ?? [];
      list.push(link);
      linksByContentBlockId.set(link.content_block_id, list);
    } else {
      fixedLinkScenes.add(link.scene_id);
    }
  }

  // Задача-виправлення "'coming soon' is not detected for empty scenes" —
  // сам РЯДОК scene_content_blocks НЕ є вмістом (адмінка створює порожню
  // оболонку одразу при додаванні блоку, scene-content-blocks/new/page.tsx)
  // — contentBlockHasRenderableContent (task-visibility.ts, та сама
  // функція, що сторінка сцени сама вживає, щоб не рендерити порожню
  // EXERCISE_BLOCK_CLASS-рамку) вирішує, чи в блоку є РЕАЛЬНИЙ вміст
  // (content_text/media_url/dialogue/links — залежно від content_type).
  const contentBlockScenesWithContent = new Set(
    contentBlocks
      .filter((b) =>
        contentBlockHasRenderableContent({
          content_type: b.content_type,
          content_text: b.content_text,
          media_url: b.media_url,
          dialogue: b.dialogue,
          links: linksByContentBlockId.get(b.id) ?? [],
        })
      )
      .map((b) => b.scene_id)
  );
  // Групи "присутні" (coming_soon) — сценові завжди, прикріплені до
  // content-блоку лише коли блок видимий (visibleContentBlockIds) — той
  // самий критерій, що resolveTaskSceneId/buildGradableTasksByScene
  // нижче, не окреме правило.
  const taskGroupScenes = new Set<string>();
  for (const group of taskGroups) {
    if (group.scene_id) {
      taskGroupScenes.add(group.scene_id);
    } else if (group.scene_content_block_id && visibleContentBlockIds.has(group.scene_content_block_id)) {
      const sceneId = contentBlocksById.get(group.scene_content_block_id)?.scene_id;
      if (sceneId) taskGroupScenes.add(sceneId);
    }
  }

  // "Будь-яке завдання присутнє" (coming_soon, усі типи) — задача-
  // виправлення "A": пряма/групова/прикріплена-до-блоку атрибуція тепер
  // через ОДИН спільний resolveTaskSceneId (scene-task-attribution.ts),
  // не окремий ad-hoc sceneByGroupId — рахує лише ВИДИМІ групи, той самий
  // критерій, що гарадовані рахунки нижче.
  const anyTaskSceneIds = new Set<string>();
  for (const task of allTasks) {
    const sceneId = resolveTaskSceneId(task, taskGroupsById, contentBlocksById, visibleContentBlockIds);
    if (sceneId) anyTaskSceneIds.add(sceneId);
  }

  // Гарадовані по ЕФЕКТИВНІЙ сцені (scene-task-attribution.ts) — пряма
  // task.scene_id, сценовий task_group, чи ВИДИМИЙ task_group, прикріплений
  // до content-блоку. Раніше тут рахувались лише задачі з ПРЯМОЮ scene_id
  // (та сама обмеженість, що й tasksByScene у library-data.ts/home-data.ts/
  // achievements.ts/progress-data.ts) — задача-виправлення "A: gradable
  // tasks inside task groups are not counted".
  const gradableByScene = buildGradableTasksByScene(allTasks, taskGroupsById, contentBlocksById, visibleContentBlockIds);

  const gradableTaskIds = [...gradableByScene.values()].flat().map((t) => t.id);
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
    // scene_blocks (сама ордер-метадані "яка секція і де") свідомо НЕ
    // перевіряється взагалі — задача прямо каже "a scene_blocks row must
    // not count as material by itself": адмінка створює фіксовані рядки
    // video/script/link/task/vocab (ref_id null) одразу при створенні
    // сцени, незалежно від того, чи щось туди реально додали.
    const hasAnyMaterial =
      !!scene.video_url ||
      hasDialogue ||
      contentBlockScenesWithContent.has(scene.id) ||
      fixedLinkScenes.has(scene.id) ||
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
      thumbnailFocusX: scene.thumbnail_focus_x,
      thumbnailFocusY: scene.thumbnail_focus_y,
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

  // Задача-виправлення "header button target" — "Продовжити сцену N"
  // вело на вже ЗАВЕРШЕНУ сцену, коли саме вона була останньою спробуваною
  // (lastRow нижче): якщо остання спробувана сцена ще НЕ завершена —
  // лишаємось на ній ("keep it"); інакше шукаємо НАСТУПНУ доступну
  // (не coming_soon) незавершену сцену за order_index ПІСЛЯ останньої
  // спробуваної, а якщо такої нема — з початку списку (загортання); якщо
  // й так нічого не знайшлось (усі доступні сцени завершені) — "Повторити"
  // на першій доступній. "available" — status !== "coming_soon" (ЛИШЕ
  // такі сцени мають href і взагалі можуть бути ціллю кнопки).
  const availableRows = rows.filter((r) => r.href);

  let headerAction: FilmHeaderAction | null = null;
  if (availableRows.length > 0) {
    if (!attemptedAny) {
      const first = availableRows[0];
      headerAction = { kind: "start", href: first.href!, sceneNumber: first.number };
    } else {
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
      const lastRow = latestSceneId ? rows.find((r) => r.id === latestSceneId) : undefined;

      if (lastRow && lastRow.status !== "completed" && lastRow.href) {
        headerAction = { kind: "continue", href: lastRow.href, sceneNumber: lastRow.number };
      } else {
        const lastNumber = lastRow?.number ?? 0;
        const notCompletedAvailable = availableRows.filter((r) => r.status !== "completed");
        const next = notCompletedAvailable.find((r) => r.number > lastNumber) ?? notCompletedAvailable[0] ?? null;
        if (next) {
          headerAction = {
            kind: next.tasksDone > 0 ? "continue" : "startNext",
            href: next.href!,
            sceneNumber: next.number,
          };
        } else {
          const first = availableRows[0];
          headerAction = { kind: "repeat", href: first.href!, sceneNumber: first.number };
        }
      }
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
