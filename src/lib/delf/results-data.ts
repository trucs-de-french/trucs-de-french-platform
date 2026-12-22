import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExamSection } from "./exam-structure";

// Дані для вкладки "Results" (/courses/[productId], Results-таб,
// delf-results-tab.tsx) — читає ЛИШЕ delf_exercise_attempts
// (0087_delf_exercise_attempts.sql) + delf_tests/task_groups/tasks для
// підрахунку "скільки юнітів взагалі є" на компетенцію. Жодного
// власного запису — суто читання.
//
// Компетенція тут — lowercase-секція ('co'|'ce'|'pe'|'po'), ТА САМА, що
// delf_exercise_attempts.section; ExamSection (CO/CE/PE/PO, exam-
// structure.ts) — лише для 25-очкового максимуму/назв у чипах/лейблах.
export type CompetenceCode = "co" | "ce" | "pe" | "po";
export const COMPETENCE_CODES: CompetenceCode[] = ["co", "ce", "pe", "po"];
export const COMPETENCE_TO_SECTION: Record<CompetenceCode, ExamSection> = {
  co: "CO",
  ce: "CE",
  pe: "PE",
  po: "PO",
};
export const POINTS_PER_COMPETENCE = 25;

export type LatestUnitAttempt = {
  section: CompetenceCode;
  unitKey: string;
  exerciseNumber: number;
  score: number;
  maxScore: number;
  mode: "training" | "exam";
  sessionId: string | null;
  createdAt: string;
};

// Рядок "units_per_competence" на один тест — скільки ОКРЕМИХ юнітів
// (document у Exercice 1 CE, вся вправа в Exercice 2/3 CE — тобто
// task_groups.id; те саме "один task_group/один top-level task = один
// юніт" для CO/PE/PO, де ще НЕМА власної "вправи"-кластеризації, на
// відміну від CE) реально існує для компетенції — потрібно, щоб знати,
// коли "УСІ юніти компетенції мають спробу" (а не просто "є хоч одна").
//
// CO/PE/PO: наразі НІКОЛИ не отримують рядків у delf_exercise_attempts
// (той самий коментар, що в 0087 — "CE — перший розділ, CO/PE/PO
// пізніше"), тож їхня компетенція ЗАВЖДИ покаже "—" на реальних даних
// сьогодні; рахуємо тут ЧЕСНО (реальна кількість юнітів секції), а не
// підробляємо нулем, щоб формула лишалась коректною, коли ці секції
// колись отримають власний запис спроб.
export async function getUnitCountsForTest(
  supabase: SupabaseClient,
  productId: string,
  kind: string,
  testNumber: number
): Promise<Record<CompetenceCode, number>> {
  const counts: Record<CompetenceCode, number> = { co: 0, ce: 0, pe: 0, po: 0 };

  const [{ data: groups }, { data: tasks }] = await Promise.all([
    supabase
      .from("task_groups")
      .select("id, delf_section")
      .eq("product_id", productId)
      .eq("delf_kind", kind)
      .eq("delf_test_number", testNumber)
      .returns<{ id: string; delf_section: string | null }[]>(),
    supabase
      .from("tasks")
      .select("id, delf_section, task_group_id")
      .eq("product_id", productId)
      .eq("delf_kind", kind)
      .eq("delf_test_number", testNumber)
      .is("task_group_id", null)
      .returns<{ id: string; delf_section: string | null; task_group_id: string | null }[]>(),
  ]);

  for (const g of groups ?? []) {
    const code = (g.delf_section ?? "").toLowerCase() as CompetenceCode;
    if (COMPETENCE_CODES.includes(code)) counts[code] += 1;
  }
  for (const t of tasks ?? []) {
    const code = (t.delf_section ?? "").toLowerCase() as CompetenceCode;
    if (COMPETENCE_CODES.includes(code)) counts[code] += 1;
  }
  return counts;
}

