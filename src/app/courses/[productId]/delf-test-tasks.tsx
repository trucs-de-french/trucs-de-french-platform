import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { EXAM_SECTIONS, type ExamSection } from "@/lib/delf/exam-structure";
import { ExerciseBlock, type ExerciseTask } from "./exercise-block";
import type { UiLang } from "@/lib/ui/product-lang";
import { TaskGroupBlock, type TaskGroupData } from "./task-group-block";
import { DelfSectionTabs } from "./delf-section-tabs";
import { DelfCeExerciseCard } from "./delf-ce-block";
import { parseCeBlockText } from "@/lib/delf/parse-ce-block";
import { groupCeExercises } from "@/lib/delf/group-ce-exercises";
import { GlassBlock } from "@/components/glass-block";
import { H2_TO_CONTENT, EXERCISE_LIST_GAP, EXERCISE_STACK } from "@/lib/spacing";
import { STUDENT_SECTION_HEADING } from "@/lib/typography-styles";
import { taskHasRenderableContent } from "@/lib/exercises/task-visibility";

type TestTask = ExerciseTask & { delf_section: string | null };
type TestTaskGroup = TaskGroupData & {
  delf_section: string | null;
  order_index: number;
};

// Задачі й блоки ділять одну спільну послідовність order_index у межах
// одного батьківського контексту (task-order.ts, admin-сторона) — тут
// зливаємо їх в один сортований список для рендеру, той самий принцип, що
// вже застосований в адмінських списках (admin/courses/[id]/page.tsx
// тощо), лише студентською мовою: Row замість TestTask.
type Row =
  | { kind: "task"; task: TestTask; order_index: number }
  | { kind: "group"; group: TestTaskGroup; members: ExerciseTask[] };

