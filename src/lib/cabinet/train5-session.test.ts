// Немає тестового фреймворку в проєкті — той самий принцип, що
// word-training-session.test.ts. Запуск вручну:
// npx tsx src/lib/cabinet/train5-session.test.ts
import {
  buildTrain5Session,
  isTrain5Eligible,
  selectMistakeItems,
  summarizeTrain5Outcomes,
  TRAIN5_MAX_PER_TASK_PRIMARY,
  type Train5MistakeCandidate,
  type Train5Outcome,
  type Train5Question,
} from "./train5-session";
import type { SessionWord } from "./word-training-session";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL ${label}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

function seededRng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function words(n: number): SessionWord[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `w${i}`,
    word: `mot${i}`,
    translation: `word${i}`,
    partOfSpeech: null,
    contextFr: null,
    contextUk: null,
  }));
}

function mistakes(spec: { taskId: string; count: number; taskType?: Train5MistakeCandidate["taskType"] }[]): Train5MistakeCandidate[] {
  const out: Train5MistakeCandidate[] = [];
  for (const { taskId, count, taskType = "multiple_choice" } of spec) {
    for (let i = 0; i < count; i++) {
      out.push({ taskId, itemId: `${taskId}-item${i}`, taskType, sceneId: "scene-1" });
    }
  }
  return out;
}

function countByKind(questions: Train5Question[]): { word: number; mistake: number } {
  return {
    word: questions.filter((q) => q.kind === "word").length,
    mistake: questions.filter((q) => q.kind === "mistake").length,
  };
}

function maxRun(questions: Train5Question[]): number {
  let best = 0;
  let run = 0;
  let lastKind: string | null = null;
  for (const q of questions) {
    if (q.kind === lastKind) run++;
    else {
      lastKind = q.kind;
      run = 1;
    }
    best = Math.max(best, run);
  }
  return best;
}

// --- isTrain5Eligible --------------------------------------------------
assert(!isTrain5Eligible(0, 0), "isTrain5Eligible: 0/0 is not eligible");
assert(isTrain5Eligible(1, 0), "isTrain5Eligible: 1 weak word is eligible");
assert(isTrain5Eligible(0, 1), "isTrain5Eligible: 1 mistake is eligible");

// --- buildTrain5Session: quota table -----------------------------------
{
  const r = buildTrain5Session([], [], seededRng(1));
  assert(r.questions.length === 0, "0/0: empty plan");
  assert(r.wordCount === 0 && r.mistakeCount === 0, "0/0: counts zero");
}
{
  const r = buildTrain5Session(words(3), [], seededRng(1));
  assert(r.wordCount === 3 && r.mistakeCount === 0, "3 words/0 mistakes: 3+0");
  assert(r.questions.length === 3, "3 words/0 mistakes: total 3, no padding");
}
{
  const r = buildTrain5Session([], mistakes([{ taskId: "t1", count: 12 }]), seededRng(1));
  assert(r.wordCount === 0 && r.mistakeCount === 10, "0 words/12 mistakes: capped at 10");
  assert(r.questions.length === 10, "0 words/12 mistakes: total capped at 10");
}
{
  const r = buildTrain5Session(words(8), mistakes([{ taskId: "t1", count: 8 }]), seededRng(1));
  assert(r.wordCount === 5 && r.mistakeCount === 5, "8 words/8 mistakes: 5+5");
}
{
  const r = buildTrain5Session(words(2), mistakes([{ taskId: "t1", count: 20 }]), seededRng(1));
  assert(r.wordCount === 2 && r.mistakeCount === 8, "2 words/20 mistakes: 2+8");
}
{
  const r = buildTrain5Session(words(20), mistakes([{ taskId: "t1", count: 1 }]), seededRng(1));
  assert(r.wordCount === 9 && r.mistakeCount === 1, "20 words/1 mistake: 9+1");
}
{
  const r = buildTrain5Session(words(4), mistakes([{ taskId: "t1", count: 4 }]), seededRng(1));
  assert(r.wordCount === 4 && r.mistakeCount === 4, "4 words/4 mistakes: 4+4");
  assert(r.questions.length === 8, "4 words/4 mistakes: total 8, no padding");
}

// --- selectMistakeItems: max-2-per-task first pass ----------------------
{
  // Задача C має 6 помилок, A і B по 1 — перший прохід не бере з C більше
  // 2 (той самий ліміт, що round-robin капає), решту квоти (5) добирає
  // другий прохід з C без обмеження.
  const items = mistakes([
    { taskId: "A", count: 1 },
    { taskId: "B", count: 1 },
    { taskId: "C", count: 6 },
  ]);
  const selected = selectMistakeItems(items, 5, seededRng(7));
  const byTask = new Map<string, number>();
  for (const it of selected) byTask.set(it.taskId, (byTask.get(it.taskId) ?? 0) + 1);
  assert(selected.length === 5, "max-2-per-task: selects full quota (5)");
  assert((byTask.get("A") ?? 0) <= TRAIN5_MAX_PER_TASK_PRIMARY, "max-2-per-task: A within first-pass cap");
  assert((byTask.get("B") ?? 0) <= TRAIN5_MAX_PER_TASK_PRIMARY, "max-2-per-task: B within first-pass cap");
  assert((byTask.get("C") ?? 0) > TRAIN5_MAX_PER_TASK_PRIMARY, "max-2-per-task: C exceeds 2 via second-pass top-up");
}

// --- interleave: no more than 2 consecutive same kind -------------------
{
  const r = buildTrain5Session(words(5), mistakes([{ taskId: "t1", count: 5 }]), seededRng(3));
  assert(maxRun(r.questions) <= 2, "interleave: equal 5/5 split never runs 3+ in a row");
  const counts = countByKind(r.questions);
  assert(counts.word === 5 && counts.mistake === 5, "interleave: 5/5 split preserved through interleaving");
}

// --- determinism ---------------------------------------------------------
{
  const w = words(8);
  const m = mistakes([
    { taskId: "t1", count: 4 },
    { taskId: "t2", count: 4 },
  ]);
  const r1 = buildTrain5Session(w, m, seededRng(42));
  const r2 = buildTrain5Session(w, m, seededRng(42));
  assert(JSON.stringify(r1) === JSON.stringify(r2), "determinism: same seed gives identical plan");
}

// --- summarizeTrain5Outcomes ---------------------------------------------
{
  const outcomes: Train5Outcome[] = [
    { kind: "word", wordId: "w1", correct: true },
    { kind: "word", wordId: "w2", correct: false },
    { kind: "mistake", taskId: "t1", itemId: "0", correctFirstTry: true },
    { kind: "mistake", taskId: "t1", itemId: "1", correctFirstTry: false },
    { kind: "mistake", taskId: "t2", itemId: "0", correctFirstTry: null },
  ];
  const summary = summarizeTrain5Outcomes(outcomes);
  assert(summary.wordsCorrect === 1 && summary.wordsTotal === 2, "summarize: words 1/2");
  assert(summary.mistakesCorrected === 1 && summary.mistakesTotal === 3, "summarize: mistakes 1/3 (skip counted in total, not corrected)");
}
{
  const summary = summarizeTrain5Outcomes([]);
  assert(
    summary.wordsCorrect === 0 && summary.wordsTotal === 0 && summary.mistakesCorrected === 0 && summary.mistakesTotal === 0,
    "summarize: empty outcomes -> all zero"
  );
}

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll train5-session checks passed.");
}
