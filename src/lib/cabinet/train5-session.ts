// "Тренування 5 хв" — чиста (без DB/React) побудова змішаної сесії з
// двох джерел: слабкі слова студента (той самий SessionWord/Question/
// buildSession, що "Тренувати мої слова", word-training-session.ts —
// ПОВТОРНО ВИКОРИСТАНІ, не скопійовані) і відкриті елементи помилок із
// ДВОХ "слово-рівневих" типів завдань (letter_gaps/letter_rearrangement —
// один елемент = одне слово, той самий масштаб, що й слова-картки з
// першого джерела). Задача-відкат "mistake questions too big for 5 min" —
// попередня версія (commit 44a763e) брала 4 "легких" ТИПИ ЗАВДАНЬ
// (multiple_choice/fill_blank/true_false/word_choice), чия практика сама
// по собі flat, але САМЕ ЗАВДАННЯ лишається цілим реченням/абзацом з
// усім пулом слів — надто велике для 5-хвилинної сесії, навіть як "один
// елемент". letter_gaps/letter_rearrangement — ЄДИНІ типи, де один
// remainingItemId — рівно одне слово (letter_gaps: слово з пропущеними
// літерами; letter_rearrangement: слово-анаграма), без решти абзацу
// навколо. Окремий модуль (не розширення word-training-session.ts,
// owner report): форма питання з помилки (taskId+itemId+taskType) не
// SessionWord і не перевіряється клієнт-пуро, як cards/choice/unscramble/
// gap — розширення спільного switch/типу там зламало б його контракт
// "без DB/без мережі" (reveal/перевірка помилки йде через /api/exercises/
// practice/check, не локально).
import { buildSession, QUESTION_TYPES, type SessionWord, type Question } from "./word-training-session";

export const TRAIN5_TARGET = 10;
export const TRAIN5_MAX_PER_SOURCE = 5;
export const TRAIN5_MAX_PER_TASK_PRIMARY = 2;

// Лише 2 "слово-рівневих" типи (owner report, задача-відкат) — один
// remainingItemId = одне слово (letter_gaps/letter_rearrangement), без
// решти речення/абзацу навколо, тож безпечно рендериться як компактна
// одна картка (train5-mistake-question.tsx). Решта 13 типів (включно з
// попередніми multiple_choice/fill_blank/true_false/word_choice —
// речення-рівневі, замінені цією задачею; і matching/table_fill/
// drag_drop/image_match/listening/open_answer) — свідомо поза v1.
export type Train5EasyTaskType = "letter_gaps" | "letter_rearrangement";

export type Train5MistakeCandidate = {
  taskId: string;
  itemId: string;
  taskType: Train5EasyTaskType;
  sceneId: string;
};

export type Train5Question =
  | { kind: "word"; question: Question }
  | ({ kind: "mistake" } & Train5MistakeCandidate);

export type BuildTrain5SessionResult = {
  questions: Train5Question[];
  wordCount: number;
  mistakeCount: number;
  skippedWords: number;
};

function shuffleWith<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function mistakeKey(item: Train5MistakeCandidate): string {
  return `${item.taskId}:${item.itemId}`;
}