// Усі рядки (НЕ лише latest) одного тесту — потрібні і для "latest
// attempt of each unit" (Тести-в'ю), і для "previous score"/"кількість
// спроб" (Вправи-в'ю): обидва рахуються з ОДНОГО й того самого набору,
// лише по-різному згорнутого.
export async function getAllUnitAttemptsForTest(
  supabase: SupabaseClient,
  userId: string,
  productId: string,
  kind: string,
  testNumber: number
): Promise<LatestUnitAttempt[]> {
  const { data } = await supabase
    .from("delf_exercise_attempts")
    .select("section, unit_key, exercise_number, score, max_score, mode, session_id, created_at")
    .eq("user_id", userId)
    .eq("product_id", productId)
    .eq("kind", kind)
    .eq("test_number", testNumber)
    .order("created_at", { ascending: false })
    .returns<
      {
        section: string;
        unit_key: string;
        exercise_number: number;
        score: number;
        max_score: number;
        mode: string;
        session_id: string | null;
        created_at: string;
      }[]
    >();

  return (data ?? []).map((r) => ({
    section: r.section as CompetenceCode,
    unitKey: r.unit_key,
    exerciseNumber: r.exercise_number,
    score: r.score,
    maxScore: r.max_score,
    mode: r.mode as "training" | "exam",
    sessionId: r.session_id,
    createdAt: r.created_at,
  }));
}

// latest по (section, unitKey) — рядки вже created_at desc (виклик-сайт
// гарантує той самий порядок, що getAllUnitAttemptsForTest), тому
// ПЕРШЕ входження кожного ключа і є "latest attempt of each unit".
export function latestByUnit(attempts: LatestUnitAttempt[]): LatestUnitAttempt[] {
  const seen = new Set<string>();
  const result: LatestUnitAttempt[] = [];
  for (const a of attempts) {
    const key = `${a.section}:${a.unitKey}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(a);
  }
  return result;
}

export type CompetenceScore = { score: number; max: number } | null;

export type TestResultSummary = {
  kind: string;
  testNumber: number;
  competences: Record<CompetenceCode, CompetenceScore>;
  totalScore: number | null;
  totalMax: number;
  status: "passed" | "failed" | "in_progress";
  isExamComplete: boolean;
};

// "status: passed = all four competences complete, total at least 50
// of 100 and each at least 5 of 25; failed = all four complete
// otherwise; else in progress" — п.2 задачі, буквально.
//
// "an extra 'Examen' tag only when the whole test was completed in
// exam mode within one session_id" — isExamComplete: УСІ latest-юніти
// УСІХ 4 компетенцій (не лише тих, що мають контент) існують, усі
// mode==='exam', усі з ОДНИМ тим самим session_id (не null).
export function summarizeTest(
  kind: string,
  testNumber: number,
  unitCounts: Record<CompetenceCode, number>,
  latestAttempts: LatestUnitAttempt[]
): TestResultSummary {
  const byCompetence = new Map<CompetenceCode, LatestUnitAttempt[]>();
  for (const code of COMPETENCE_CODES) byCompetence.set(code, []);
  for (const a of latestAttempts) byCompetence.get(a.section)?.push(a);

  const competences: Record<CompetenceCode, CompetenceScore> = { co: null, ce: null, pe: null, po: null };
  for (const code of COMPETENCE_CODES) {
    const totalUnits = unitCounts[code];
    const attemptsForCompetence = byCompetence.get(code) ?? [];
    if (totalUnits > 0 && attemptsForCompetence.length >= totalUnits) {
      const score = attemptsForCompetence.reduce((sum, a) => sum + a.score, 0);
      competences[code] = { score, max: POINTS_PER_COMPETENCE };
    }
  }

  const allComplete = COMPETENCE_CODES.every((code) => competences[code] !== null);
  const totalScore = allComplete
    ? COMPETENCE_CODES.reduce((sum, code) => sum + (competences[code]?.score ?? 0), 0)
    : null;

  let status: TestResultSummary["status"] = "in_progress";
  if (allComplete && totalScore !== null) {
    const eachAtLeastFive = COMPETENCE_CODES.every((code) => (competences[code]?.score ?? 0) >= 5);
    status = totalScore >= 50 && eachAtLeastFive ? "passed" : "failed";
  }

  const sessionIds = new Set(latestAttempts.map((a) => a.sessionId).filter((id): id is string => !!id));
  const isExamComplete =
    allComplete &&
    sessionIds.size === 1 &&
    latestAttempts.length > 0 &&
    latestAttempts.every((a) => a.mode === "exam" && a.sessionId === [...sessionIds][0]);

  return {
    kind,
    testNumber,
    competences,
    totalScore,
    totalMax: POINTS_PER_COMPETENCE * COMPETENCE_CODES.length,
    status,
    isExamComplete,
  };
}
