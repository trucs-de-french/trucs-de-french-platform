"use server";

import { createClient } from "@/lib/supabase/server";
import { gradeAnswer } from "@/lib/exercises/grade";
import { isGradableTaskType } from "@/lib/exercises/gradable-types";

// Серверна дія "store DELF exercise attempts" (п.2) — ОДИН рядок у
// delf_exercise_attempts (0087_delf_exercise_attempts.sql) на КОЖЕН
// "Vérifier" юніта (документа в Exercice 1, усієї вправи в Exercice 2/3),
// не на кожну окрему задачу — delf-ce-block.tsx викликає це з того
// самого місця, де вже оновлює checkedTaskIds/taskResults (onResult),
// передаючи ВСІ відомі йому наразі сирі answer юніта. НІЧОГО не пише в
// progress/mistakes/activity_log/achievements — те й далі робить лише
// /api/exercises/check -> recordTaskAttempt (route.ts), без змін, "no
// double saving".
//
// score/max_score рахуються ТУТ, через gradeAnswer на СИРИХ answer (не
// довіряємо жодному клієнтському числу) — той самий виклик, що вже
// робить /api/exercises/check для одної задачі, тут лише просумований
// по всіх задачах юніта. Задача без власного запису в `tasks` (чужий
// productId чи вже видалена) просто пропускається — рахуємо з того, що
// реально є.
//
// "If the table does not exist yet, the test page must keep working as
// today" (п.2) — міграція 0087 НЕ застосована користувачем автоматично:
// insert у неіснуючу таблицю повертає Postgres-помилку 42P01
// (undefined_table), яку тут ковтаємо мовчки (best-effort, як і
// placement_attempts/logPlacementAttempt), щоб жодна зі сторінок цього
// репо не впала через відсутню таблицю.
export type DelfUnitAttemptInput = {
  productId: string;
  kind: string;
  testNumber: number;
  section: "co" | "ce" | "pe" | "po";
  exerciseNumber: number;
  unitKey: string;
  mode: "training" | "exam";
  sessionId?: string | null;
  tasks: { taskId: string; answer: unknown }[];
};

export async function recordDelfUnitAttempt(input: DelfUnitAttemptInput): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  if (input.tasks.length === 0) return { ok: false };

  const taskIds = input.tasks.map((t) => t.taskId);
  const { data: taskRows } = await supabase
    .from("tasks")
    .select("id, type, config, product_id")
    .in("id", taskIds);

  let score = 0;
  let maxScore = 0;
  const answers: Record<string, unknown> = {};

  for (const { taskId, answer } of input.tasks) {
    const task = taskRows?.find((t) => t.id === taskId && t.product_id === input.productId);
    if (!task || !isGradableTaskType(task.type)) continue;
    const result = gradeAnswer(task.type, (task.config ?? {}) as Record<string, unknown>, answer);
    score += result.pointsEarned ?? 0;
    maxScore += result.totalPointsPossible ?? result.pointsPossible ?? 0;
    answers[taskId] = answer;
  }

  const { error } = await supabase.from("delf_exercise_attempts").insert({
    user_id: user.id,
    product_id: input.productId,
    kind: input.kind,
    test_number: input.testNumber,
    section: input.section,
    exercise_number: input.exerciseNumber,
    unit_key: input.unitKey,
    mode: input.mode,
    session_id: input.sessionId ?? null,
    score,
    max_score: maxScore,
    answers,
  });

  if (error) {
    if (error.code === "42P01") return { ok: false };
    console.error("delf_exercise_attempts insert failed:", error);
    return { ok: false };
  }

  return { ok: true };
}

// Серверна дія "make Refaire survive a page reload" — ОДИН рядок у
// delf_exercise_resets (0089_delf_exercise_resets.sql) НА КОЖЕН
// скинутий unit_key: пер-задачний "Refaire" (checkbox-grid.tsx
// retryToggle) і спільний verify-block "Refaire" (RetryPill
// scope="exercise") викликають це РІВНО раз, кожен зі своїм unit_key
// (clearRowState, delf-ce-block.tsx); "Refaire le test" (delf-section-
// tabs.tsx, resetAllSignal) викликає це для КОЖНОГО з власних rows
// картки — разом усі картки покривають "усі CE unit_key цього тесту"
// без потреби в окремому "скинути все" API. НІЧОГО не чіпає
// delf_exercise_attempts (append-only, задача прямо каже "past rows
// are never updated or deleted") — цей запис лише МАРКЕР "ігноруй
// attempts ЦЬОГО unit_key до (і включно з) цього моменту" для
// restore-запиту (delf-test-tasks.tsx).
//
// "If the table does not exist yet or the insert fails, the page must
// still work and the in-session reset still happens" — той самий
// принцип/код 42P01, що recordDelfUnitAttempt вище; виклик-сайти не
// await'ують і не перевіряють { ok } (fire-and-forget, той самий
// підхід, що recordUnitAttempt у delf-ce-block.tsx) — жоден реальний
// скид стану в React НЕ залежить від успіху цього запиту.
export type DelfUnitResetInput = {
  productId: string;
  kind: string;
  testNumber: number;
  section: "co" | "ce" | "pe" | "po";
  exerciseNumber: number;
  unitKey: string;
};

export async function recordDelfUnitReset(input: DelfUnitResetInput): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase.from("delf_exercise_resets").insert({
    user_id: user.id,
    product_id: input.productId,
    kind: input.kind,
    test_number: input.testNumber,
    section: input.section,
    exercise_number: input.exerciseNumber,
    unit_key: input.unitKey,
  });

  if (error) {
    if (error.code === "42P01") return { ok: false };
    console.error("delf_exercise_resets insert failed:", error);
    return { ok: false };
  }

  return { ok: true };
}