// Перший прохід — round-robin по задачах, не більше
// TRAIN5_MAX_PER_TASK_PRIMARY елементів із КОЖНОЇ (одна задача з 8
// помилками не має заповнити всю квоту сама) — другий прохід без
// обмеження добирає решту з БУДЬ-ЯКОЇ задачі, якщо квота після першого
// проходу ще не вичерпана (менше задач/елементів, ніж квота потребує).
export function selectMistakeItems(
  items: Train5MistakeCandidate[],
  quota: number,
  rng: () => number
): Train5MistakeCandidate[] {
  if (quota <= 0 || items.length === 0) return [];

  const byTask = new Map<string, Train5MistakeCandidate[]>();
  for (const item of shuffleWith(items, rng)) {
    const arr = byTask.get(item.taskId) ?? [];
    arr.push(item);
    byTask.set(item.taskId, arr);
  }
  const taskIds = shuffleWith([...byTask.keys()], rng);

  const selected: Train5MistakeCandidate[] = [];
  const used = new Set<string>();
  const takenPerTask = new Map<string, number>();

  let madeProgress = true;
  while (selected.length < quota && madeProgress) {
    madeProgress = false;
    for (const taskId of taskIds) {
      if (selected.length >= quota) break;
      const taken = takenPerTask.get(taskId) ?? 0;
      if (taken >= TRAIN5_MAX_PER_TASK_PRIMARY) continue;
      const next = (byTask.get(taskId) ?? []).find((it) => !used.has(mistakeKey(it)));
      if (!next) continue;
      used.add(mistakeKey(next));
      takenPerTask.set(taskId, taken + 1);
      selected.push(next);
      madeProgress = true;
    }
  }

  if (selected.length < quota) {
    const remaining = shuffleWith(items.filter((it) => !used.has(mistakeKey(it))), rng);
    for (const item of remaining) {
      if (selected.length >= quota) break;
      used.add(mistakeKey(item));
      selected.push(item);
    }
  }

  return selected;
}

// До 5 із КОЖНОГО джерела, потім добір решти (до 10) з того джерела, де
// лишилось більше — спершу слова, потім помилки (порядок довільний, але
// фіксований, щоб результат був детермінованим): "2 слова + 20 помилок"
// (2+8) і "20 слів + 1 помилка" (9+1) — обидва перевірені в
// train5-session.test.ts — працюють з цим порядком однаково, бо
// добір СПЕРШУ бере те, що в дефіциті не є (лишок у "багатому" джерелі).
function splitQuota(wordAvailable: number, mistakeAvailable: number): { wordQuota: number; mistakeQuota: number } {
  let wordQuota = Math.min(TRAIN5_MAX_PER_SOURCE, wordAvailable);
  let mistakeQuota = Math.min(TRAIN5_MAX_PER_SOURCE, mistakeAvailable);
  let deficit = TRAIN5_TARGET - wordQuota - mistakeQuota;

  if (deficit > 0) {
    const extraFromWord = Math.min(deficit, wordAvailable - wordQuota);
    wordQuota += extraFromWord;
    deficit -= extraFromWord;
  }
  if (deficit > 0) {
    const extraFromMistake = Math.min(deficit, mistakeAvailable - mistakeQuota);
    mistakeQuota += extraFromMistake;
    deficit -= extraFromMistake;
  }
  return { wordQuota, mistakeQuota };
}

// Змішує два вже впорядкованих (перемішаних) списки так, щоб той самий
// kind не йшов 3+ разів підряд, КОЛИ це можливо — неможливо лише коли
// одне джерело вичерпалось раніше (тоді хвіст природно одного kind, це
// очікувано, не помилка).
function interleave(words: Train5Question[], mistakes: Train5Question[], rng: () => number): Train5Question[] {
  const a = [...words];
  const b = [...mistakes];
  const result: Train5Question[] = [];
  let lastKind: "word" | "mistake" | null = null;
  let streak = 0;

  while (a.length > 0 || b.length > 0) {
    let choices: ("word" | "mistake")[] = [];
    if (a.length > 0) choices.push("word");
    if (b.length > 0) choices.push("mistake");
    if (streak >= 2 && choices.length > 1) {
      choices = choices.filter((k) => k !== lastKind);
    }
    const kind = choices[Math.floor(rng() * choices.length)];
    const item = kind === "word" ? a.shift()! : b.shift()!;
    result.push(item);
    if (kind === lastKind) streak++;
    else {
      lastKind = kind;
      streak = 1;
    }
  }
  return result;
}

export function isTrain5Eligible(weakCount: number, mistakeCount: number): boolean {
  return weakCount + mistakeCount >= 1;
}

