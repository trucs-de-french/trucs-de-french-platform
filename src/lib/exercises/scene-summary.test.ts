// Немає тестового фреймворку в проєкті (package.json) — простий assert-
// скрипт, той самий принцип, що format-reveal-answer.test.ts.
// Запуск вручну: npx tsx src/lib/exercises/scene-summary.test.ts
import { pointsToNextVerdict, buildSceneSummary, BILAN_VERDICT_THRESHOLDS } from "./scene-summary";
import type { SceneSummaryTaskInput } from "./scene-summary";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL: ${label}`);
  }
}

// Задане в задачі контрольне значення: earned 124, possible 282.5 -> 16.
{
  const result = pointsToNextVerdict(124, 282.5);
  assert(result !== null, "124/282.5 gives a hint");
  assert(result?.points === 16, `124/282.5 -> 16, got ${result?.points}`);
  assert(result?.labelNoBang === "Bien", `124/282.5 -> label "Bien", got "${result?.labelNoBang}"`);
}

// Верхній вердикт (>=90%) — підказки нема.
{
  assert(pointsToNextVerdict(90, 100) === null, "90/100 (exactly 90%) has no hint");
  assert(pointsToNextVerdict(100, 100) === null, "100/100 has no hint");
  assert(pointsToNextVerdict(95, 100) === null, "95/100 has no hint");
}

// Межі порогів — percent РІВНО на межі вже належить ВИЩОМУ вердикту
// (bilanVerdict: percent>=min переможе), тож ціль — наступний поріг ЩЕ
// вище, не той самий.
{
  // percent=50 (рівно "Bien") -> ціль "Très bien !" (70), без "!".
  const atBien = pointsToNextVerdict(50, 100);
  assert(atBien !== null, "50/100 has a hint (not yet Très bien)");
  assert(atBien?.labelNoBang === "Très bien", `50/100 -> "Très bien", got "${atBien?.labelNoBang}"`);
  // earned=50,possible=100: percent=50 -> next min=70 -> needed=(69.5/100)*100=69.5 -> points=69.5-50=19.5 (вже кратне 0.5).
  assert(atBien?.points === 19.5, `50/100 -> 19.5, got ${atBien?.points}`);

  // percent=70 (рівно "Très bien") -> ціль "Excellent !" (90), без "!".
  const atTresBien = pointsToNextVerdict(70, 100);
  assert(atTresBien?.labelNoBang === "Excellent", `70/100 -> "Excellent", got "${atTresBien?.labelNoBang}"`);
  assert(atTresBien?.points === 19.5, `70/100 -> 19.5, got ${atTresBien?.points}`);

  // percent=49 (нижче "Bien") -> теж ціль "Bien" (50).
  const belowBien = pointsToNextVerdict(49, 100);
  assert(belowBien?.labelNoBang === "Bien", `49/100 -> "Bien", got "${belowBien?.labelNoBang}"`);
  // needed=(49.5/100)*100=49.5, earned=49 -> points=0.5.
  assert(belowBien?.points === 0.5, `49/100 -> 0.5, got ${belowBien?.points}`);

  // percent=0 (нижче "À retravailler", немає нижчого порогу) -> ціль "Bien".
  const zero = pointsToNextVerdict(0, 100);
  assert(zero?.labelNoBang === "Bien", `0/100 -> "Bien", got "${zero?.labelNoBang}"`);
}

// possible<=0 — немає сенсу, null.
assert(pointsToNextVerdict(0, 0) === null, "0/0 has no hint");

// Результат завжди кратний 0.5 (половинка балів — найменша одиниця).
{
  for (const [earned, possible] of [
    [1, 7],
    [3.5, 11],
    [17, 282.5],
    [0.5, 3],
  ] as const) {
    const r = pointsToNextVerdict(earned, possible);
    if (r) {
      assert(Number.isInteger(r.points * 2), `${earned}/${possible} -> ${r.points} is a multiple of 0.5`);
      assert(r.points > 0, `${earned}/${possible} -> ${r.points} is positive`);
    }
  }
}

// Жоден label порогу не лишився без обробки "без !" (сам масив порогів не
// зламаний випадково під час редизайну).
assert(BILAN_VERDICT_THRESHOLDS.length === 4, "4 thresholds");

// Задача-фікс "16 проти 16,5" — МЕХАНІЗМ бага: computeTaskBest's fallback
// (best_score/score — ЦІЛИЙ відсоток, помножений назад на pointsPossible)
// дає довільний дробовий хвіст для завдань, чий pointsPossible не ділиться
// рівно (напр. 282.5*0.44=124.3 чи будь-яке pointsPossible, не кратне 4,
// з непарним percent) — показаний earned ("124", formatScoreLocalized
// округлює до 0.5) і СИРА сума можуть розійтись. Нижче — те САМЕ
// розходження, що в репорті (сире 123.83 проти показаних 124), напряму на
// pointsToNextVerdict: до фіксу buildSceneSummary викликачі передавали
// сире значення (16,5); після фіксу вони отримують лише вже округлене
// summary.pointsEarned (124 -> 16) — обидва виклики тут навмисно
// документують ЦЮ різницю, не випадковість.
{
  const raw = pointsToNextVerdict(123.83, 282.5);
  assert(raw?.points === 16.5, `raw (unrounded) 123.83/282.5 -> 16.5 (the bug), got ${raw?.points}`);

  const rounded = pointsToNextVerdict(124, 282.5);
  assert(rounded?.points === 16, `rounded (displayed) 124/282.5 -> 16 (the fix), got ${rounded?.points}`);
}

// Задача-фікс, п.4 — buildSceneSummary сам округлює earned/possible до
// найближчих 0.5 РАЗ, а не лишає виклик-сайтам (pointsToNextVerdict,
// formatScoreLocalized) кожному округлювати ОКРЕМО (саме це раніше
// розходилось). true_false без block_progress (прогрес створено до
// міграції 0063, чи ще не рахувала найкращу спробу по блоках) бере
// bestPercent/100*pointsPossible — непарний pointsPossible (37) з
// непарним percent (55%) дає 20.35, якраз НЕ кратне 0.5: реальний кейс
// "дробовий earned", не вигаданий.
{
  const tasks: SceneSummaryTaskInput[] = [
    {
      taskId: "t1",
      taskType: "true_false",
      config: { statements: [{ statement: "x", isTrue: true, points: 37 }] },
      progress: { score: null, bestScore: 55, blockProgress: null },
    },
  ];
  const summary = buildSceneSummary(tasks);
  assert(summary !== null, "fractional-earned task still produces a summary");
  assert(summary?.pointsPossible === 37, `pointsPossible stays 37, got ${summary?.pointsPossible}`);
  // roundToHalf(20.35) = Math.round(40.7)/2 = 41/2 = 20.5 — a clean half-point.
  assert(summary?.pointsEarned === 20.5, `fractional 20.35 rounds to 20.5, got ${summary?.pointsEarned}`);
  assert(Number.isInteger((summary?.pointsEarned ?? 0) * 2), "pointsEarned is always a multiple of 0.5");
  // percent computed from the ALREADY-rounded 20.5/37, not the raw 20.35/37
  // (round(100*20.5/37)=round(55.4)=55 — same result here, but computed
  // from the rounded value, consistent with what pointsToNextVerdict sees).
  assert(summary?.percent === 55, `percent from the rounded value, got ${summary?.percent}`);
}

if (failures > 0) {
  console.error(`${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("scene-summary.test.ts: all assertions passed");
}
