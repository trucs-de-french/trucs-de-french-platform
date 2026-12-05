// "Тренування 5 хв" — серверний завантажувач кандидатів для обох джерел
// (train5-session.ts, крок 1). Жодної побудови сесії тут — лише дані,
// той самий поділ, що word-training.ts (чисте)/train/actions.ts
// (серверне) чи mistakes-overview.ts (чисте)/page.tsx (серверне).
//
// Слабкі слова: ТІ САМІ два запити (saved_words + word_training_stats),
// що loadOwnWordsWithStats у train/actions.ts (приватна функція того
// файлу — не експортована, тож тут окрема копія запитів, НЕ окрема
// копія ПРАВИЛА "weak": isWeak/TRAINING_WEAK_ACCURACY_THRESHOLD
// (word-training.ts) імпортовані, не продубльовані). Придатність слова
// для бодай ОДНОГО типу питання (cards/choice/unscramble/gap) —
// countEligibleWords (word-training-session.ts), та сама функція, що
// рахує "Почати · N слів" на setup-екрані словника — не нова перевірка.
//
// Відкриті помилки: обмежено 2 "слово-рівневими" типами (letter_gaps/
// letter_rearrangement — задача-відкат "mistake questions too big for
// 5 min", train5-session.ts: один елемент цих двох типів = одне слово,
// на відміну від попередньої версії з 4 речення-рівневими типами) ДО
// запиту RPC get_mistake_correction_state — на відміну від повного
// списку /cabinet/mistakes (page.tsx: RPC на КОЖНУ задачу з помилкою
// серед 15 включених типів), тут RPC лише на задачі цих 2 типів.
// buildErrorReviewEntry (error-review.ts) — та сама функція групування,
// що й там, не копія.
import { createClient } from "@/lib/supabase/server";
import { rowToSavedWord } from "@/lib/cabinet/saved-words";
import { isWeak, type WordTrainingStats } from "@/lib/cabinet/word-training";
import { QUESTION_TYPES, countEligibleWords, type SessionWord } from "@/lib/cabinet/word-training-session";
import { buildErrorReviewEntry, type MistakeRowLike } from "@/lib/exercises/error-review";
import { sanitizeConfigForStudent } from "@/lib/exercises/sanitize";
import type { Train5EasyTaskType, Train5MistakeCandidate } from "./train5-session";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

const MAX_WORDS = 1000;
const MAX_MISTAKE_ROWS = 500;

const EASY_TASK_TYPES = new Set<Train5EasyTaskType>(["letter_gaps", "letter_rearrangement"]);

function isUndefinedTableError(error: { code?: string } | null): boolean {
  return error?.code === "42P01";
}

function toSessionWord(w: { id: string; word: string; translation: string | null; partOfSpeech: SessionWord["partOfSpeech"]; contextFr: string | null; contextUk: string | null }): SessionWord {
  return {
    id: w.id,
    word: w.word,
    translation: w.translation,
    partOfSpeech: w.partOfSpeech,
    contextFr: w.contextFr,
    contextUk: w.contextUk,
  };
}

// word_training_stats може ще не існувати (0070 не застосована вручну,
// той самий факт, що train/actions.ts) — тоді просто немає статистики:
// жодне слово не "weak" (isWeak(undefined) === false), не помилка.
async function loadWeakWords(supabase: SupabaseClient, userId: string): Promise<SessionWord[]> {
  const { data: wordRows, error: wordsError } = await supabase
    .from("saved_words")
    .select("*")
    .eq("user_id", userId)
    .limit(MAX_WORDS);
  if (wordsError) throw wordsError;
  const words = (wordRows ?? []).map(rowToSavedWord);
  if (words.length === 0) return [];

  const { data: statsRows, error: statsError } = await supabase
    .from("word_training_stats")
    .select("saved_word_id, attempts, correct, last_correct, last_trained_at")
    .eq("user_id", userId);
  if (statsError && !isUndefinedTableError(statsError)) throw statsError;

  const statsByWordId: Record<string, WordTrainingStats> = {};
  for (const row of statsRows ?? []) {
    statsByWordId[row.saved_word_id as string] = {
      attempts: row.attempts as number,
      correct: row.correct as number,
      lastCorrect: row.last_correct as boolean | null,
      lastTrainedAt: row.last_trained_at as string | null,
    };
  }

  const allSessionWords = words.map(toSessionWord);
  const weak = allSessionWords.filter((sw) => isWeak(statsByWordId[sw.id]));
  // countEligibleWords очікує масив — викликаємо на одному слові за раз,
  // ТОЙ САМИЙ детермінований rng (0.5), що setup-екран словника вживає
  // для лічильника "Почати · N" (не впливає на сам вердикт eligible,
  // лише на порядок дистракторів усередині, задокументовано там).
  return weak.filter((sw) => countEligibleWords([sw], QUESTION_TYPES, () => 0.5, allSessionWords) > 0);
}

type EasyMistakeLoadResult = {
  items: Train5MistakeCandidate[];
  // Санітизований config (sanitizeConfigForStudent, той самий, що
  // error-review-block.tsx/ErrorReviewEntryData.config чи звичайна
  // сторінка сцени) — ЛИШЕ на taskId, що реально дав бодай один
  // remainingItemId нижче (не на всі easyTasks), тож клієнт отримує
  // config рівно для задач, що насправді зʼявляться в сесії.
  taskConfigs: Record<string, Record<string, unknown>>;
};