// --- Крок 3/4: підсумок результатів ------------------------------------

// Результат ОДНОГО питання сесії (train5-play-view.tsx збирає масив цього
// типу, по одному на кожне фактично показане питання) — kind:"mistake"
// з correctFirstTry:null означає "пропущено" (кнопка "Далі" натиснута без
// жодного practice/check, дозволено задачею, на відміну від kind:"word",
// де відповідь завжди ОБОВ'ЯЗКОВА перед переходом далі, той самий
// принцип, що train-play-view.tsx: cards — "Ще вчу"/"Знаю", інші —
// "Перевірити" завжди активне лише після вибору).
export type Train5WordOutcome = { kind: "word"; wordId: string; correct: boolean };
export type Train5MistakeOutcome = { kind: "mistake"; taskId: string; itemId: string; correctFirstTry: boolean | null };
export type Train5Outcome = Train5WordOutcome | Train5MistakeOutcome;

export type Train5OutcomeSummary = {
  wordsCorrect: number;
  wordsTotal: number;
  mistakesCorrected: number;
  mistakesTotal: number;
};

// "слів: X з Y"/"помилок виправлено: A з B" на екрані результатів (крок
// 4, тимчасова версія — крок 3) — mistakesCorrected рахує лише
// correctFirstTry===true (перша спроба правильна), НЕ "урешті-решт
// правильно після кількох спроб" — той самий суворіший критерій, що
// "виправлено" означає в самій "Роботі над помилками" (save_mistake_
// correction пише елемент у corrected_item_ids лише коли r.correct у
// ЦІЙ конкретній спробі, байдуже, якій за номером — тут же явно рахуємо
// ПЕРШУ, для чеснішого "з перших спроб" підсумку короткої 5-хвилинної
// сесії). Пропущені (correctFirstTry===null) входять у mistakesTotal, не
// у mistakesCorrected.
export function summarizeTrain5Outcomes(outcomes: Train5Outcome[]): Train5OutcomeSummary {
  let wordsCorrect = 0;
  let wordsTotal = 0;
  let mistakesCorrected = 0;
  let mistakesTotal = 0;
  for (const o of outcomes) {
    if (o.kind === "word") {
      wordsTotal++;
      if (o.correct) wordsCorrect++;
    } else {
      mistakesTotal++;
      if (o.correctFirstTry === true) mistakesCorrected++;
    }
  }
  return { wordsCorrect, wordsTotal, mistakesCorrected, mistakesTotal };
}

export function buildTrain5Session(
  weakWords: SessionWord[],
  mistakeItems: Train5MistakeCandidate[],
  rng: () => number = Math.random
): BuildTrain5SessionResult {
  const { wordQuota, mistakeQuota } = splitQuota(weakWords.length, mistakeItems.length);

  // buildSession сам може пропустити обране слово (жодного придатного
  // типу вправи) — skippedWords нижче саме це рахує; свідомо БЕЗ
  // компенсаційного добору з іншого джерела (задача: "ніколи не
  // заповнювати і не повторювати" — коротша сесія прийнятна).
  const chosenWords = shuffleWith(weakWords, rng).slice(0, wordQuota);
  const { questions: wordQuestions, skippedCount: skippedWords } = buildSession(
    chosenWords,
    QUESTION_TYPES,
    rng,
    weakWords
  );

  const chosenMistakes = selectMistakeItems(mistakeItems, mistakeQuota, rng);

  const wordTrain5: Train5Question[] = wordQuestions.map((question) => ({ kind: "word", question }));
  const mistakeTrain5: Train5Question[] = chosenMistakes.map((item) => ({ kind: "mistake", ...item }));

  const questions = interleave(wordTrain5, mistakeTrain5, rng);

  return {
    questions,
    wordCount: wordTrain5.length,
    mistakeCount: mistakeTrain5.length,
    skippedWords,
  };
}
