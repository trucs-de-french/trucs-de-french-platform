import { createClient } from "@/lib/supabase/server";
import { DelfResultsSwitch } from "./delf-results-switch";
import { DelfRecommendations } from "./delf-recommendations";
import {
  COMPETENCE_CODES,
  getAllUnitAttemptsForTest,
  getUnitCountsForTest,
  latestByUnit,
  summarizeTest,
  type CompetenceCode,
  type LatestUnitAttempt,
} from "@/lib/delf/results-data";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { ExerciseRow, TestRow } from "./delf-results-types";

// Вкладка "Results" (/courses/[productId], Results-таб, page.tsx) —
// ДОСІ рендерила ЛИШЕ <DelfRecommendations> (список помилок PE за
// категоріями граматики/лексики, delf-recommendations.tsx) — задача
// "build the DELF Results tab" додає ПЕРЕД ним два великих switch-
// картки "Тести"/"Вправи" (п.2 задачі), DelfRecommendations лишається
// НИЖЧЕ, під власним заголовком — НЕ видалена/замінена.
//
// "If the table does not exist yet, the test page must keep working
// as today" — той самий принцип, що delf-attempt-actions.ts: будь-яка
// помилка запиту delf_exercise_attempts тут просто дає ПОРОЖНІЙ
// список "started tests" (не кидає, не ламає сторінку) — Results-таб
// у цьому разі показує лише порожній стан + DelfRecommendations, як і
// сьогодні до цієї задачі.
export async function DelfResultsTab({ productId, lang }: { productId: string; lang: UiLang }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="delf-course-panel">
        <DelfRecommendations productId={productId} lang={lang} />
      </div>
    );
  }

  const { data: publishedTests } = await supabase
    .from("delf_tests")
    .select("kind, test_number")
    .eq("product_id", productId)
    .eq("is_published", true)
    .returns<{ kind: string; test_number: number }[]>();
  const publishedCount = (publishedTests ?? []).length;

  // "has started" — щонайменше один рядок у delf_exercise_attempts для
  // (kind, test_number); помилка (зокрема "таблиці ще нема") -> порожньо.
  const { data: startedRows } = await supabase
    .from("delf_exercise_attempts")
    .select("kind, test_number")
    .eq("user_id", user.id)
    .eq("product_id", productId)
    .returns<{ kind: string; test_number: number }[]>();

  const started = new Map<string, { kind: string; testNumber: number }>();
  for (const r of startedRows ?? []) {
    started.set(`${r.kind}:${r.test_number}`, { kind: r.kind, testNumber: r.test_number });
  }

  const testRows: TestRow[] = [];
  const exerciseRowsByTest = new Map<string, Record<CompetenceCode, ExerciseRow[]>>();
  const allAttemptsByTest = new Map<string, LatestUnitAttempt[]>();

  for (const { kind, testNumber } of started.values()) {
    const [unitCounts, allAttempts] = await Promise.all([
      getUnitCountsForTest(supabase, productId, kind, testNumber),
      getAllUnitAttemptsForTest(supabase, user.id, productId, kind, testNumber),
    ]);
    const latest = latestByUnit(allAttempts);
    const summary = summarizeTest(kind, testNumber, unitCounts, latest);

    const key = `${kind}:${testNumber}`;
    allAttemptsByTest.set(key, allAttempts);

    const titleKey = kind === "examen_blanc" ? "delf.results.examBlancTitle" : "delf.results.testTitle";
    testRows.push({
      kind,
      testNumber,
      title: t(lang, titleKey, { n: testNumber }),
      competences: summary.competences,
      totalScore: summary.totalScore,
      totalMax: summary.totalMax,
      status: summary.status,
      isExamComplete: summary.isExamComplete,
    });

    exerciseRowsByTest.set(key, computeExerciseRowsByCompetence(allAttempts, productId, testNumber));
  }

  testRows.sort((a, b) => a.testNumber - b.testNumber);

  return (
    <div className="delf-course-panel">
      <DelfResultsSwitch
        lang={lang}
        publishedCount={publishedCount}
        testRows={testRows}
        exerciseRowsByTest={Object.fromEntries(exerciseRowsByTest)}
      />
      <div className="delf-results-recommendations">
        <h2 className="delf-results-section-heading">{t(lang, "delf.results.recommendationsHeading")}</h2>
        <DelfRecommendations productId={productId} lang={lang} />
      </div>
    </div>
  );
}

// "one row per exercise ... For Exercise 1 sum its documents" (п. Вправи
// задачі) — групує ПОВНИЙ список спроб тесту (не лише latest) спершу за
// exerciseNumber, усередині — за unitKey (документом): перший елемент
// кожного unitKey-масиву (allAttempts уже created_at desc) — latest,
// другий (якщо є) — "previous". Юніт лише з ОДНОЮ спробою не додає
// нічого в previousScore (0) — "раніше" немає сенсу показувати для
// щойно вперше пройденого документа.
function computeExerciseRowsByCompetence(
  allAttempts: LatestUnitAttempt[],
  productId: string,
  testNumber: number
): Record<CompetenceCode, ExerciseRow[]> {
  const byCompetence: Record<CompetenceCode, ExerciseRow[]> = { co: [], ce: [], pe: [], po: [] };
  for (const code of COMPETENCE_CODES) {
    const forCompetence = allAttempts.filter((a) => a.section === code);
    const byExercise = new Map<number, LatestUnitAttempt[]>();
    for (const a of forCompetence) {
      const arr = byExercise.get(a.exerciseNumber) ?? [];
      arr.push(a);
      byExercise.set(a.exerciseNumber, arr);
    }
    const rows: ExerciseRow[] = [];
    for (const [exerciseNumber, attempts] of byExercise) {
      const byUnit = new Map<string, LatestUnitAttempt[]>();
      for (const a of attempts) {
        const arr = byUnit.get(a.unitKey) ?? [];
        arr.push(a);
        byUnit.set(a.unitKey, arr);
      }
      let latestScore = 0;
      let latestMax = 0;
      let previousScore = 0;
      let hasPrevious = false;
      let attemptsCount = 0;
      for (const unitAttempts of byUnit.values()) {
        attemptsCount += unitAttempts.length;
        latestScore += unitAttempts[0].score;
        latestMax += unitAttempts[0].maxScore;
        if (unitAttempts.length >= 2) {
          hasPrevious = true;
          previousScore += unitAttempts[1].score;
        }
      }
      rows.push({
        exerciseNumber,
        attemptsCount,
        latestScore,
        latestMax,
        previousScore: hasPrevious && previousScore !== latestScore ? previousScore : null,
        // "'Переглянути' opens the test page at that exercise with the
        // latest attempt restored" — відновлення вже автоматичне
        // (Entraînement, delf-test-tasks.tsx/delf-ce-block.tsx, задача
        // PART 1 п.3); точний якір на саму вправу тут СВІДОМО не
        // рахується (вимагав би повторного parseCeBlockText/
        // groupCeExercises лише заради одного якоря) — лінк веде на
        // сторінку тесту без скрол-прицілу.
        href: `/courses/${productId}/tests/${testNumber}`,
      });
    }
    rows.sort((a, b) => a.exerciseNumber - b.exerciseNumber);
    byCompetence[code] = rows;
  }
  return byCompetence;
}