async function loadEasyMistakeItems(supabase: SupabaseClient, userId: string): Promise<EasyMistakeLoadResult> {
  const { data: mistakeRows, error: mistakesError } = await supabase
    .from("mistakes")
    .select("task_id, ai_feedback, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(MAX_MISTAKE_ROWS);
  if (mistakesError) throw mistakesError;
  if (!mistakeRows || mistakeRows.length === 0) return { items: [], taskConfigs: {} };

  const taskIds = [...new Set(mistakeRows.map((m) => m.task_id))];

  const { data: taskRows, error: tasksError } = await supabase
    .from("tasks")
    .select("id, type, config, scene_id, task_group_id")
    .in("id", taskIds);
  if (tasksError) throw tasksError;

  const easyTasks = (taskRows ?? []).filter((t) => EASY_TASK_TYPES.has(t.type as Train5EasyTaskType));
  if (easyTasks.length === 0) return { items: [], taskConfigs: {} };
  const easyTaskIds = easyTasks.map((t) => t.id);

  const groupIds = [...new Set(easyTasks.map((t) => t.task_group_id).filter((id): id is string => !!id))];
  const { data: groupRows, error: groupsError } = groupIds.length
    ? await supabase.from("task_groups").select("id, scene_id").in("id", groupIds)
    : { data: [], error: null };
  if (groupsError) throw groupsError;
  const groupSceneById = new Map((groupRows ?? []).map((g) => [g.id, g.scene_id as string | null]));

  const { data: progressRows, error: progressError } = await supabase
    .from("progress")
    .select("task_id, score")
    .eq("user_id", userId)
    .in("task_id", easyTaskIds);
  if (progressError) throw progressError;
  const latestScoreByTask = new Map((progressRows ?? []).map((p) => [p.task_id, p.score]));

  const mistakeRowsByTask = new Map<string, MistakeRowLike[]>();
  const easyTaskIdSet = new Set(easyTaskIds);
  for (const m of mistakeRows) {
    if (!easyTaskIdSet.has(m.task_id)) continue;
    const arr = mistakeRowsByTask.get(m.task_id) ?? [];
    arr.push({ createdAt: m.created_at, detail: m.ai_feedback });
    mistakeRowsByTask.set(m.task_id, arr);
  }

  // Один RPC на задачу — лише серед easyTaskIds (НЕ серед усіх 15
  // включених типів, як повний список /cabinet/mistakes) — найдорожча
  // частина, свідомо звужена фільтром типу ДО цього виклику, не після.
  const correctionResults = await Promise.all(
    easyTaskIds.map((id) => supabase.rpc("get_mistake_correction_state", { p_user_id: userId, p_task_id: id }))
  );
  const correctionByTask = new Map(easyTaskIds.map((id, i) => [id, correctionResults[i]]));

  const items: Train5MistakeCandidate[] = [];
  const taskConfigs: Record<string, Record<string, unknown>> = {};
  for (const task of easyTasks) {
    if (latestScoreByTask.get(task.id) === 100) continue;
    const sceneId = task.scene_id ?? (task.task_group_id ? groupSceneById.get(task.task_group_id) ?? null : null);
    // DELF-завдання без сцени — те саме виключення, що mistakes-overview.ts:
    // єдиний UI виправлення (ErrorReviewBlock) прив'язаний до сцени.
    if (!sceneId) continue;

    const state = correctionByTask.get(task.id)?.data?.[0] as
      | { corrected_item_ids: string[]; failed_attempts: Record<string, number> }
      | undefined;
    const entry = buildErrorReviewEntry({
      taskId: task.id,
      taskType: task.type,
      mistakeRows: mistakeRowsByTask.get(task.id) ?? [],
      correctedItemIds: state?.corrected_item_ids ?? [],
      failedAttempts: state?.failed_attempts ?? {},
      config: task.config as Record<string, unknown> | null,
    });

    if (entry.remainingItemIds.length === 0) continue;
    const taskType = task.type as Train5EasyTaskType;
    taskConfigs[task.id] = sanitizeConfigForStudent(taskType, (task.config ?? {}) as Record<string, unknown>);
    for (const itemId of entry.remainingItemIds) {
      items.push({ taskId: task.id, itemId, taskType, sceneId });
    }
  }

  return { items, taskConfigs };
}

export type Train5Candidates = {
  weakWords: SessionWord[];
  mistakeItems: Train5MistakeCandidate[];
  taskConfigs: Record<string, Record<string, unknown>>;
  counts: { weak: number; mistakes: number };
};

export async function loadTrain5Candidates(supabase: SupabaseClient, userId: string): Promise<Train5Candidates> {
  const [weakWords, easyMistakes] = await Promise.all([
    loadWeakWords(supabase, userId),
    loadEasyMistakeItems(supabase, userId),
  ]);
  const { items: mistakeItems, taskConfigs } = easyMistakes;

  return {
    weakWords,
    mistakeItems,
    taskConfigs,
    counts: { weak: weakWords.length, mistakes: mistakeItems.length },
  };
}
