// Немає тестового фреймворку в проєкті — той самий принцип, що
// word-training-session.test.ts. Запуск вручну:
// npx tsx src/lib/cabinet/train5-session.test.ts
import {
  buildTrain5SaveResults,
  buildTrain5Session,
  dedupeMistakeCandidates,
  isTrain5Eligible,
  selectAddableMistakeWords,
  selectMistakeWords,
  TRAIN5_MAX_PER_TASK_PRIMARY,
  type Train5MistakeWordCandidate,
  type Train5Word,
} from "./train5-session";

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

const ALPHA = "abcdefghijklmnopqrstuvwxyz";
// 4-літерне слово "mot"+літера — завжди 4-14 літер (unscramble/
// lettersMissing eligible), без пробілу/апострофа/дефіса, унікальне для
// i<26 (достатньо для будь-якого тестового сценарію нижче).
function wordAt(i: number): string {
  return "mot" + ALPHA[i % 26];
}

// errAt — ОКРЕМИЙ префікс (не "mot"+i%26, щоб жодна комбінація i/j не
// давала той самий рядок, що wordAt(j) при i%26===j%26 — саме так
// колись випадково зіткнулись "mota"(weak i=0) і те, що мало бути
// "mistake"-словом на offset 1000, бо 1000%26===0%26) — mistakeWord
// нижче завжди errAt, НІКОЛИ не збігається з wordAt навмисно.
function errAt(i: number): string {
  return "err" + ALPHA[i % 26];
}

// weakWord — завжди з перекладом+контекстом (eligible для БУДЬ-ЯКОГО з
// 5 train5-типів, лише коли пул достатньо великий для 3 дистракторів
// choice/reverseChoice).
function weakWord(i: number, overrides: Partial<Train5Word> = {}): Train5Word {
  const w = wordAt(i);
  return {
    key: w,
    fr: w,
    translation: `word${i}`,
    pos: "nom",
    contextFr: `J'aime ${w} beaucoup.`,
    savedWordId: `sw${i}`,
    source: "saved",
    ...overrides,
  };
}

function mistakeWord(
  taskId: string,
  i: number,
  overrides: Partial<Train5MistakeWordCandidate> = {}
): Train5MistakeWordCandidate {
  const w = errAt(i);
  return {
    key: w,
    fr: w,
    translation: `errword${i}`,
    pos: "nom",
    contextFr: `Il regarde ${w} chaque jour.`,
    savedWordId: null,
    source: "mistake",
    taskId,
    ...overrides,
  };
}

function weakWords(n: number): Train5Word[] {
  return Array.from({ length: n }, (_, i) => weakWord(i));
}

function mistakeWords(spec: { taskId: string; count: number }[]): Train5MistakeWordCandidate[] {
  const out: Train5MistakeWordCandidate[] = [];
  let i = 0;
  for (const { taskId, count } of spec) {
    for (let k = 0; k < count; k++) out.push(mistakeWord(taskId, i++));
  }
  return out;
}

function countBySource(questions: { word: Train5Word }[]): { saved: number; mistake: number } {
  return {
    saved: questions.filter((q) => q.word.source === "saved").length,
    mistake: questions.filter((q) => q.word.source === "mistake").length,
  };
}