// Той самий список рендериться і для Entraînement, і (пізніше) для
// Examen blanc — режим це спосіб проходження (таймер/фідбек), обраний
// студентом, а не окремо авторений контент (delf_mode на tasks був хибним
// припущенням і видалений).
export async function DelfTestTasks({
  productId,
  testNumber,
  lang = "uk",
  kind = "test",
  level = null,
}: {
  productId: string;
  testNumber: number;
  lang?: UiLang;
  kind?: "test" | "trial";
  level?: string | null;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // "restore the latest attempt of each unit" (п.3 задачі) — лише
  // Entraînement (цей компонент сьогодні ЗАВЖДИ рендерить CE-піддерево
  // як entrainementContent, Examen тут — окрема заглушка; коли реальний
  // Examen blanc колись перевикористає цей самий рендер, той виклик-
  // сайт муситиме НЕ запитувати це взагалі). "If the table does not
  // exist yet, the test page must keep working as today" — `error` тут
  // просто ігнорується (42P01 на ще незастосовану міграцію чи БУДЬ-яка
  // інша причина), `attempts`/`resets` лишаються null, restoredUnits
  // нижче — порожня мапа, нуль видимих змін для сторінки.
  //
  // "make Refaire survive a page reload" — окрема append-only таблиця
  // delf_exercise_resets (0089), НЕ чіпає сам delf_exercise_attempts
  // (той і далі append-only, "past rows are never updated or deleted" —
  // задача прямо це вимагає, тож і Results-таб/latestScore/attemptsCount
  // лишаються незмінними): для кожного unit_key рахуємо МАКСИМАЛЬНИЙ
  // created_at серед його власних resets (latestResetByUnit нижче), тоді
  // в основному циклі (п.2 задачі) ігноруємо КОЖЕН attempt, чий
  // created_at <= цей момент — перший, хто лишається (у вже
  // відсортованому created_at desc списку) і є "latest attempt
  // restored AFTER the last reset", рівно те, що задача просить.
  const [{ data: attempts }, { data: resets }] = user
    ? await Promise.all([
        supabase
          .from("delf_exercise_attempts")
          .select("unit_key, answers, created_at")
          .eq("user_id", user.id)
          .eq("product_id", productId)
          .eq("kind", kind)
          .eq("test_number", testNumber)
          .eq("section", "ce")
          .order("created_at", { ascending: false })
          .returns<{ unit_key: string; answers: Record<string, unknown>; created_at: string }[]>(),
        supabase
          .from("delf_exercise_resets")
          .select("unit_key, created_at")
          .eq("user_id", user.id)
          .eq("product_id", productId)
          .eq("kind", kind)
          .eq("test_number", testNumber)
          .eq("section", "ce")
          .returns<{ unit_key: string; created_at: string }[]>(),
      ])
    : [{ data: null }, { data: null }];
  const latestResetByUnit = new Map<string, string>();
  for (const r of resets ?? []) {
    const prev = latestResetByUnit.get(r.unit_key);
    if (!prev || r.created_at > prev) latestResetByUnit.set(r.unit_key, r.created_at);
  }
  // Рядки вже відсортовані created_at desc -> ПЕРШЕ входження кожного
  // unit_key, що пережило фільтр reset вище, і є "latest attempt of
  // each unit" (п.3 задачі "store DELF exercise attempts" + reset-фільтр
  // "make Refaire survive a page reload" вище).
  const restoredUnits = new Map<string, Record<string, unknown>>();
  for (const a of attempts ?? []) {
    if (restoredUnits.has(a.unit_key)) continue;
    const resetAt = latestResetByUnit.get(a.unit_key);
    if (resetAt && a.created_at <= resetAt) continue;
    restoredUnits.set(a.unit_key, a.answers ?? {});
  }
  const [{ data: tasks }, { data: taskGroups }] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, type, title, config, image_url, audio_url, delf_section, points_visible, order_index, games(embed_url, provider)"
      )
      .eq("product_id", productId)
      .eq("delf_test_number", testNumber)
      .eq("delf_kind", kind)
      .is("scene_id", null)
      .is("material_id", null)
      .is("task_group_id", null)
      .order("order_index")
      .returns<(TestTask & { order_index: number })[]>(),
    supabase
      .from("task_groups")
      .select(
        "id, content_type, content_text, media_url, media_provider, subtitles, points_mode, flat_points, delf_section, order_index"
      )
      .eq("product_id", productId)
      .eq("delf_test_number", testNumber)
      .eq("delf_kind", kind)
      .is("scene_id", null)
      .is("material_id", null)
      .order("order_index")
      .returns<TestTaskGroup[]>(),
  ]);

  const groupIds = (taskGroups ?? []).map((g) => g.id);
  const { data: groupMembers } =
    groupIds.length > 0
      ? await supabase
          .from("tasks")
          .select(
            "id, type, title, config, image_url, audio_url, points_visible, task_group_id, games(embed_url, provider)"
          )
          .in("task_group_id", groupIds)
          .order("order_index")
          .returns<(ExerciseTask & { task_group_id: string })[]>()
      : { data: null };

  const membersByGroup = new Map<string, ExerciseTask[]>();
  for (const m of groupMembers ?? []) {
    const arr = membersByGroup.get(m.task_group_id) ?? [];
    arr.push(m);
    membersByGroup.set(m.task_group_id, arr);
  }

  // Блоки без жодної задачі-члена (щойно створені, ще не наповнені) не
  // рендеримо взагалі студенту — показати спільний контент без жодного
  // питання під ним лише збентежило б.
  const nonEmptyGroups = (taskGroups ?? []).filter(
    (g) => (membersByGroup.get(g.id) ?? []).length > 0
  );

  if ((!tasks || tasks.length === 0) && nonEmptyGroups.length === 0) {
    return (
      <p className="mt-4 text-neutral-500 dark:text-neutral-400">
        Для цього тесту ще немає задач.
      </p>
    );
  }

  const rows: Row[] = [
    ...(tasks ?? []).map((task): Row => ({ kind: "task", task, order_index: task.order_index })),
    ...nonEmptyGroups.map(
      (group): Row => ({ kind: "group", group, members: membersByGroup.get(group.id)! })
    ),
  ];

  function sectionOf(row: Row): string | null {
    return row.kind === "task" ? row.task.delf_section : row.group.delf_section;
  }
  function orderOf(row: Row): number {
    return row.kind === "task" ? row.order_index : row.group.order_index;
  }

  const bySection = new Map<ExamSection, Row[]>();
  for (const section of EXAM_SECTIONS) bySection.set(section, []);
  const noSection: Row[] = [];
  for (const row of rows) {
    const section = sectionOf(row);
    if (EXAM_SECTIONS.includes(section as ExamSection)) {
      bySection.get(section as ExamSection)!.push(row);
    } else {
      noSection.push(row);
    }
  }
  for (const arr of bySection.values()) arr.sort((a, b) => orderOf(a) - orderOf(b));
  noSection.sort((a, b) => orderOf(a) - orderOf(b));

  function renderRow(row: Row) {
    if (row.kind === "group") {
      return (
        <li key={`group-${row.group.id}`} id={`group-${row.group.id}`} className="scroll-mt-4">
          <TaskGroupBlock group={row.group} tasks={row.members} isDelf />
        </li>
      );
    }
    const task = row.task;
    if (!taskHasRenderableContent(task)) return null;
    // Той самий поділ, що в page.tsx (сцени): callout/link/game мають
    // власне самодостатнє оформлення, решта — крізь GlassBlock, заголовок
    // задачі в барі (suppressTitle гасить колишній інлайн <p>, що й так
    // малює лише ExerciseBlock для embed).
    const skipGlass = task.type === "callout" || task.type === "link" || task.type === "game";
    return (
      <li key={task.id} className="scroll-mt-4">
        {skipGlass ? (
          <ExerciseBlock task={task} isDelf lang={lang} />
        ) : (
          <GlassBlock>
            <div className={EXERCISE_STACK}>
              <ExerciseBlock task={task} isDelf suppressTitle lang={lang} />
            </div>
          </GlassBlock>
        )}
      </li>
    );
  }

  // Групи, що є CE text-блоком (content_type="text", delf_section="CE") —
  // кластеризуються в одну картку вправи (задача "refine the student DELF
  // CE exercise block", п.1): нова вправа починається на кожній групі з
  // маркером [[exercice]], кожна наступна група БЕЗ маркера приєднується
  // до попередньої, доки не трапиться наступна з маркером (group-ce-
  // exercises.ts). Застосовується лише до МАКСИМАЛЬНИХ ПІДРЯД ІДУЧИХ
  // прогонів таких груп у відсортованому списку секції — звичайна задача
  // чи CE-група іншого content_type (аудіо/відео, не очікується на
  // практиці) перериває прогін і далі рендериться як завжди (renderRow),
  // той самий рядок, що на всіх інших секціях.
  function isCeTextGroupRow(row: Row): row is Extract<Row, { kind: "group" }> {
    return row.kind === "group" && row.group.content_type === "text" && row.group.delf_section === "CE";
  }

  function renderCeSection(ceRows: Row[]): ReactNode {
    const items: ReactNode[] = [];
    let i = 0;
    while (i < ceRows.length) {
      const row = ceRows[i];
      if (!isCeTextGroupRow(row)) {
        items.push(renderRow(row));
        i++;
        continue;
      }
      const runStart = i;
      while (i < ceRows.length && isCeTextGroupRow(ceRows[i])) i++;
      const run = ceRows.slice(runStart, i) as Extract<Row, { kind: "group" }>[];
      const withMarker = run.map((r) => ({
        id: r.group.id,
        hasExerciseMarker: parseCeBlockText(r.group.content_text ?? "").exercise !== null,
        row: r,
      }));
      for (const cluster of groupCeExercises(withMarker)) {
        items.push(
          <li key={`ce-cluster-${cluster[0].id}`} id={`group-${cluster[0].id}`} className="scroll-mt-4">
            <DelfCeExerciseCard
              rows={cluster.map((c) => ({ group: c.row.group, tasks: c.row.members }))}
              productId={productId}
              allowAddWord
              isDelf
              lang={lang}
              // "add an Explication panel to the student CE exercise
              // rows" — той самий принцип, що allowAddWord вище: сьогодні
              // це ЄДИНИЙ виклик-сайт, і він завжди рендериться або як
              // entrainementContent усередині DelfModeTabs (Examen там —
              // окрема текстова заглушка, цей піддерево взагалі НЕ
              // монтується в Examen), або напряму на сторінці /try
              // (пробний тест, без режимів узагалі). Коли реальний Examen
              // blanc перевикористає цей самий рендер (коментар вище,
              // "і (пізніше) для Examen blanc"), той виклик-сайт мусить
              // передати тут "examen".
              mode="entrainement"
              // "store DELF exercise attempts" — testNumber/kind
              // цього ж виклику DelfTestTasks (власні пропи вище),
              // потрібні лише для запису в delf_exercise_attempts.
              testNumber={testNumber}
              kind={kind}
              restoredUnits={restoredUnits}
            />
          </li>
        );
      }
    }
    return <ul className={`${H2_TO_CONTENT} flex flex-col ${EXERCISE_LIST_GAP}`}>{items}</ul>;
  }

  // Пілюлі CO/CE/PE/PO (задача "restyle the student DELF test page", п.1/3)
  // замінили колишній стос "<h2>CE — Compréhension écrite</h2>" над кожною
  // секцією — contentBySection так само будується з rows по кожній секції,
  // лише тепер як ReactNode-мапа для DelfSectionTabs (клієнтський
  // перемикач видимості), а не прямий рендер одна секція під одною. CE —
  // через renderCeSection (кластеризація вище), решта — як і раніше.
  const contentBySection: Partial<Record<ExamSection, ReactNode>> = {};
  for (const section of EXAM_SECTIONS) {
    const sectionRows = bySection.get(section) ?? [];
    if (sectionRows.length === 0) continue;
    contentBySection[section] =
      section === "CE" ? (
        renderCeSection(sectionRows)
      ) : (
        <ul className={`${H2_TO_CONTENT} flex flex-col ${EXERCISE_LIST_GAP}`}>{sectionRows.map(renderRow)}</ul>
      );
  }

  return (
    <div className="mt-4 flex flex-col gap-8">
      <DelfSectionTabs
        level={level}
        lang={lang}
        content={contentBySection}
        userId={user?.id ?? null}
        productId={productId}
      />

      {noSection.length > 0 && (
        <section>
          <h2 className={STUDENT_SECTION_HEADING}>Без секції</h2>
          <ul className={`${H2_TO_CONTENT} flex flex-col ${EXERCISE_LIST_GAP}`}>{noSection.map(renderRow)}</ul>
        </section>
      )}
    </div>
  );
}
