// Агрегат для /cabinet/progress — поверх тих самих джерел/формул, що
// Home (home-data.ts) і сценовий BILAN (scene-summary.ts): 4 статистики
// плитки рахуються ТОЧНО тим самим getCabinetHomeData, а не копією
// формули, тож числа завжди збігаються з Home.
//
// DELF-навички (секція 6) рахуються ЛИШЕ для студентів, що мають право на
// showExamCard (активний enrollment у EXAM_PRODUCT_TYPES або збережена
// ціль іспиту в профілі) — та сама умова, що Home. Для решти студентів
// жоден DELF-запит НЕ виконується (не лише ховається у верстці).
import { createClient } from "@/lib/supabase/server";
import {
  getCabinetHomeData,
  getEnrolledProducts,
  hasTaskAttempt,
  type CabinetHomeData,
  type TaskRow,
  type SceneRow,
  type ProgressRow,
} from "@/lib/cabinet/home-data";
import { computeTaskBest, BILAN_REDO_THRESHOLD_PERCENT } from "@/lib/exercises/scene-summary";
import { GRADABLE_TASK_TYPES } from "@/lib/exercises/gradable-types";
import {
  buildGradableTasksByScene,
  buildVisibleContentBlockIds,
  type AttributableTaskGroup,
  type AttributableContentBlock,
} from "@/lib/cabinet/scene-task-attribution";
import { isExamProductType } from "@/lib/cabinet/exam-products";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS, type ExamSection } from "@/lib/delf/exam-structure";
import { effectiveCover } from "@/lib/cover-focus";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type SceneResultRow = {
  sceneId: string;
  productId: string;
  productTitle: string;
  productCoverUrl: string | null;
  productCoverFocusX: number | null;
  productCoverFocusY: number | null;
  title: string;
  pointsEarned: number;
  pointsPossible: number;
  percent: number;
  needsRedo: boolean;
  href: string;
  lastActivity: string;
};

export type DelfSkillRow = {
  section: ExamSection;
  label: string;
  pointsEarned: number;
  pointsPossible: number;
  percent: number;
};

export type DelfSkills = {
  level: string | null;
  productTitle: string;
  rows: DelfSkillRow[];
} | null;

export type CabinetProgressData = {
  home: CabinetHomeData;
  sceneResults: SceneResultRow[];
  delfSkills: DelfSkills;
};

