"use client";

import { Fragment, useEffect, useState } from "react";
import { Check, FileText, Info, ListChecks, Star, X } from "lucide-react";
import { ExerciseBlock, type ExerciseTask } from "./exercise-block";
import { DelfReadingText } from "./delf-reading-text";
import { parseCeBlockText, parseInlineBold, type ParsedCeBlock } from "@/lib/delf/parse-ce-block";
import { computeExplicationHighlights } from "@/lib/delf/explication-highlights";
import { DelfDocumentFrame } from "@/components/delf/frames/delf-document-frame";
import { gradeAnswer } from "@/lib/exercises/grade";
import { isGradableTaskType } from "@/lib/exercises/gradable-types";
import { DEFAULT_INSTRUCTIONS } from "@/lib/exercises/default-instructions";
import { formatPointsCountLocalized } from "@/lib/exercises/format-points";
import { sanitizeInstructionsHtml } from "@/lib/sanitize-instructions-html";
import { frenchNbspHtml } from "@/lib/text/french-typography";
import { EXERCISE_STACK } from "@/lib/spacing";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { GradeResult } from "@/lib/exercises/types";
import { TaskResult } from "@/components/exercises/task-result";
import { ExplicationPill } from "@/components/exercises/explication-pill";
import { RetryPill } from "@/components/exercises/retry-pill";
import { useCheckConfirm } from "@/components/exercises/check-confirm";
import { useCeRetryContext } from "./ce-retry-context";
import { recordDelfUnitAttempt, recordDelfUnitReset } from "./delf-attempt-actions";

// Текст запитання для одного пункту [[explication]] (задача "add an
// Explication panel to the student CE exercise rows", п.3) — N рахується
// ПОСЛІДОВНО через усі task-картки рядка в порядку показу: для
// checkbox_grid — кожен РЯДОК таблиці окремо, для multiple_choice/
// true_false (одноелементні в CE) — вся ЗАДАЧА як один пункт. Той самий
// RAW task.config, що й сама вправа отримує ДО sanitizeConfigForStudent
// (тут лише читаємо текст-мітку, не правильну відповідь).
function explicationItemLabel(tasks: ExerciseTask[], n: number): string | null {
  let counter = 0;
  for (const task of tasks) {
    const config = task.config as Record<string, unknown> | null;
    if (task.type === "checkbox_grid") {
      const rows = (config?.rows as { label?: string }[] | undefined) ?? [];
      for (const row of rows) {
        counter += 1;
        if (counter === n) return row.label ?? null;
      }
    } else if (task.type === "multiple_choice") {
      counter += 1;
      if (counter === n) {
        const items = (config?.items as { sentence?: string }[] | undefined) ?? [];
        return items[0]?.sentence ?? null;
      }
    } else if (task.type === "true_false") {
      counter += 1;
      if (counter === n) {
        const statements = (config?.statements as { text?: string }[] | undefined) ?? [];
        return statements[0]?.text ?? null;
      }
    }
  }
  return null;
}

// Зворотна мапа N -> task.id (задача "add the Explication feature to
// the stacked DELF CE exercises", п.1/2/4) — РІВНО та сама лічба, що
// explicationItemLabel вище (checkbox_grid — N на КОЖЕН рядок таблиці,
// multiple_choice/true_false — N на ЗАДАЧУ): потрібна, щоб (а) у
// "складеній" розкладці вирішити, чи задача N-того питання вже
// перевірена, і дати пілюлі власну explicationToggle (а не одну на весь
// рядок, п.2), (б) відфільтрувати панель "Пояснення" лише до ПЕРЕВІРЕНИХ
// N — для checkbox_grid кілька N ведуть до ОДНІЄЇ задачі (перевірка —
// на рівні всієї задачі, як і сьогодні), для multiple_choice/true_false
// — рівно одне N на задачу.
function explicationNToTaskId(tasks: ExerciseTask[]): Map<number, string> {
  const map = new Map<number, string>();
  let counter = 0;
  for (const task of tasks) {
    const config = task.config as Record<string, unknown> | null;
    if (task.type === "checkbox_grid") {
      const rows = (config?.rows as unknown[] | undefined) ?? [];
      for (let i = 0; i < rows.length; i++) {
        counter += 1;
        map.set(counter, task.id);
      }
    } else if (task.type === "multiple_choice" || task.type === "true_false") {
      counter += 1;
      map.set(counter, task.id);
    }
  }
  return map;
}

// Сума балів задач рядка (задача "refine the CE exercise row, variant A
// 50/50", п.2/4: "the pill... using the existing total") — та сама
// формула, що resolveMaxPoints (src/app/admin/block-points.ts), узята тут
// напряму з gradeAnswer/isGradableTaskType (чисті lib-функції), а НЕ
// імпортом із block-points.ts: той файл сам імпортує
// @/lib/supabase/server (серверний модуль), небезпечний для клієнтського
// компонента.
function taskMaxPoints(task: ExerciseTask): number {
  if (!isGradableTaskType(task.type)) return 0;
  // "restyle the question cards in the stacked DELF CE question list",
  // п.8 — РЕАЛЬНА причина пілюля була відсутня: multiple_choice/
  // true_false рахують `pointsPossible` ЛИШЕ на items/statements, що
  // реально прийшли у answer (scopedItems/scopedStatements, grade.ts) —
  // з порожнім `[]`, яким викликає ця функція, це завжди 0. checkbox_grid
  // (і більшість інших типів) рахує pointsPossible на ВЕСЬ config
  // незалежно від answer, тож там цього бага не було. `totalPointsPossible`
  // — ОКРЕМЕ поле GradeResult, документоване як "ЗАВЖДИ повний
  // pointsPossible вправи" (types.ts) саме для цього випадку; не всі типи
  // його повертають (checkbox_grid — ні), тож фолбек на pointsPossible
  // лишає чинну поведінку для них незмінною.
  const result = gradeAnswer(task.type, task.config ?? {}, []);
  return result.totalPointsPossible ?? result.pointsPossible ?? 0;
}

function rowMaxPoints(tasks: ExerciseTask[]): number {
  return tasks.reduce((sum, task) => sum + taskMaxPoints(task), 0);
}

// DELF CE — картка ОДНОГО кластера вправи (задача "refine the student
// DELF CE exercise block", п.1): кілька сусідніх task_groups ОДНІЄЇ вправи
// (Document 1/2/3 тощо) тепер одна картка — заголовок вправи й панель
// consigne беруться ЛИШЕ з ПЕРШОЇ групи кластера (rows[0]), кожна група
// кластера — власний РЯДОК нижче (текст зліва/запитання справа). Сам
// кластер рахує src/lib/delf/group-ce-exercises.ts, викликається з
// delf-test-tasks.tsx (там видно всі сусідні CE-групи секції одразу, чого
// TaskGroupBlock — один виклик на одну групу — не може).
export type DelfCeRow = {
  group: { id: string; content_text: string | null; points_mode: string };
  tasks: ExerciseTask[];
};

// "show the line only above the first task if they all share one
// instruction, otherwise above each one" (п.7) — порівнюємо тип+сирі
// config.instructions (ДО фолбеку на DEFAULT_INSTRUCTIONS, той самий
// рядок, що й передає сама задача в TaskPanelHeader) двох задач: однакові
// -> той самий текст інструкції неодмінно вийде однаковим і в компоненті.
function sameInstruction(a: ExerciseTask, b: ExerciseTask): boolean {
  if (a.type !== b.type) return false;
  const ai = (a.config as { instructions?: string } | null)?.instructions ?? null;
  const bi = (b.config as { instructions?: string } | null)?.instructions ?? null;
  return ai === bi;
}

