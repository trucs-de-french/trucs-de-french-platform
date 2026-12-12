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
import {
  buildGradableTasksByScene,
  buildVisibleContentBlockIds,
  type AttributableTaskGroup,
  type AttributableContentBlock,
} from "@/lib/cabinet/scene-task-attribution";
import { computeScenesWithMaterial } from "@/lib/cabinet/scene-material";
import { resolveContinueTarget, type ContinueTargetScene } from "@/lib/cabinet/scene-continue-target";
import { collectSceneVocab, type VocabItem } from "@/lib/vocab";
import { buildSceneSummary, type SceneSummaryTaskInput } from "@/lib/exercises/scene-summary";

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
  // Задача-редизайн "about the film" — унікальні слова/вирази і
  // гарадовані вправи по ВИДИМИХ (не coming_soon) сценах фільму.
  vocabCount: number;
  exerciseCount: number;
  // Бали — третя статкартка "about the film": сума pointsEarned/
  // pointsPossible ПО ВСІХ гарадованих завданнях усіх видимих сцен,
  // округлена до 0.5 ОДИН РАЗ (buildSceneSummary, scene-summary.ts —
  // та сама функція, що й сценовий BILAN, викликана ОДИН раз на весь
  // фільм замість по сцені — "весь фільм" тут буквально один великий
  // "сценовий" вхід для тієї самої арифметики, жодної нової формули).
  // 0/0, коли buildSceneSummary повертає null (немає можливих балів
  // ВЗАГАЛІ, або студент іще нічого не здавав) — те саме, що "earned is
  // 0 and nothing attempted" із задачі; картка-виклик (FilmAboutBlock)
  // ховає третю плитку саме за pointsPossible<=0.
  pointsEarned: number;
  pointsPossible: number;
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
  config: Record<string, unknown> | null;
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
    return {
      scenes: [],
      unitsDone: 0,
      unitsTotal: 0,
      progressFraction: 0,
      headerAction: null,
      vocabCount: 0,
      exerciseCount: 0,
      pointsEarned: 0,
      pointsPossible: 0,
    };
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
    supabase.from("tasks").select("id, type, config, scene_id, task_group_id").eq("product_id", productId),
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

  // "Coming soon" (scene-material.ts, витягнуто з цього самого файлу) —
  // спільний з library-data.ts/home-data.ts критерій "реальний матеріал"
  // (задача-виправлення "B: coming-soon scenes are never targets, in all
  // three places" потребує того самого рішення в усіх трьох місцях).
  const scenesWithMaterial = computeScenesWithMaterial({
    scenes,
    allTasks,
    taskGroups,
    contentBlocks,
    sceneLinks,
    taskGroupsById,
    contentBlocksById,
    visibleContentBlockIds,
  });

  // Гарадовані по ЕФЕКТИВНІЙ сцені (scene-task-attribution.ts) — пряма
  // task.scene_id, сценовий task_group, чи ВИДИМИЙ task_group, прикріплений
  // до content-блоку. Раніше тут рахувались лише задачі з ПРЯМОЮ scene_id
  // (та сама обмеженість, що й tasksByScene у library-data.ts/home-data.ts/
  // achievements.ts/progress-data.ts) — задача-виправлення "A: gradable
  // tasks inside task groups are not counted".
  const gradableByScene = buildGradableTasksByScene(allTasks, taskGroupsById, contentBlocksById, visibleContentBlockIds);

  // Задача-редизайн "about the film" (/cabinet/library/[productId]) —
  // "слів і виразів"/"вправ" по ВИДИМИХ сценах (не coming_soon), без
  // жодного додаткового запиту: той самий scenesWithMaterial/
  // gradableByScene, що й статуси рядків нижче, той самий dialogue, що
  // вже прийшов разом зі scenes на початку функції. collectSceneVocab
  // (vocab.ts) сам підтримує об'єднаний dialogue з кількох сцен (коментар
  // функції прямо каже "викликач може об'єднати dialogue з кількох сцен
  // перед передачею сюди") — рівно той самий дедуп (word.toLowerCase()),
  // що й vocab_quiz-сцени вже використовують, лише по ширшому вхідному
  // масиву. "Вправи" — лише гарадовані (isGradableTaskType, узгоджено з
  // усім іншим підрахунком на платформі), сума .length по видимих сценах.
  const visibleScenes = scenes.filter((s) => scenesWithMaterial.has(s.id));
  const visibleDialogue = visibleScenes.flatMap((s) => (s.dialogue ?? []) as { vocab?: VocabItem[] }[]);
  const vocabCount = collectSceneVocab(visibleDialogue).length;
  const exerciseCount = visibleScenes.reduce((sum, s) => sum + (gradableByScene.get(s.id)?.length ?? 0), 0);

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

  // Бали — третя статкартка "Про фільм" (FilmAboutBlock): ОДИН виклик
  // buildSceneSummary (scene-summary.ts, та сама функція, що сценовий
  // BILAN) на ВСІ гарадовані завдання ВСІХ видимих сцен разом — "весь
  // фільм" як один великий вхід тієї самої арифметики, а не сума N
  // окремих сценових summary: round-to-0.5 застосовується функцією ОДИН
  // раз до сирих сум (той самий принцип, що й у ній самій, buildSceneSummary
  // коментар вище), тож сума не "дрейфує" від того, що кожна сцена
  // округлилась би окремо. null (немає можливих балів взагалі, або
  // студент іще нічого не здавав) -> 0/0 — той самий сигнал, за яким
  // FilmAboutBlock ховає цю плитку.
  const filmSummaryInputs: SceneSummaryTaskInput[] = visibleScenes.flatMap((scene) =>
    (gradableByScene.get(scene.id) ?? []).map((task) => {
      const progress = progressByTaskId.get(task.id);
      return {
        taskId: task.id,
        taskType: task.type,
        config: task.config,
        progress: progress
          ? { score: progress.score, bestScore: progress.best_score, blockProgress: progress.block_progress }
          : undefined,
      };
    })
  );
  const filmSummary = buildSceneSummary(filmSummaryInputs);
  const pointsEarned = filmSummary?.pointsEarned ?? 0;
  const pointsPossible = filmSummary?.pointsPossible ?? 0;

  const rows: FilmSceneRow[] = scenes.map((scene, i) => {
    const sceneTasks = gradableByScene.get(scene.id) ?? [];
    const tasksTotal = sceneTasks.length;
    const tasksDone = sceneTasks.filter((t) => hasTaskAttempt(progressByTaskId.get(t.id))).length;
    const completed = isSceneCompleted(sceneTasks, progressByTaskId);
    const attempted = sceneTasks.some((t) => hasTaskAttempt(progressByTaskId.get(t.id)));

    // "Coming soon" — scenesWithMaterial (scene-material.ts) уже враховує
    // відео/діалог/завдання/групи/content-блоки/посилання; scene_blocks
    // (сама ордер-метадані) там свідомо НЕ перевіряється — задача прямо
    // каже "a scene_blocks row must not count as material by itself".
    const status: FilmSceneStatus = !scenesWithMaterial.has(scene.id)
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
  // Задача-виправлення "B: 'Продовжити' never points at a completed
  // scene" — логіку вибору цілі витягнуто в scene-continue-target.ts
  // (resolveContinueTarget), той самий спільний хелпер, що library-data.ts/
  // home-data.ts тепер використовують для тієї самої цілі всередині
  // ОДНОГО продукту.
  const gradableTaskIdsByScene = new Map(
    [...gradableByScene.entries()].map(([sceneId, tasks]) => [sceneId, tasks.map((t) => t.id)])
  );
  const lastAttemptAtByTaskId = new Map<string, string>();
  for (const p of progressRows) {
    if (p.last_attempt_at) lastAttemptAtByTaskId.set(p.task_id, p.last_attempt_at);
  }
  const continueScenes: ContinueTargetScene[] = rows.map((r) => ({
    id: r.id,
    number: r.number,
    status: r.status,
    tasksDone: r.tasksDone,
    href: r.href,
  }));
  const target = resolveContinueTarget(continueScenes, gradableTaskIdsByScene, lastAttemptAtByTaskId);
  const headerAction: FilmHeaderAction | null = target
    ? { kind: target.kind, href: target.href, sceneNumber: target.sceneNumber }
    : null;

  return {
    scenes: rows,
    unitsDone,
    unitsTotal,
    progressFraction: unitsTotal > 0 ? unitsDone / unitsTotal : 0,
    headerAction,
    vocabCount,
    exerciseCount,
    pointsEarned,
    pointsPossible,
  };
}