export async function getCabinetProgressData(
  supabase: SupabaseClient,
  userId: string
): Promise<CabinetProgressData> {
  const home = await getCabinetHomeData(supabase, userId);
  const enrolledProducts = await getEnrolledProducts(supabase, userId);

  // Scene results: сцени лише НЕ-екзаменаційних продуктів для студентів
  // без showExamCard (ELIGIBILITY, задача п.3) — у студентів із
  // showExamCard DELF-продукти й так без сцен (тести організовані через
  // delf_test_number, scene_id завжди null), тож фільтр нічого не змінює
  // для типового випадку, але лишається явним enforcement на рівні даних.
  const resultsProductIds = (
    home.showExamCard ? enrolledProducts : enrolledProducts.filter((p) => !isExamProductType(p.type))
  ).map((p) => p.id);

  let scenes: SceneRow[] = [];
  let tasks: TaskRow[] = [];
  let progressRows: ProgressRow[] = [];
  if (resultsProductIds.length > 0) {
    try {
      const { data } = await supabase
        .from("scenes")
        .select("id, product_id, title, order_index")
        .in("product_id", resultsProductIds)
        .order("order_index");
      scenes = (data ?? []) as SceneRow[];
    } catch {
      scenes = [];
    }
    try {
      // Задача-виправлення "A: gradable tasks inside task groups are not
      // counted" — БЕЗ .not("scene_id","is",null): цей фільтр раніше
      // прибирав усі завдання-члени task_group ДО того, як вони взагалі
      // потрапляли в tasksByScene (їхня ефективна сцена — не власна
      // task.scene_id, завжди null для члена групи, а group.scene_id/
      // group.scene_content_block_id -> scene.id, резолвиться нижче).
      const { data } = await supabase
        .from("tasks")
        .select("id, type, config, scene_id, task_group_id, product_id")
        .in("product_id", resultsProductIds)
        .in("type", GRADABLE_TASK_TYPES as unknown as string[]);
      tasks = (data ?? []) as TaskRow[];
    } catch {
      tasks = [];
    }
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
  }

  // Ефективна сцена (scene-task-attribution.ts) — ті самі два додаткові
  // пакетні запити, що home-data.ts/library-data.ts/achievements.ts/
  // film-page-data.ts.
  const sceneIds = scenes.map((s) => s.id);
  let taskGroups: AttributableTaskGroup[] = [];
  let contentBlocks: AttributableContentBlock[] = [];
  let sceneBlocksRaw: { block_type: string; ref_id: string | null }[] = [];
  if (resultsProductIds.length > 0) {
    try {
      const { data } = await supabase
        .from("task_groups")
        .select("id, scene_id, scene_content_block_id")
        .in("product_id", resultsProductIds);
      taskGroups = (data ?? []) as AttributableTaskGroup[];
    } catch {
      taskGroups = [];
    }
  }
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

  const productById = new Map(enrolledProducts.map((p) => [p.id, p]));
  const progressByTaskId = new Map(progressRows.map((p) => [p.task_id, p]));
  const tasksByScene = buildGradableTasksByScene(tasks, taskGroupsById, contentBlocksById, visibleContentBlockIds);

  const sceneResults: SceneResultRow[] = [];
  for (const scene of scenes) {
    const sceneTasks = tasksByScene.get(scene.id) ?? [];
    if (sceneTasks.length === 0) continue;
    if (!sceneTasks.some((t) => hasTaskAttempt(progressByTaskId.get(t.id)))) continue;

    let pointsPossible = 0;
    let pointsEarned = 0;
    let lastActivity = "";
    for (const task of sceneTasks) {
      const progress = progressByTaskId.get(task.id);
      const best = computeTaskBest(
        task.type,
        task.config,
        progress
          ? { score: progress.score, bestScore: progress.best_score, blockProgress: progress.block_progress }
          : undefined
      );
      pointsPossible += best.pointsPossible;
      pointsEarned += best.pointsEarned;
      if (progress?.last_attempt_at && progress.last_attempt_at > lastActivity) {
        lastActivity = progress.last_attempt_at;
      }
    }
    if (pointsPossible <= 0) continue;
    const percent = Math.round((100 * pointsEarned) / pointsPossible);
    const product = productById.get(scene.product_id);
    const cover = product ? effectiveCover(product) : { url: null, focusX: null, focusY: null };
    sceneResults.push({
      sceneId: scene.id,
      productId: scene.product_id,
      productTitle: product?.title ?? "",
      productCoverUrl: cover.url,
      productCoverFocusX: cover.focusX as number | null,
      productCoverFocusY: cover.focusY as number | null,
      title: scene.title,
      pointsEarned: Math.round(pointsEarned * 10) / 10,
      pointsPossible: Math.round(pointsPossible * 10) / 10,
      percent,
      needsRedo: percent < BILAN_REDO_THRESHOLD_PERCENT,
      href: `/courses/${scene.product_id}/scenes/${scene.id}`,
      lastActivity,
    });
  }
  sceneResults.sort((a, b) => (a.lastActivity < b.lastActivity ? 1 : -1));

  // DELF-навички — лише для showExamCard (enforcement і у верстці, і
  // тут: для решти студентів жоден із запитів нижче не виконується).
  let delfSkills: DelfSkills = null;
  if (home.showExamCard) {
    const examProducts = enrolledProducts.filter((p) => isExamProductType(p.type));
    if (examProducts.length > 0) {
      let examType: string | null = null;
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("exam_type")
          .eq("id", userId)
          .single<{ exam_type: string | null }>();
        examType = profile?.exam_type ?? null;
      } catch {
        examType = null;
      }
      const goalLevel = examType?.split(" ")[1] ?? null;

      const byGoalLevel = goalLevel
        ? examProducts.find((p) => p.levels.includes(goalLevel))
        : undefined;

      let chosenProduct = byGoalLevel;
      if (!chosenProduct) {
        // Найактивніший — за найпізнішим last_attempt_at серед завдань
        // продукту, fallback purchased_at, якщо активності ще не було.
        const examProductIds = examProducts.map((p) => p.id);
        let lastActivityByProduct = new Map<string, string>();
        try {
          const { data: examTasks } = await supabase
            .from("tasks")
            .select("id, product_id")
            .in("product_id", examProductIds);
          const productByTaskId = new Map(
            ((examTasks ?? []) as { id: string; product_id: string }[]).map((t) => [t.id, t.product_id])
          );
          const taskIds = [...productByTaskId.keys()];
          if (taskIds.length > 0) {
            const { data: prog } = await supabase
              .from("progress")
              .select("task_id, last_attempt_at")
              .eq("user_id", userId)
              .in("task_id", taskIds)
              .not("last_attempt_at", "is", null);
            for (const row of (prog ?? []) as { task_id: string; last_attempt_at: string }[]) {
              const pid = productByTaskId.get(row.task_id);
              if (!pid) continue;
              const current = lastActivityByProduct.get(pid);
              if (!current || row.last_attempt_at > current) {
                lastActivityByProduct.set(pid, row.last_attempt_at);
              }
            }
          }
        } catch {
          lastActivityByProduct = new Map();
        }
        chosenProduct = [...examProducts].sort((a, b) => {
          const aKey = lastActivityByProduct.get(a.id) ?? a.purchased_at;
          const bKey = lastActivityByProduct.get(b.id) ?? b.purchased_at;
          return aKey < bKey ? 1 : -1;
        })[0];
      }

      if (chosenProduct) {
        type DelfTaskRow = {
          id: string;
          type: string;
          config: Record<string, unknown> | null;
          delf_section: string | null;
          delf_kind: string | null;
          task_group_id: string | null;
        };
        let delfTasks: DelfTaskRow[] = [];
        try {
          const { data } = await supabase
            .from("tasks")
            .select("id, type, config, delf_section, delf_kind, task_group_id")
            .eq("product_id", chosenProduct.id)
            .in("type", GRADABLE_TASK_TYPES as unknown as string[]);
          delfTasks = (data ?? []) as DelfTaskRow[];
        } catch {
          delfTasks = [];
        }

        const groupIds = [...new Set(delfTasks.filter((t) => !t.delf_section && t.task_group_id).map((t) => t.task_group_id as string))];
        let groupSectionById = new Map<string, string | null>();
        // kind — задача "examens blancs, isolate from... progress card"
        // (0082_delf_exam_blanc_kind.sql): задача-член блоку несе лише
        // дефолтний delf_kind="test" на СОБІ (реальний вид — на батьківській
        // групі, той самий принцип, що delf_section тут), тож резолвиться
        // так само через groupKindById нижче.
        let groupKindById = new Map<string, string | null>();
        if (groupIds.length > 0) {
          try {
            const { data } = await supabase
              .from("task_groups")
              .select("id, delf_section, delf_kind")
              .in("id", groupIds);
            const rows = (data ?? []) as { id: string; delf_section: string | null; delf_kind: string | null }[];
            groupSectionById = new Map(rows.map((g) => [g.id, g.delf_section]));
            groupKindById = new Map(rows.map((g) => [g.id, g.delf_kind]));
          } catch {
            groupSectionById = new Map();
            groupKindById = new Map();
          }
        }

        const delfTaskIds = delfTasks.map((t) => t.id);
        let delfProgressRows: ProgressRow[] = [];
        if (delfTaskIds.length > 0) {
          try {
            const { data } = await supabase
              .from("progress")
              .select("task_id, score, best_score, attempts, last_attempt_at, block_progress")
              .eq("user_id", userId)
              .in("task_id", delfTaskIds);
            delfProgressRows = (data ?? []) as ProgressRow[];
          } catch {
            delfProgressRows = [];
          }
        }
        const delfProgressByTaskId = new Map(delfProgressRows.map((p) => [p.task_id, p]));

        const bySection = new Map<ExamSection, { earned: number; possible: number }>();
        for (const task of delfTasks) {
          const section = (task.delf_section ?? (task.task_group_id ? groupSectionById.get(task.task_group_id) : null)) as ExamSection | null;
          if (!section || !(EXAM_SECTIONS as readonly string[]).includes(section)) continue;
          // examens blancs/trial — окремі секції (задача "isolate...
          // progress card") — не повинні впливати на цю картку; member-
          // задача резолвить вид через свою групу, так само, як section
          // вище.
          const kind = task.task_group_id ? groupKindById.get(task.task_group_id) ?? task.delf_kind : task.delf_kind;
          if (kind === "examen_blanc" || kind === "trial") continue;
          const progress = delfProgressByTaskId.get(task.id);
          const best = computeTaskBest(
            task.type,
            task.config,
            progress
              ? { score: progress.score, bestScore: progress.best_score, blockProgress: progress.block_progress }
              : undefined
          );
          const bucket = bySection.get(section) ?? { earned: 0, possible: 0 };
          bucket.possible += best.pointsPossible;
          bucket.earned += best.pointsEarned;
          bySection.set(section, bucket);
        }

        // Усі 4 секції завжди показуються, навіть без жодної спроби (0%) —
        // раніше секції без bucket.possible > 0 пропускались, тож студент
        // бачив лише CO, якщо ще не починав CE/PE/PO.
        const rows: DelfSkillRow[] = EXAM_SECTIONS.map((section) => {
          const bucket = bySection.get(section);
          return {
            section,
            label: EXAM_SECTION_LABELS[section],
            pointsEarned: Math.round((bucket?.earned ?? 0) * 10) / 10,
            pointsPossible: Math.round((bucket?.possible ?? 0) * 10) / 10,
            percent: bucket && bucket.possible > 0 ? Math.round((100 * bucket.earned) / bucket.possible) : 0,
          };
        });

        delfSkills = {
          level: chosenProduct.levels[0] ?? goalLevel,
          productTitle: chosenProduct.title,
          rows,
        };
      }
    }
  }

  return { home, sceneResults, delfSkills };
}