function headerModeFor(tasks: ExerciseTask[], index: number): "shown" | "hidden" {
  if (index === 0) return "shown";
  return sameInstruction(tasks[0], tasks[index]) ? "hidden" : "shown";
}

// "corrective prompt for the stacked CE layout" — лише multiple_choice/
// true_false стають "question units" (суцільний нумерований список,
// п.1 задачі): кожен такий task дістає власну картку-заголовок
// (.delf-ce-unit-header, номер+інструкція+пілюля балів) і йде у 2-
// колонковий розподіл нижче. checkbox_grid рендериться реальним ARIA-
// грідом (не карткою) — лишається ОДНИМ full-width монтуванням поза цим
// розподілом, СТАРИМ механізмом (headerModeFor shown/hidden), як і до
// цієї задачі — п.3 explicite не згадує checkbox_grid, задача просить
// замінити лише механізм multiple_choice/true_false.
function isQuestionUnitTask(task: ExerciseTask): boolean {
  return task.type === "multiple_choice" || task.type === "true_false";
}

// Текст заголовка картки (інструкція задачі, курсивом як авторовано,
// французькою — "French exercise content stays as authored") — та сама
// санітизація/нерозривні французькі пробіли, що TaskPanelHeader для
// звичайного рядка інструкції (sanitizeInstructionsHtml+frenchNbspHtml),
// обчислена тут напряму з raw task.config, бо ця задача прибирає
// TaskPanelHeader із цих карток повністю (compactHeader="hidden" завжди).
function instructionCaptionHtml(task: ExerciseTask): string {
  const config = task.config as { instructions?: string } | null;
  const raw = config?.instructions ?? DEFAULT_INSTRUCTIONS[task.type]?.instruction ?? "";
  return frenchNbspHtml(sanitizeInstructionsHtml(raw));
}