function maxRun(questions: { question: { type: string } }[]): number {
  let best = 0;
  let run = 0;
  let lastType: string | null = null;
  for (const q of questions) {
    if (q.question.type === lastType) run++;
    else {
      lastType = q.question.type;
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
  assert(r.wordCount === 0, "0/0: wordCount zero");
}
{
  const r = buildTrain5Session(weakWords(3), [], seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 3 && counts.mistake === 0, "3 weak/0 mistakes: 3+0");
  assert(r.questions.length === 3, "3 weak/0 mistakes: total 3, no padding");
}
{
  const r = buildTrain5Session([], mistakeWords([{ taskId: "t1", count: 12 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 0 && counts.mistake === 10, "0 weak/12 mistakes: capped at 10");
  assert(r.questions.length === 10, "0 weak/12 mistakes: total capped at 10");
}
{
  const r = buildTrain5Session(weakWords(8), mistakeWords([{ taskId: "t1", count: 8 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 5 && counts.mistake === 5, "8 weak/8 mistakes: 5+5");
}
{
  const r = buildTrain5Session(weakWords(2), mistakeWords([{ taskId: "t1", count: 20 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 2 && counts.mistake === 8, "2 weak/20 mistakes: 2+8");
}
{
  const r = buildTrain5Session(weakWords(20), mistakeWords([{ taskId: "t1", count: 1 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 9 && counts.mistake === 1, "20 weak/1 mistake: 9+1");
}
{
  const r = buildTrain5Session(weakWords(4), mistakeWords([{ taskId: "t1", count: 4 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 4 && counts.mistake === 4, "4 weak/4 mistakes: 4+4");
  assert(r.questions.length === 8, "4 weak/4 mistakes: total 8, no padding");
}

// --- selectMistakeWords: max-2-per-task first pass ----------------------
{
  const candidates = mistakeWords([
    { taskId: "A", count: 1 },
    { taskId: "B", count: 1 },
    { taskId: "C", count: 6 },
  ]);
  const selected = selectMistakeWords(candidates, 5, seededRng(7));
  const byTask = new Map<string, number>();
  for (const c of selected) byTask.set(c.taskId, (byTask.get(c.taskId) ?? 0) + 1);
  assert(selected.length === 5, "max-2-per-task: selects full quota (5)");
  assert((byTask.get("A") ?? 0) <= TRAIN5_MAX_PER_TASK_PRIMARY, "max-2-per-task: A within first-pass cap");
  assert((byTask.get("B") ?? 0) <= TRAIN5_MAX_PER_TASK_PRIMARY, "max-2-per-task: B within first-pass cap");
  assert((byTask.get("C") ?? 0) > TRAIN5_MAX_PER_TASK_PRIMARY, "max-2-per-task: C exceeds 2 via second-pass top-up");
}

// --- dedupeMistakeCandidates: no duplicates between sources -------------
{
  // Те саме слово (той самий key) і слабке, і mistake — mistake-версія
  // відкидається, не з'являється в сесії ДРУГИЙ раз.
  const shared = wordAt(0);
  const weak = [weakWord(0)]; // key === shared
  const mistakeShared: Train5MistakeWordCandidate = {
    key: shared,
    fr: shared,
    translation: "dup",
    pos: "nom",
    contextFr: null,
    savedWordId: null,
    source: "mistake",
    taskId: "tDup",
  };
  const mistakeOther = mistakeWord("tOther", 1);
  const deduped = dedupeMistakeCandidates(weak, [mistakeShared, mistakeOther]);
  assert(deduped.length === 1 && deduped[0].key === mistakeOther.key, "dedupeMistakeCandidates: drops the mistake candidate sharing a key with a weak word");

  const r = buildTrain5Session(weak, [mistakeShared, mistakeOther], seededRng(1));
  const keys = r.questions.map((q) => q.word.key);
  assert(new Set(keys).size === keys.length, "buildTrain5Session: no word key appears twice in the final session");
  assert(r.questions.length === 2, "buildTrain5Session: deduped mistake candidate still leaves room for the other one (1 weak + 1 mistake)");
}

// --- interleave/declump: no more than 2 consecutive same type ----------
{
  const r = buildTrain5Session(weakWords(10), [], seededRng(3));
  assert(maxRun(r.questions) <= 2, "declump: never more than 2 of the same question type in a row (10 weak words, all 5 types eligible)");
}

// --- type balancing: with enough eligible words, several types appear --
{
  const r = buildTrain5Session(weakWords(10), [], seededRng(5));
  const types = new Set(r.questions.map((q) => q.question.type));
  assert(types.size > 1, "type balancing: more than one question type appears across a fully-eligible 10-word session");
}

// --- words without translation: still eligible via unscramble/lettersMissing/gap, never choice/reverseChoice ---
{
  const noTranslation: Train5Word[] = [
    weakWord(0, { translation: null }),
    weakWord(1, { translation: null }),
    weakWord(2, { translation: null }),
  ];
  const r = buildTrain5Session(noTranslation, [], seededRng(9));
  assert(r.questions.length === 3, "no translation: all 3 words still produce a question (unscramble/lettersMissing/gap all work without translation)");
  assert(
    r.questions.every((q) => q.question.type !== "choice" && q.question.type !== "reverseChoice"),
    "no translation: never assigned to choice/reverseChoice (both require a translation)"
  );
}

// --- words without context: still eligible via unscramble/lettersMissing/choice/reverseChoice, never gap ---
{
  const noContext: Train5Word[] = [
    weakWord(0, { contextFr: null }),
    weakWord(1, { contextFr: null }),
    weakWord(2, { contextFr: null }),
  ];
  const r = buildTrain5Session(noContext, [], seededRng(13));
  assert(r.questions.length === 3, "no context: all 3 words still produce a question (unscramble/lettersMissing/choice/reverseChoice all work without context)");
  assert(
    r.questions.every((q) => q.question.type !== "gap"),
    "no context: never assigned to gap (requires contextFr containing the word)"
  );
}

// --- determinism ---------------------------------------------------------
{
  const w = weakWords(8);
  const m = mistakeWords([
    { taskId: "t1", count: 4 },
    { taskId: "t2", count: 4 },
  ]);
  const r1 = buildTrain5Session(w, m, seededRng(42));
  const r2 = buildTrain5Session(w, m, seededRng(42));
  assert(JSON.stringify(r1) === JSON.stringify(r2), "determinism: same seed gives identical plan");
}

// --- selectAddableMistakeWords (крок 4: "Додати до словника") ----------
{
  const savedAlready: Train5Word = { ...weakWord(0), source: "mistake", savedWordId: "sw-already" };
  const noTranslation: Train5Word = mistakeWord("t1", 1, { translation: null });
  const blankTranslation: Train5Word = mistakeWord("t1", 2, { translation: "   " });
  const addable1 = mistakeWord("t1", 3);
  const addable1Dup = mistakeWord("t2", 3); // той самий key (errAt(3)), інша задача
  const addable2 = mistakeWord("t1", 4);

  const result = selectAddableMistakeWords([
    savedAlready,
    noTranslation,
    blankTranslation,
    addable1,
    addable1Dup,
    addable2,
  ]);
  const keys = result.map((w) => w.key);
  assert(!keys.includes(savedAlready.key), "selectAddableMistakeWords: excludes a word that already has savedWordId");
  assert(!keys.includes(noTranslation.key), "selectAddableMistakeWords: excludes a word with no translation");
  assert(!keys.includes(blankTranslation.key), "selectAddableMistakeWords: excludes a word with a blank translation");
  assert(keys.includes(addable1.key) && keys.includes(addable2.key), "selectAddableMistakeWords: includes mistake words with a translation and no savedWordId");
  assert(
    result.filter((w) => w.key === addable1.key).length === 1,
    "selectAddableMistakeWords: dedupes by key even across different tasks"
  );
  assert(
    result.find((w) => w.key === addable1.key)!.translation === addable1.translation!.trim(),
    "selectAddableMistakeWords: translation is trimmed"
  );

  assert(selectAddableMistakeWords([]).length === 0, "selectAddableMistakeWords: empty input -> empty output");
  assert(
    selectAddableMistakeWords([weakWord(5)]).length === 0,
    "selectAddableMistakeWords: a saved (non-mistake) word is never offered"
  );
}

// --- buildTrain5SaveResults (крок 4-фікс "SAVE FAILS") ------------------
{
  const saved1: Train5Word = weakWord(10);
  const saved2: Train5Word = weakWord(11);
  const mistakeNoSave: Train5Word = { ...mistakeWord("t1", 20), savedWordId: null };
  const mistakeMatched: Train5Word = { ...mistakeWord("t1", 21), savedWordId: "saved-mistake-id" };

  const out = buildTrain5SaveResults([
    { word: saved1, correct: true },
    { word: mistakeNoSave, correct: false },
    { word: saved2, correct: false },
    { word: mistakeMatched, correct: true },
  ]);
  assert(out.length === 3, "buildTrain5SaveResults: drops the mistake word with no savedWordId, keeps the rest");
  assert(
    out.every((r) => r.savedWordId !== null && r.savedWordId !== ""),
    "buildTrain5SaveResults: every entry has a real, non-empty savedWordId"
  );
  assert(
    out.find((r) => r.savedWordId === saved1.savedWordId)!.correct === true &&
      out.find((r) => r.savedWordId === saved2.savedWordId)!.correct === false &&
      out.find((r) => r.savedWordId === mistakeMatched.savedWordId)!.correct === true,
    "buildTrain5SaveResults: correctness is preserved per word"
  );

  assert(buildTrain5SaveResults([]).length === 0, "buildTrain5SaveResults: empty input -> empty output");
  assert(
    buildTrain5SaveResults([{ word: mistakeNoSave, correct: true }]).length === 0,
    "buildTrain5SaveResults: all-mistake-no-save input -> empty output (caller must then skip the server call entirely)"
  );

  // Дедуп за savedWordId (keep-first) — те саме слово "двічі" в одній
  // сесії (той самий saved_word_id, навіть якщо кореспондує різним
  // Train5Word-об'єктам/типам питань) не повинно потрапити в payload
  // двічі: другий запис зіпсував би весь upsert-батч на сервері.
  const sameSavedWordTwiceFirstWrong = { ...saved1 };
  const sameSavedWordTwiceSecondRight: Train5Word = { ...saved1 }; // той самий savedWordId
  const dedupOut = buildTrain5SaveResults([
    { word: sameSavedWordTwiceFirstWrong, correct: false },
    { word: sameSavedWordTwiceSecondRight, correct: true },
  ]);
  assert(dedupOut.length === 1, "buildTrain5SaveResults: dedupes by savedWordId even across two different question entries");
  assert(dedupOut[0].correct === false, "buildTrain5SaveResults: keep-first on a savedWordId duplicate");
}

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll train5-session checks passed.");
}