export function DelfCeExerciseCard({
  rows,
  productId,
  allowAddWord,
  isDelf,
  lang,
  // "add an Explication panel to the student CE exercise rows" — лише
  // Entraînement показує пілюлю/панель (Examen НІКОЛИ, навіть прихованим
  // DOM — компонент просто не отримує toggle-об'єкт нижче, нема що
  // приховувати). Обов'язковий (без дефолту) проп — кожен виклик-сайт
  // мусить явно вирішити, у якому режимі він перебуває; єдиний сьогоднішній
  // виклик-сайт (delf-test-tasks.tsx) передає "entrainement" з коментарем,
  // чому це коректно сьогодні.
  mode,
  // "store DELF exercise attempts" (п.1/2 задачі) — test_number/kind
  // цього тесту (DelfTestTasks уже отримує їх як власні пропи) потрібні
  // тут лише для запису рядка в delf_exercise_attempts
  // (recordDelfUnitAttempt, delf-attempt-actions.ts) — сам рендер їх
  // ніяк не використовує. section завжди "ce" (єдина секція, що ця
  // картка взагалі обслуговує).
  testNumber,
  kind,
  // "restore the latest attempt of each unit" (п.3 задачі) —
  // unit_key (row.group.id) -> {task_id: raw answer} з delf_test-
  // tasks.tsx (серверний запит, latest рядок на unit_key, "latest
  // attempt" через created_at desc). undefined — немає жодного
  // відновленого юніта (нова таблиця не застосована, спроб іще не
  // було, або mode !== "entrainement" — викликач просто не передає
  // проп у цьому випадку). "Do not restore anything into an Examen
  // run" — ПОДВІЙНА гарантія: нижче ще й явно перевіряється
  // mode === "entrainement" перед будь-яким використанням.
  restoredUnits,
}: {
  rows: DelfCeRow[];
  productId: string;
  allowAddWord: boolean;
  isDelf: boolean;
  lang: UiLang;
  mode: "entrainement" | "examen";
  restoredUnits?: ReadonlyMap<string, Record<string, unknown>>;
  testNumber: number;
  kind: string;
}) {
  const parsedRows: (DelfCeRow & { parsed: ParsedCeBlock })[] = rows.map((r) => ({
    ...r,
    parsed: parseCeBlockText(r.group.content_text ?? ""),
  }));
  const header = parsedRows[0].parsed;

  // "new CE exercise layout for single-document clusters" — кластер з
  // РІВНО одною групою (Exercices 2/3, одна document) рендериться у
  // "складеній" розкладці (текст зверху на всю ширину, запитання нижче в
  // 2 колонки) замість звичної 50/50-сітки одна-група-на-рядок; рішення
  // береться від РОЗМІРУ КЛАСТЕРА (rows.length), а не від номера вправи —
  // кластер з 2+ групами (Exercice 1, чотири документи) лишається
  // незміненим. data-layout — гачок для globals.css.
  const isStacked = rows.length === 1;

  // Відстежуємо, які задачі вже перевірені (onResult спрацьовує рівно
  // раз на реальну перевірку — той самий колбек, що TaskGroupBlock уже
  // використовує для підсумку балів блоку, тут лише ДОДАТКОВИЙ споживач).
  // openRowId — ID ЄДИНОГО рядка, чия панель зараз відкрита (локальний
  // стан, ніде не зберігається); якщо колись з'явиться реальне
  // скидання перевірки ("À revoir"), checkedTaskIds для тих задач
  // спорожниться, пілюля того рядка зникне, а сам компонент-пілюля
  // (явно умовно змонтований нижче) розмонтується й забере свій
  // локальний стан — той самий ефект, що "панель закривається", без
  // додаткового коду.
  // "restore the latest attempt of each unit" (п.3 задачі) — рахує
  // ОДИН раз (лінива ініціалізація useState нижче, НЕ useEffect — щоб
  // перший же рендер уже показував відновлений стан, без проміжного
  // "порожнього" кадру) усі 4 бухгалтерські useState одразу з
  // restoredUnits: mode !== "entrainement" чи відсутній проп -> усе
  // порожнє, як і сьогодні. gradeAnswer тут — та сама чиста lib-функція,
  // що вже викликає taskMaxPoints нижче (цей файл і так клієнтський і
  // вже отримує сирий task.config для неї).
  function computeRestoredSeed() {
    const checked = new Set<string>();
    const results = new Map<string, GradeResult>();
    const answered = new Set<string>();
    const answers = new Map<string, unknown>();
    if (mode !== "entrainement" || !restoredUnits) return { checked, results, answered, answers };
    for (const row of parsedRows) {
      const unitAnswers = restoredUnits.get(row.group.id);
      if (!unitAnswers) continue;
      for (const task of row.tasks) {
        const raw = unitAnswers[task.id];
        if (raw === undefined || !isGradableTaskType(task.type)) continue;
        const result = gradeAnswer(task.type, (task.config ?? {}) as Record<string, unknown>, raw);
        checked.add(task.id);
        results.set(task.id, result);
        answered.add(task.id);
        answers.set(task.id, raw);
      }
    }
    return { checked, results, answered, answers };
  }

  const [checkedTaskIds, setCheckedTaskIds] = useState<ReadonlySet<string>>(
    () => computeRestoredSeed().checked
  );
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  // "single verify block for the stacked DELF CE exercises" — замінює
  // колишні openItemN/toggleExplicationItem/scroll-ефект (одна пілюля на
  // КОЖНЕ питання, задача "add the Explication feature..."): картки
  // питань у "складеній" розкладці більше НЕ мають власної пілюлі
  // Explication взагалі (п.1 нової задачі), тож і прокручувати до
  // окремого пункту панелі більше нема звідки — лишається рівно той
  // самий простий "одна пілюля на рядок" патерн, що вже є для
  // checkbox_grid/Exercice 1 (openRowId-only).
  //
  // taskResults — результат КОЖНОЇ задачі (не лише факт "перевірено",
  // checkedTaskIds вище) — потрібен спільному блоку "Vérifier", щоб
  // порахувати СУМАРНИЙ бал усіх питань рядка (п.6 задачі).
  const [taskResults, setTaskResults] = useState<ReadonlyMap<string, GradeResult>>(
    () => computeRestoredSeed().results
  );
  // answeredTaskIds — живий "відповідь є/немає" на кожну задачу (через
  // stackedOnAnswered, multiple-choice.tsx/true-false.tsx) — для
  // лічильника "Réponses : X sur N" у спільному блоці ДО перевірки.
  const [answeredTaskIds, setAnsweredTaskIds] = useState<ReadonlySet<string>>(
    () => computeRestoredSeed().answered
  );
  // "store DELF exercise attempts" — сирі answer КОЖНОЇ задачі (не
  // GradeResult, не довіряємо вже порахованому) на момент її власного
  // submitSingle()/handleSubmit() (onAnswerSubmit, multiple-choice.tsx/
  // true-false.tsx/checkbox-grid.tsx) — recordUnitAttempt нижче пересилає
  // ВСІ відомі наразі answer рядка в recordDelfUnitAttempt, що сам
  // перераховує бали через gradeAnswer на сервері.
  const [taskAnswers, setTaskAnswers] = useState<ReadonlyMap<string, unknown>>(
    () => computeRestoredSeed().answers
  );
  // checkSignal — лічильник, що спільний блок інкрементує на клік
  // "Vérifier"/"Vérifier quand même"; кожна картка питання реагує на ЦЕ
  // через власний stackedCheckSignal-ефект і викликає свій submitSingle()
  // рівно раз (детальний коментар — multiple-choice.tsx/true-false.tsx).
  const [checkSignal, setCheckSignal] = useState(0);
  // "not all answered -> confirm" (п.5 задачі) — та сама логіка
  // (attemptCheck/confirmCheck/cancelCheck), що й кожна картка мала РАНІШЕ
  // по-одинці через compactConfirm; тепер ОДИН спільний інстанс на весь
  // блок. Текст підтвердження в JSX нижче — СВІЙ (нові i18n-ключі), НЕ
  // CheckConfirmBar (той компонент має свій жорстко заданий текст
  // "Незаповнено: N. Перевірити все одно?", що не збігається зі словами
  // цієї задачі).
  const checkConfirm = useCheckConfirm();

  function handleTaskAnsweredChange(taskId: string, answered: boolean) {
    setAnsweredTaskIds((prev) => {
      if (prev.has(taskId) === answered) return prev;
      const next = new Set(prev);
      if (answered) next.add(taskId);
      else next.delete(taskId);
      return next;
    });
  }

  // "add retry controls to the DELF CE test page" (задача, п.A/B/C).
  //
  // rowGeneration — "покоління" КОЖНОГО рядка (document/exercice) цієї
  // картки, по group.id; ретрай бʼє лише свій рядок інкрементом цього
  // лічильника — key нижче (`${task.id}-${generation}`) змушує React
  // ПОВНІСТЮ розмонтувати й замонтувати задачу заново, скидаючи ВЕСЬ її
  // власний внутрішній стан (selections/answers/single.result у
  // multiple-choice.tsx/true-false.tsx/checkbox-grid.tsx) без жодної
  // нової reset-API там — найнадійніший спосіб "повернутись у
  // невідповідений стан" (п.A.3), не додаючи reset-гілку в кожен тип.
  const [rowGeneration, setRowGeneration] = useState<Record<string, number>>({});
  // "restore the latest attempt of each unit" (п.3 задачі) — рядки, чий
  // restoredUnits-запис явно СКИНУТО цієї сесії (clearRowState/"Refaire
  // le test" нижче): initialResult для задач такого рядка більше НІКОЛИ
  // не рахується з restoredUnits, навіть якщо сам пропс не змінився —
  // інакше ретрай ремаунтив би картку (rowGeneration) просто НАЗАД у
  // старий відновлений стан (initialResult знову був би тим самим).
  const [clearedRowIds, setClearedRowIds] = useState<ReadonlySet<string>>(new Set());

  // Міст до DelfSectionTabs (ce-retry-context.tsx) — ОДИН на всю
  // картку (не на рядок): "Refaire le test" (п.B) мусить скинути УСІ
  // Exercice 1/2/3 одразу, а картка мусить повідомити, чи в НЕЇ є хоч
  // щось перевірене (для видимості самої кнопки вище).
  const ceRetry = useCeRetryContext();
  const cardId = rows[0]?.group.id ?? "";

  useEffect(() => {
    ceRetry?.reportChecked(cardId, checkedTaskIds.size > 0);
  }, [ceRetry, cardId, checkedTaskIds]);

  // "Adjusting state when a prop changes" (офіційний React-патерн, не
  // useEffect — setState у тілі useEffect на реакцію на пропс-сигнал
  // дає "cascading renders"-попередження, react-hooks/set-state-in-
  // effect): порівнюємо ПОТОЧНИЙ resetAllSignal із ОСТАННІМ застосованим
  // прямо під час рендеру — React комітить обидва оновлення РАЗОМ, без
  // проміжного кадру.
  const resetAllSignal = ceRetry?.resetAllSignal ?? 0;
  const [lastAppliedResetSignal, setLastAppliedResetSignal] = useState(resetAllSignal);
  if (resetAllSignal !== lastAppliedResetSignal) {
    // TEMPORARY DEBUG — "Refaire le test" шлях, задача "bug still
    // reproduces" (п.3 — same check for ... "Refaire le test").
    // Видалити після діагностики.
    console.log("[DEBUG retry] resetAllSignal applying", {
      resetAllSignal,
      lastAppliedResetSignal,
      rowIds: rows.map((r) => r.group.id),
    });
    setLastAppliedResetSignal(resetAllSignal);
    setCheckedTaskIds(new Set());
    setTaskResults(new Map());
    setAnsweredTaskIds(new Set());
    setOpenRowId(null);
    setCheckSignal(0);
    setRowGeneration((prev) => {
      const next = { ...prev };
      for (const r of rows) next[r.group.id] = (next[r.group.id] ?? 0) + 1;
      return next;
    });
    setClearedRowIds((prev) => {
      const next = new Set(prev);
      for (const r of rows) next.add(r.group.id);
      return next;
    });
    // "make Refaire survive a page reload" — "Refaire le test" скидає
    // УСІ CE unit_key цього тесту; ця картка знає лише ВЛАСНІ rows
    // (кожна інша DelfCeExerciseCard теж реагує на той самий
    // resetAllSignal і пише свої власні rows тут же) — разом усі картки
    // покривають "усі CE units of this test", без окремого "скинути
    // геть усе" API. Fire-and-forget (той самий принцип, що
    // recordUnitAttempt нижче) — 42P01/будь-яка помилка лише логується
    // всередині recordDelfUnitReset, жива reset-логіка вище вже
    // відбулась незалежно від успіху цього запиту.
    for (const r of rows) {
      recordDelfUnitReset({
        productId,
        kind,
        testNumber,
        section: "ce",
        exerciseNumber: header.exercise?.n ?? 0,
        unitKey: r.group.id,
      }).catch(() => {
        // best-effort — див. коментар вище
      });
    }
  }

  // Ретрай ОДНОГО рядка (document/exercice) — п.A.1/A.2: закриває його
  // Explication-панель (лише якщо вона була відкрита саме на ньому),
  // забирає його задачі з checkedTaskIds/taskResults/answeredTaskIds,
  // обнуляє checkSignal (ніяк не впливає на grid-рядки без
  // stackedCheckSignal — проп там просто нікому не переданий) і бʼє
  // generation цього рядка (ремаунт його задач, п. вище). "Make Refaire
  // survive a page reload" — ОДИН reset-рядок на rowGroupId: та сама
  // гранулярність, що вже ЖИВА тут (ВЕСЬ row.tasks, незалежно від
  // того, скільки задач у ньому) — пер-задачний "Refaire" (checkbox-
  // grid.tsx retryToggle) і спільний verify-block "Refaire" (RetryPill
  // scope="exercise") обидва кличуть цю саму функцію, тож персистенція
  // нічого НЕ звужує відносно того, що й так скидається наживо.
  function clearRowState(rowGroupId: string, rowTasks: ExerciseTask[]) {
    const taskIds = new Set(rowTasks.map((task) => task.id));
    // TEMPORARY DEBUG — задача "bug still reproduces" (Exercise 2 verify
    // block не повертає "Vérifier" після Refaire) — видалити після
    // діагностики.
    console.log("[DEBUG retry] clearRowState called", {
      rowGroupId,
      taskIds: [...taskIds],
      checkedBefore: [...checkedTaskIds].filter((id) => taskIds.has(id)),
      rowGenerationBefore: rowGeneration[rowGroupId] ?? 0,
      clearedBefore: clearedRowIds.has(rowGroupId),
    });
    setCheckedTaskIds((prev) => {
      const next = new Set(prev);
      let changed = false;
      for (const id of taskIds) if (next.delete(id)) changed = true;
      return changed ? next : prev;
    });
    setTaskResults((prev) => {
      const next = new Map(prev);
      let changed = false;
      for (const id of taskIds) if (next.delete(id)) changed = true;
      return changed ? next : prev;
    });
    setAnsweredTaskIds((prev) => {
      const next = new Set(prev);
      let changed = false;
      for (const id of taskIds) if (next.delete(id)) changed = true;
      return changed ? next : prev;
    });
    setTaskAnswers((prev) => {
      const next = new Map(prev);
      let changed = false;
      for (const id of taskIds) if (next.delete(id)) changed = true;
      return changed ? next : prev;
    });
    setOpenRowId((prev) => (prev === rowGroupId ? null : prev));
    setCheckSignal(0);
    setRowGeneration((prev) => ({ ...prev, [rowGroupId]: (prev[rowGroupId] ?? 0) + 1 }));
    setClearedRowIds((prev) => (prev.has(rowGroupId) ? prev : new Set(prev).add(rowGroupId)));
    recordDelfUnitReset({
      productId,
      kind,
      testNumber,
      section: "ce",
      exerciseNumber: header.exercise?.n ?? 0,
      unitKey: rowGroupId,
    }).catch(() => {
      // best-effort — див. коментар recordUnitAttempt нижче
    });
  }

  function handleTaskAnswerSubmit(taskId: string, answer: unknown) {
    setTaskAnswers((prev) => {
      const next = new Map(prev);
      next.set(taskId, answer);
      return next;
    });
  }

  // "store DELF exercise attempts" (п.2) — ОДИН виклик recordDelfUnitAttempt
  // на юніт (рядок), з УСІМА наразі відомими answer його задач
  // (taskAnswers, накопичується через handleTaskAnswerSubmit — щоразу
  // синхронно РАНІШЕ за відповідний onResult, бо single.submit(answer)
  // сам асинхронний: onAnswerSubmit встигає задиспатчити setTaskAnswers
  // задовго до того, як round-trip /api/exercises/check завершиться і
  // викличе onResult нижче). Fire-and-forget — помилка (зокрема
  // "таблиці ще нема", recordDelfUnitAttempt сама ковтає 42P01) НІКОЛИ
  // не повинна зламати сам перебіг перевірки студента.
  function recordUnitAttempt(row: (typeof parsedRows)[number]) {
    const tasks = row.tasks
      .filter((task) => taskAnswers.has(task.id))
      .map((task) => ({ taskId: task.id, answer: taskAnswers.get(task.id) }));
    if (tasks.length === 0) return;
    recordDelfUnitAttempt({
      productId,
      kind,
      testNumber,
      section: "ce",
      exerciseNumber: header.exercise?.n ?? 0,
      unitKey: row.group.id,
      mode: mode === "entrainement" ? "training" : "exam",
      tasks,
    }).catch(() => {
      // best-effort — див. коментар вище
    });
  }

  // "restore the latest attempt of each unit" — РЯДКОВИЙ gate
  // (clearedRowIds): той самий restoredUnits-пропс лишається незмінним
  // усю сесію, тож без цього gate ретрай (rowGeneration-ремаунт) просто
  // відновив би ТОЙ САМИЙ старий стан одразу знову. Викликається на
  // КОЖЕН рендер (не лише раз, на відміну від computeRestoredSeed() —
  // ця функція живить лише initialResult ОКРЕМОЇ картки-дитини, яка й
  // сама використає значення лише у ВЛАСНІЙ лінивій ініціалізації при
  // своєму монтуванні/ремаунті).
  function computeInitialResult(row: (typeof parsedRows)[number], task: ExerciseTask): GradeResult | undefined {
    if (mode !== "entrainement" || !restoredUnits || clearedRowIds.has(row.group.id)) {
      // TEMPORARY DEBUG — видалити після діагностики.
      console.log("[DEBUG retry] computeInitialResult: gated undefined", {
        rowGroupId: row.group.id,
        taskId: task.id,
        mode,
        hasRestoredUnits: !!restoredUnits,
        isCleared: clearedRowIds.has(row.group.id),
      });
      return undefined;
    }
    const raw = restoredUnits.get(row.group.id)?.[task.id];
    if (raw === undefined || !isGradableTaskType(task.type)) return undefined;
    // TEMPORARY DEBUG — видалити після діагностики.
    console.log("[DEBUG retry] computeInitialResult: RESTORING", { rowGroupId: row.group.id, taskId: task.id });
    return gradeAnswer(task.type, (task.config ?? {}) as Record<string, unknown>, raw);
  }

  // "redesign the single verify block..." (задача, п.3) — клік по колу-
  // номеру прокручує ДО картки цього питання (та сама id="task-{id}",
  // що вже на кожній картці question unit/checkbox) і переносить фокус
  // туди; prefers-reduced-motion — той самий принцип, що вже був у
  // видаленому ефекті прокрутки Explication-панелі раніше. tabIndex=-1
  // ставиться ЛИШЕ якщо картка ще не фокусована програмно (щоб не чіпати
  // можливий реальний tabIndex елемента).
  function scrollToTask(taskId: string) {
    const el = document.getElementById(`task-${taskId}`);
    if (!el) return;
    const reduceMotion =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  }

  function renderTextBlock(row: (typeof parsedRows)[number], sourceId: string, stackedColumns?: boolean) {
    return row.parsed.frame ? (
      // Тема оформлення (cadre) — сама собі контейнер (власна рамка/
      // шапка, delf-document-frame.tsx), без зайвої білої панелі навколо
      // (задача "three small appearance fixes", п.1): .delf-ce-text-panel
      // тут узагалі не рендериться.
      <DelfDocumentFrame
        frame={row.parsed.frame}
        texte={row.parsed.body}
        titre={row.parsed.title}
        sousTitre={row.parsed.sousTitre}
        rubrique={row.parsed.rubrique}
        etiquette={row.parsed.etiquette}
        site={row.parsed.site}
        accroche={row.parsed.accroche}
        notes={row.parsed.notes}
        notesIcon={row.parsed.notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        stackedColumns={stackedColumns}
      />
    ) : (
      <div className="delf-ce-text-panel">
        <DelfDocumentFrame
          frame={null}
          texte={row.parsed.body}
          titre={row.parsed.title}
          sousTitre={row.parsed.sousTitre}
          rubrique={row.parsed.rubrique}
          etiquette={row.parsed.etiquette}
          site={row.parsed.site}
          accroche={row.parsed.accroche}
          notes={row.parsed.notes}
          notesIcon={row.parsed.notesIcon}
          productId={productId}
          sourceId={sourceId}
          allowAddWord={allowAddWord}
        />
      </div>
    );
  }

  // Панель "Explication" (задача "add an Explication panel to the student
  // CE exercise rows") — під усім рядком (обидві колонки/на всю ширину),
  // та сама розмітка для 50/50 і "складеної" розкладки (п.2 нової задачі:
  // "stays under all the questions at full width, with its 50/50 inner
  // grid as now") — винесена в окрему функцію, щоб не дублювати між двома
  // гілками рендеру рядка нижче.
  function renderExplicationPanel(row: (typeof parsedRows)[number], explicationPanelId: string) {
    // "add the Explication feature to the stacked DELF CE exercises",
    // п.4 — "the panel lists only checked questions, so unchecked
    // answers are never revealed": фільтр за nToTaskId РІВНО той самий
    // для 50/50 (Exercice 1) і "складеної" розкладки — для Exercice 1
    // це НІКОЛИ нічого не прибирає (пілюля й сьогодні з'являється лише
    // коли rowAllChecked, тобто УСІ N рядка вже перевірені на той
    // момент), тож ніякої видимої зміни там немає; для "складеної" це
    // реально ховає ще-неперевірені питання, коли панель відкрита через
    // пілюлю ІНШОГО, вже перевіреного питання того самого рядка.
    const nToTaskId = explicationNToTaskId(row.tasks);
    const checkedItems = row.parsed.explication.filter((item) => {
      const taskId = nToTaskId.get(item.n);
      return taskId !== undefined && checkedTaskIds.has(taskId);
    });
    return (
      <div id={explicationPanelId} className="delf-ce-explication-panel">
        <div className="delf-ce-explication-grid">
          <div className="delf-ce-explication-col">
            <span className="delf-ce-column-label">{t(lang, "delf.testPage.annotatedTextLabel")}</span>
            {row.parsed.frame ? (
              <DelfDocumentFrame
                frame={row.parsed.frame}
                texte={row.parsed.body}
                titre={row.parsed.title}
                sousTitre={row.parsed.sousTitre}
                rubrique={row.parsed.rubrique}
                etiquette={row.parsed.etiquette}
                site={row.parsed.site}
                accroche={row.parsed.accroche}
                notes={row.parsed.notes}
                notesIcon={row.parsed.notesIcon}
                productId={productId}
                sourceId={`${row.group.id}-annotated`}
                allowAddWord={allowAddWord}
                // "add the Explication feature to the stacked DELF CE
                // exercises", п.6 — stackedColumns=isStacked вмикає
                // offset-aware підсвітку presse/interview (delf-document-
                // frame.tsx) ЛИШЕ для Exercice 2/3; Exercice 1
                // (isStacked=false) лишається на попередній поведінці
                // (жодної підсвітки для presse/interview — вже
                // задокументовано в попередньому звіті), байтово
                // незмінений.
                stackedColumns={isStacked}
                textHighlights={computeExplicationHighlights(row.parsed.body, row.parsed.explication)}
                accrocheHighlights={
                  row.parsed.accroche
                    ? computeExplicationHighlights(row.parsed.accroche, row.parsed.explication)
                    : undefined
                }
              />
            ) : (
              <div className="delf-ce-text-panel">
                <DelfDocumentFrame
                  frame={null}
                  texte={row.parsed.body}
                  titre={row.parsed.title}
                  sousTitre={row.parsed.sousTitre}
                  rubrique={row.parsed.rubrique}
                  etiquette={row.parsed.etiquette}
                  site={row.parsed.site}
                  accroche={row.parsed.accroche}
                  notes={row.parsed.notes}
                  notesIcon={row.parsed.notesIcon}
                  productId={productId}
                  sourceId={`${row.group.id}-annotated`}
                  allowAddWord={allowAddWord}
                  textHighlights={computeExplicationHighlights(row.parsed.body, row.parsed.explication)}
                  accrocheHighlights={
                    row.parsed.accroche
                      ? computeExplicationHighlights(row.parsed.accroche, row.parsed.explication)
                      : undefined
                  }
                />
              </div>
            )}
          </div>
          <div className="delf-ce-explication-col">
            <span className="delf-ce-column-label">{t(lang, "delf.testPage.whyLabel")}</span>
            <ul className="delf-ce-explication-list">
              {checkedItems.map((item) => {
                const question = explicationItemLabel(row.tasks, item.n);
                return (
                  <li
                    key={item.n}
                    id={`explication-item-${row.group.id}-${item.n}`}
                    className="delf-ce-explication-item"
                  >
                    <span className="delf-ce-explication-badge" aria-hidden="true">
                      {item.n}
                    </span>
                    <div className="min-w-0">
                      {question && <p className="delf-ce-explication-question">{question}</p>}
                      <span className="delf-ce-explication-answer-chip">
                        {t(lang, "delf.testPage.explicationAnswer", { answer: item.answer })}
                      </span>
                      <div className="delf-ce-explication-explanation">
                        <DelfReadingText
                          text={item.explanation}
                          productId={productId}
                          sourceId={`${row.group.id}-expl-${item.n}`}
                          allowAddWord={allowAddWord}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="delf-ce-block" data-layout={isStacked ? "stacked" : "grid"}>
      {header.exercise && (
        <div className="delf-ce-block-header">
          <span className="delf-ce-exercise-chip">{t(lang, "delf.testPage.exerciseChip", { n: header.exercise.n })}</span>
          {header.exercise.points !== null && (
            <span className="delf-ce-points-pill">
              <Star size={14} aria-hidden="true" />
              {t(lang, "delf.testPage.pointsSuffix", { n: header.exercise.points })}
            </span>
          )}
        </div>
      )}

      {header.consigne && (
        <div className="delf-ce-instruction-panel">
          <Info size={14} aria-hidden="true" className="delf-ce-instruction-icon" />
          <div className="min-w-0">
            <p className="delf-ce-instruction-label">{t(lang, "delf.testPage.instructionLabel")}</p>
            {/* "consigne panel spacing" — розбиваємо на абзаци за ПОРОЖНІМИ
                рядками (не за кожним \n: один буллет-список лишається
                ОДНИМ абзацем, кожен рядок усередині нього — й далі
                окремий рядок через white-space:pre-line нижче), кожен
                абзац — окремий <p> із margin-top 8px (CSS, сусідський
                селектор) замість порожнього рядка, що раніше малювався
                як повна пуста лінія всередині ОДНОГО <p> (white-
                space:pre-wrap). Збережений текст (content_text) не
                міняється — лише спосіб рендеру. */}
            {header.consigne
              .split(/\n[ \t]*\n+/)
              .map((paragraph) => paragraph.trim())
              .filter(Boolean)
              .map((paragraph, i) => (
                <p key={i} className="delf-ce-instruction-body">
                  {parseInlineBold(paragraph).map((seg, j) =>
                    seg.bold ? <strong key={j}>{seg.text}</strong> : <Fragment key={j}>{seg.text}</Fragment>
                  )}
                </p>
              ))}
          </div>
        </div>
      )}

      {/* "Текст"/"Запитання" — у 50/50-розкладці обидва чипи на всю
          ширину своєї колонки, ОДИН спільний рядок над усіма групами
          кластера (задача "fix layout issues in the CE exercise rows",
          п.1); "складена" розкладка (isStacked) показує ці самі чипи
          ПО-ОДНОМУ, безпосередньо над своїм блоком (текст/запитання),
          нижче в самому рядку — там немає сенсу в спільному 2-колонковому
          рядку чипів, групи все одно рівно одна. */}
      {!isStacked && (
        <div className="delf-ce-column-labels">
          <span className="delf-ce-column-label">
            <FileText size={16} aria-hidden="true" />
            {t(lang, "delf.testPage.textLabel")}
          </span>
          <span className="delf-ce-column-label">
            <ListChecks size={16} aria-hidden="true" />
            {t(lang, "delf.testPage.questionsLabel")}
          </span>
        </div>
      )}

      {parsedRows.map((row, index) => {
        // Пілюля суми балів РЯДКА (задача "fix layout issues in the CE
        // exercise rows", п.2) — тепер на лінії інструкції першої задачі
        // цього рядка (compactPointsText, TaskPanelHeader), а не на
        // окремій лінії; задачі 2+ того самого рядка цей текст не
        // отримують — пілюля показується рівно один раз на рядок.
        const rowPoints = rowMaxPoints(row.tasks);
        const rowPointsText = rowPoints > 0 ? t(lang, "delf.testPage.pointsSuffix", { n: rowPoints }) : null;
        // Пілюля "Пояснення" (задача "add an Explication panel to the
        // student CE exercise rows") — лише Entraînement, лише коли в
        // групи є [[explication]], і лише коли УСІ задачі рядка вже
        // перевірені; рендериться на ОСТАННІЙ задачі рядка нижче
        // (taskIndex === row.tasks.length - 1), для рядка з одною
        // задачею це та сама задача.
        const rowAllChecked = row.tasks.every((task) => checkedTaskIds.has(task.id));
        const rowShowsExplicationPill = mode === "entrainement" && row.parsed.explication.length > 0 && rowAllChecked;
        const explicationPanelId = `explication-panel-${row.group.id}`;

        if (isStacked) {
          // "corrective prompt for the stacked CE layout" — лише
          // multiple_choice/true_false стають нумерованими "question
          // units" (п.1): суцільний список, нумерація наскрізна по рядку
          // (ігнорує групи спільної інструкції), рівно та сама лічба, що
          // explicationItemLabel уже рахує для цих двох типів (один номер
          // на ЗАДАЧУ, не на config.items/statements — лишається так само
          // й тут, щоб номер картки завжди збігався з N у [[explication]],
          // навіть коли задача містить кілька items/statements відразу).
          const questionTasks = row.tasks.filter(isQuestionUnitTask);
          const checkboxTasks = row.tasks.filter((task) => !isQuestionUnitTask(task));
          const leftCount = Math.ceil(questionTasks.length / 2);
          const leftTasks = questionTasks.slice(0, leftCount);
          const rightTasks = questionTasks.slice(leftCount);
          const lastTaskId = row.tasks[row.tasks.length - 1]?.id;
          // "add the Explication feature to the stacked DELF CE
          // exercises", п.1/2 — N правильний (узгоджений з [[explication]]
          // і explicationItemLabel) навіть якщо колись у рядку трапиться
          // checkbox_grid ПЕРЕД якимись question units (той самий лічильник,
          // що explicationNToTaskId) — не просто позиція в questionTasks.
          const nToTaskId = explicationNToTaskId(row.tasks);
          const taskIdToN = new Map<string, number>();
          for (const [n, taskId] of nToTaskId) {
            if (!taskIdToN.has(taskId)) taskIdToN.set(taskId, n);
          }

          // checkbox_grid (не "question unit", старий рядковий механізм —
          // НЕ чіпається цією задачею, п.1 явно не згадує checkbox_grid).
          function explicationToggleForCheckboxTask(task: ExerciseTask) {
            return task.id === lastTaskId && rowShowsExplicationPill
              ? {
                  open: openRowId === row.group.id,
                  onToggle: () => setOpenRowId((prev) => (prev === row.group.id ? null : row.group.id)),
                  panelId: explicationPanelId,
                }
              : undefined;
          }

          // "single verify block for the stacked DELF CE exercises",
          // п.6/7 — ОДНА спільна пілюля Explication на ВЕСЬ блок
          // "Vérifier" (не одна на кожне питання, як раніше), лише
          // Entraînement, лише коли в рядка є [[explication]] і УСІ
          // question units уже перевірені (allQuestionTasksChecked
          // нижче) — той самий простий openRowId-only патерн, що
          // explicationToggleForCheckboxTask.
          const allQuestionTasksChecked =
            questionTasks.length > 0 && questionTasks.every((task) => checkedTaskIds.has(task.id));
          // TEMPORARY DEBUG — видалити після діагностики.
          console.log("[DEBUG retry] render verify block", {
            rowGroupId: row.group.id,
            rowGeneration: rowGeneration[row.group.id] ?? 0,
            clearedRowIds: clearedRowIds.has(row.group.id),
            questionTaskIds: questionTasks.map((task) => task.id),
            checkedPerTask: questionTasks.map((task) => [task.id, checkedTaskIds.has(task.id)]),
            allQuestionTasksChecked,
          });
          const verifyBlockExplicationEligible =
            mode === "entrainement" && row.parsed.explication.length > 0 && allQuestionTasksChecked;
          const verifyBlockExplicationToggle = verifyBlockExplicationEligible
            ? {
                open: openRowId === row.group.id,
                onToggle: () => setOpenRowId((prev) => (prev === row.group.id ? null : row.group.id)),
                panelId: explicationPanelId,
              }
            : undefined;
          const answeredCount = questionTasks.filter((task) => answeredTaskIds.has(task.id)).length;
          // stackedAnsweredSummary (нижче) лишається французьким текстом у
          // ВСІХ трьох мовах (той самий принцип, що retryTestLabel/
          // retryPill) — "question"/"questions" тут узгоджується ЗАВЖДИ за
          // французьким правилом множини (0 і 1 — однина, від 2 — множина),
          // НЕЗАЛЕЖНО від lang: new Intl.PluralRules("fr") (не plural()
          // з plural.ts — той бере категорію з ПОТОЧНОЇ lang, уk/en мають
          // інші категорії/one-other розподіл, тут завжди саме французький).
          const answeredQuestionWord =
            new Intl.PluralRules("fr").select(answeredCount) === "one" ? "question" : "questions";
          const verifyBlockPointsEarned = questionTasks.reduce(
            (sum, task) => sum + (taskResults.get(task.id)?.pointsEarned ?? 0),
            0
          );
          const verifyBlockPointsPossible = questionTasks.reduce((sum, task) => sum + taskMaxPoints(task), 0);

          function handleVerifyClick() {
            checkConfirm.attemptCheck(questionTasks.length - answeredCount, () => setCheckSignal((n) => n + 1));
          }

          // Картка одного question unit (задача "ce question cards
          // markup") — РІВНО ОДНА розмітка, рендерена ВСЕРЕДИНІ самого
          // multiple-choice.tsx/true-false.tsx (stackedCard=true,
          // <article className="delf-ce-unit-card">...), а не двома
          // окремими DOM-вузлами (колишній .delf-ce-unit-header тут +
          // внутрішній wrapper задачі), стилізованими під один вигляд.
          // Тонка зовнішня <div> тут лишається лише заради scroll-анкора
          // (id="task-...", той самий, що й в інших рядках/5050-
          // розкладці) — без жодного власного layout.
          function renderQuestionUnit(task: ExerciseTask, fallbackNumber: number) {
            // taskIdToN — РІВНО те саме N, що [[explication]] очікує для
            // цієї задачі (fallback на позицію лишається лише про всяк
            // випадок, якщо карту раптом не вдалось порахувати — не
            // мало б траплятись для multiple_choice/true_false).
            const number = taskIdToN.get(task.id) ?? fallbackNumber;
            const points = taskMaxPoints(task);
            const pointsText = points > 0 ? formatPointsCountLocalized(points, lang) : null;
            const generationKey = `${task.id}-${rowGeneration[row.group.id] ?? 0}`;
            return (
              <div key={generationKey} id={`task-${task.id}`} className="scroll-mt-4">
                <ExerciseBlock
                  task={task}
                  lang={lang}
                  hidePoints={row.group.points_mode === "flat"}
                  isDelf={isDelf}
                  showPlaque={false}
                  stackedCard
                  stackedNumber={number}
                  stackedCaptionHtml={instructionCaptionHtml(task)}
                  stackedPointsText={pointsText}
                  // "single verify block for the stacked DELF CE
                  // exercises", п.1/4/5 — картка сама більше НІКОЛИ не
                  // показує власний footer (ні кнопки, ні результату, ні
                  // Explication): stackedHideFooter завжди true тут,
                  // перевірку запускає ЛИШЕ спільний блок нижче через
                  // checkSignal.
                  stackedHideFooter
                  stackedCheckSignal={checkSignal}
                  stackedOnAnswered={(answered) => handleTaskAnsweredChange(task.id, answered)}
                  onAnswerSubmit={(answer) => handleTaskAnswerSubmit(task.id, answer)}
                  initialResult={computeInitialResult(row, task)}
                  onResult={(result) => {
                    const isNewCheck = !checkedTaskIds.has(task.id);
                    // TEMPORARY DEBUG — задача "bug still reproduces" —
                    // якщо це викликається ПІСЛЯ clearRowState (дивись
                    // generationKey/rowGeneration в цьому ж логу проти
                    // попереднього "[DEBUG retry] clearRowState called"),
                    // то саме onResult-ефект (той, що коментар нижче
                    // описує) повертає checkedTaskIds назад одразу після
                    // скидання. Видалити після діагностики.
                    console.log("[DEBUG retry] onResult fired", {
                      rowGroupId: row.group.id,
                      taskId: task.id,
                      generationKey,
                      isNewCheck,
                      wasAlreadyChecked: checkedTaskIds.has(task.id),
                    });
                    setCheckedTaskIds((prev) => (prev.has(task.id) ? prev : new Set(prev).add(task.id)));
                    setTaskResults((prev) => {
                      const next = new Map(prev);
                      next.set(task.id, result);
                      return next;
                    });
                    // "store DELF exercise attempts" — лише на СПРАВЖНІЙ
                    // перехід "не перевірено -> перевірено" (isNewCheck,
                    // рахується ДО setState, через поточний checkedTaskIds
                    // у замиканні): onResult-ефект у multiple-choice.tsx/
                    // true-false.tsx перевиконується на КОЖНУ зміну
                    // ідентичності onResult (існуючий deps-масив ефекту),
                    // не лише на реальний новий результат — без цього
                    // guard'а один клік "Vérifier" міг би записати в
                    // delf_exercise_attempts кілька зайвих рядків.
                    if (isNewCheck) recordUnitAttempt(row);
                  }}
                />
              </div>
            );
          }

          return (
            <div key={row.group.id} className="delf-ce-row">
              <span className="delf-ce-column-label delf-ce-stacked-text-label">
                <FileText size={16} aria-hidden="true" />
                {t(lang, "delf.testPage.textLabel")}
              </span>
              <div className="delf-ce-stacked-text" data-frame={row.parsed.frame?.name ?? "none"}>
                {renderTextBlock(row, row.group.id, true)}
              </div>

              {row.tasks.length > 0 && (
                <>
                  <span className="delf-ce-column-label delf-ce-stacked-questions-label">
                    <ListChecks size={16} aria-hidden="true" />
                    {t(lang, "delf.testPage.questionsLabel")}
                  </span>
                  <div className="delf-ce-questions-panel">
                    {/* checkbox_grid — НЕ "question unit" (реальний ARIA-
                        грід, не картка; задача явно не чіпає checkbox_grid)
                        — лишається ОДНИМ full-width монтуванням, СТАРИЙ
                        механізм (headerModeFor shown/hidden), своя
                        оригінальна позиція серед задач рядка для
                        compactPointsText/explicationToggle. */}
                    {checkboxTasks.map((task) => {
                      const taskIndex = row.tasks.indexOf(task);
                      const generationKey = `${task.id}-${rowGeneration[row.group.id] ?? 0}`;
                      return (
                        <div key={generationKey} id={`task-${task.id}`} className={`scroll-mt-4 ${EXERCISE_STACK}`}>
                          <ExerciseBlock
                            task={task}
                            lang={lang}
                            hidePoints={row.group.points_mode === "flat"}
                            isDelf={isDelf}
                            showPlaque={false}
                            compactHeader={headerModeFor(row.tasks, taskIndex)}
                            compactPoints
                            compactPointsText={taskIndex === 0 ? rowPointsText : undefined}
                            compactConfirm
                            onAnswerSubmit={(answer) => handleTaskAnswerSubmit(task.id, answer)}
                            initialResult={computeInitialResult(row, task)}
                            onResult={() => {
                              const isNewCheck = !checkedTaskIds.has(task.id);
                              setCheckedTaskIds((prev) => (prev.has(task.id) ? prev : new Set(prev).add(task.id)));
                              if (isNewCheck) recordUnitAttempt(row);
                            }}
                            explicationToggle={explicationToggleForCheckboxTask(task)}
                          />
                        </div>
                      );
                    })}

                    {questionTasks.length > 0 && (
                      <div className="delf-ce-questions-columns">
                        <div className="delf-ce-questions-col">
                          {leftTasks.map((task, i) => renderQuestionUnit(task, i + 1))}
                        </div>
                        <div className="delf-ce-questions-col">
                          {rightTasks.map((task, i) => renderQuestionUnit(task, leftCount + i + 1))}
                          {/* "single verify block for the stacked DELF CE
                              exercises" — ОДИН спільний блок "Vérifier"
                              замість пер-картної кнопки (п.2/4/5/6/7
                              задачі): останній дитина правої колонки
                              (.delf-ce-questions-col, вже flex-column),
                              margin-top:auto (globals.css) штовхає його до
                              низу розтягнутої колонки (align-items:stretch
                              на .delf-ce-questions-columns) — вирівнюється
                              з низом лівої колонки, коли є місце, і просто
                              НЕ переповзає (натуральний розмір), коли
                              немає. Нижче контейнерного брейкпоінта 760px
                              .delf-ce-questions-columns і так стає 1
                              колонкою (існуюче правило) — блок природно
                              опиняється ПІСЛЯ всіх питань. */}
                          <div className="delf-ce-verify-block">
                            {!allQuestionTasksChecked ? (
                              <>
                                {/* "redesign the single verify block...",
                                    п.2/5 — коло-номери видно і ДО
                                    перевірки, і в стані підтвердження
                                    (checkConfirm.confirming) — лишаються
                                    НАД повідомленням/кнопками обох станів,
                                    один і той самий рядок. */}
                                <div
                                  className="delf-ce-verify-numbers"
                                  role="group"
                                  aria-label={t(lang, "delf.testPage.questionsLabel")}
                                >
                                  {questionTasks.map((task, i) => {
                                    const number = taskIdToN.get(task.id) ?? i + 1;
                                    const answered = answeredTaskIds.has(task.id);
                                    return (
                                      <button
                                        key={task.id}
                                        type="button"
                                        onClick={() => scrollToTask(task.id)}
                                        className={`delf-ce-verify-number ${answered ? "delf-ce-verify-number--answered" : ""}`}
                                        aria-label={t(
                                          lang,
                                          answered
                                            ? "delf.testPage.verifyNumberAnswered"
                                            : "delf.testPage.verifyNumberUnanswered",
                                          { n: number }
                                        )}
                                      >
                                        {number}
                                      </button>
                                    );
                                  })}
                                </div>
                                {checkConfirm.confirming ? (
                                  <>
                                    <p className="delf-ce-verify-confirm-text">
                                      {t(lang, "delf.testPage.stackedAnsweredSummary", {
                                        answered: answeredCount,
                                        questionWord: answeredQuestionWord,
                                        total: questionTasks.length,
                                      })}
                                    </p>
                                    <div className="delf-ce-confirm-actions">
                                      <button
                                        type="button"
                                        onClick={checkConfirm.cancelCheck}
                                        className="delf-ce-confirm-btn delf-ce-confirm-btn--secondary"
                                      >
                                        {t(lang, "delf.testPage.stackedContinueAnswering")}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => checkConfirm.confirmCheck(() => setCheckSignal((n) => n + 1))}
                                        className="delf-ce-confirm-btn delf-ce-confirm-btn--primary"
                                      >
                                        {t(lang, "delf.testPage.stackedCheckAnyway")}
                                      </button>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <p className="delf-ce-verify-count">
                                      {t(lang, "delf.testPage.stackedAnswersCount", {
                                        answered: answeredCount,
                                        total: questionTasks.length,
                                      })}
                                    </p>
                                    <button type="button" onClick={handleVerifyClick} className="delf-ce-verify-btn">
                                      <Check size={18} aria-hidden="true" />
                                      {t(lang, "button.check")}
                                    </button>
                                  </>
                                )}
                              </>
                            ) : (
                              <>
                                <div
                                  className="delf-ce-verify-numbers"
                                  role="group"
                                  aria-label={t(lang, "delf.testPage.questionsLabel")}
                                >
                                  {questionTasks.map((task, i) => {
                                    const number = taskIdToN.get(task.id) ?? i + 1;
                                    const correct = taskResults.get(task.id)?.correct ?? false;
                                    return (
                                      <button
                                        key={task.id}
                                        type="button"
                                        onClick={() => scrollToTask(task.id)}
                                        className={`delf-ce-verify-number ${
                                          correct ? "delf-ce-verify-number--correct" : "delf-ce-verify-number--wrong"
                                        }`}
                                        aria-label={t(
                                          lang,
                                          correct ? "delf.testPage.verifyNumberCorrect" : "delf.testPage.verifyNumberWrong",
                                          { n: number }
                                        )}
                                      >
                                        {correct ? (
                                          <Check size={16} aria-hidden="true" />
                                        ) : (
                                          <X size={16} aria-hidden="true" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                                <TaskResult
                                  correct={verifyBlockPointsEarned >= verifyBlockPointsPossible}
                                  pointsEarned={verifyBlockPointsEarned}
                                  pointsPossible={verifyBlockPointsPossible}
                                  className="delf-ce-verify-result"
                                  extraPill={
                                    <>
                                      {verifyBlockExplicationToggle && (
                                        <ExplicationPill {...verifyBlockExplicationToggle} />
                                      )}
                                      {/* "add retry controls to the DELF CE
                                          test page", п.A.1 — "Refaire"
                                          одразу після Explication, у ТОМУ
                                          САМОМУ рядку; безумовно (навіть
                                          без [[explication]] у рядку
                                          взагалі) — цей рядок уже існує
                                          лише коли allQuestionTasksChecked. */}
                                      <RetryPill
                                        onRetry={() => clearRowState(row.group.id, row.tasks)}
                                        scope="exercise"
                                      />
                                    </>
                                  }
                                />
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {openRowId === row.group.id && renderExplicationPanel(row, explicationPanelId)}
            </div>
          );
        }

        return (
          <div key={row.group.id} className={`delf-ce-row ${index > 0 ? "delf-ce-row--divider" : ""}`}>
            <div className="delf-ce-columns">
              {renderTextBlock(row, row.group.id)}

              {row.tasks.length > 0 && (
                <div className="delf-ce-questions-panel">
                  <div className="flex flex-col gap-8 md:gap-12">
                    {row.tasks.map((task, taskIndex) => {
                      const generationKey = `${task.id}-${rowGeneration[row.group.id] ?? 0}`;
                      const isLastTask = taskIndex === row.tasks.length - 1;
                      return (
                        <div key={generationKey} id={`task-${task.id}`} className={`scroll-mt-4 ${EXERCISE_STACK}`}>
                          <ExerciseBlock
                            task={task}
                            lang={lang}
                            hidePoints={row.group.points_mode === "flat"}
                            isDelf={isDelf}
                            showPlaque={false}
                            compactHeader={headerModeFor(row.tasks, taskIndex)}
                            compactPoints
                            compactPointsText={taskIndex === 0 ? rowPointsText : undefined}
                            compactConfirm
                            onAnswerSubmit={(answer) => handleTaskAnswerSubmit(task.id, answer)}
                            initialResult={computeInitialResult(row, task)}
                            onResult={() => {
                              const isNewCheck = !checkedTaskIds.has(task.id);
                              setCheckedTaskIds((prev) => (prev.has(task.id) ? prev : new Set(prev).add(task.id)));
                              if (isNewCheck) recordUnitAttempt(row);
                            }}
                            explicationToggle={
                              isLastTask && rowShowsExplicationPill
                                ? {
                                    open: openRowId === row.group.id,
                                    onToggle: () =>
                                      setOpenRowId((prev) => (prev === row.group.id ? null : row.group.id)),
                                    panelId: explicationPanelId,
                                  }
                                : undefined
                            }
                            // "add retry controls to the DELF CE test
                            // page", п.A.2 — "Refaire" ПІСЛЯ Explication
                            // у тому самому рядку пілюль, незалежно від
                            // того, чи є в документі [[explication]]
                            // взагалі (на відміну від Explication вище,
                            // тут нема rowShowsExplicationPill-умови) —
                            // лише "останній task уже перевірений" (той
                            // самий слот пілюль, інакше йому нема де
                            // з'явитись — TaskResult рендерить пілюлі
                            // лише ПІСЛЯ власної перевірки цього task).
                            retryToggle={
                              isLastTask && checkedTaskIds.has(task.id)
                                ? { onRetry: () => clearRowState(row.group.id, row.tasks) }
                                : undefined
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Панель "Explication" (задача "add an Explication panel to
                the student CE exercise rows") — під усім рядком (обидві
                колонки), а не всередині .delf-ce-questions-panel: саме
                тому стан відкриття живе тут (openRowId), а не в задачі,
                що лише ТРИГЕРИТЬ його через explicationToggle вище. */}
            {openRowId === row.group.id && renderExplicationPanel(row, explicationPanelId)}
          </div>
        );
      })}
    </div>
  );
}
