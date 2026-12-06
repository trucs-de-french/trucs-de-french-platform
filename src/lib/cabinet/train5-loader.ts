// "Тренування 5 хв" — серверний завантажувач слів для обох джерел
// (train5-session.ts). Задача-редизайн "10 words, each word gets ONE
// small question" — попередня версія (44a763e/3a99335) віддавала ЗАДАЧІ
// (task configs) для рендеру цілих letter_gaps/letter_rearrangement
// компонентів; тепер натомість тут САМЕ ТУТ витягуються окремі СЛОВА
// (Train5Word, train5-session.ts) із конфігів цих задач — жоден
// task-компонент у сесії більше не монтується.
//
// Слабкі слова: ТІ САМІ два запити (saved_words + word_training_stats),
// що loadOwnWordsWithStats у train/actions.ts — і ТУТ ЖЕ, одним запитом
// saved_words, будується wordByKey (УСІ слова студента, не лише слабкі)
// для матчингу mistake-слів нижче (задача, п.1): один запит
// обслуговує обидва джерела, другого запиту saved_words не потрібно.
//
// Mistake-слова: ЛИШЕ зі слово-рівневих типів (letter_gaps/
// letter_rearrangement — один remainingItemId у них рівно одне слово).
// aggregateWrongItems (error-review.ts) викликається НАПРЯМУ (не
// buildErrorReviewEntry+get_mistake_correction_state RPC, як у
// попередній версії): wrongItemIds, що ця функція повертає, УЖЕ є
// повним історичним набором "було неправильним" (НЕ віднімає
// mistake_corrections) — саме це дає "remaining AND corrected" без
// додаткового RPC-запиту (задача, п.1: кореговані слова — зайве
// повторення, не виключаються). progress.score===100 більше НЕ
// перевіряється: той фільтр раніше виключав задачу, яку студент зрештою
// здав на 100% — але саме такі задачі містять слова, що БУЛИ
// неправильними і тепер виправлені, а це рівно те, що ми хочемо
// включити — лишати стару перевірку означало б систематично втрачати
// "corrected"-слова.
import { createClient } from "@/lib/supabase/server";
import { rowToSavedWord, computeWordKey, type SavedWord } from "@/lib/cabinet/saved-words";
import { classifyWord, type WordTrainingStats } from "@/lib/cabinet/word-training";
import { aggregateWrongItems, type MistakeRowLike } from "@/lib/exercises/error-review";
import { collectSceneVocab, firstVocabVariant, type VocabItem } from "@/lib/vocab";
import type { PartOfSpeech } from "@/lib/vocab-categories";
import type { LetterGapsConfig, LetterRearrangementConfig } from "@/lib/exercises/types";
import { hasUsableHint, type Train5Word, type Train5MistakeWordCandidate } from "./train5-session";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

const MAX_WORDS = 1000;
const MAX_MISTAKE_ROWS = 500;

type WordLevelTaskType = "letter_gaps" | "letter_rearrangement";
const WORD_LEVEL_TASK_TYPES = new Set<WordLevelTaskType>(["letter_gaps", "letter_rearrangement"]);

function isUndefinedTableError(error: { code?: string } | null): boolean {
  return error?.code === "42P01";
}

// Задача "train5: missing translation hint fallback" (п.1) — пряме
// computeWordKey (saved-words.ts) НЕ фолдить діакритику і не чіпає
// пунктуацію в кінці слова, тож "capitale." (випадковий трейлінг-символ
// у config.words десь у задачі) чи "capitalé"/"capitale" (діакритика
// розрізнена з якоїсь причини між джерелом тексту й записом словника)
// НЕ знаходили б збігу через byKey напряму. matchFoldKey — ДРУГИЙ,
// нечіткіший індекс (fallback, лише коли точний byKey/sceneVocab-пошук
// не дав результату): той самий computeWordKey ПОВЕРХ стрип трейлінг-
// пунктуації, плюс фолд діакритики на результаті. Не замінює byKey
// (той самий первинний ключ лишається унікальним індексом словника,
// словесний матчинг елсе в проєкті) — лише розширює МАТЧИНГ тут.
// Експортовані (train5-loader.test.ts — чисті функції, тестовані без
// Supabase, той самий принцип, що resolveMistakeWordEnrichment нижче).
export function stripTrailingPunctuation(value: string): string {
  return value.replace(/[.,;:!?…"'»«)\]]+$/u, "");
}
export function foldAccents(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "");
}
export function matchFoldKey(word: string): string {
  return foldAccents(computeWordKey(stripTrailingPunctuation(word)));
}

type SavedWordsLoad = {
  // Усі слова студента (не лише saved-кандидати для сесії) — для
  // матчингу mistake-слів, ключ — той самий computeWordKey (saved-
  // words.ts: trim+lowercase+прибраний провідний артикль; той самий
  // ключ, що унікальний індекс saved_words_user_source_word_key), не
  // окрема нормалізація тут.
  byKey: Map<string, SavedWord>;
  // Резервний (нечіткий) індекс — matchFoldKey вище замість byKey-точного
  // computeWordKey; loadMistakeWordCandidates пробує byKey СПЕРШУ, цей
  // лише коли точний пошук не дав збігу.
  byFoldKey: Map<string, SavedWord>;
  // Tiered saved-кандидати (задача "richer saved source", п.1) — tier 1
  // (слабкі, isWeak/classifyWord==="weak") уже відсортований від
  // найслабшого (зростання точності); tier 2 (ніколи не тренувались,
  // classifyWord==="new") і tier 3 (решта, тренувались, не слабкі,
  // classifyWord==="ok") — у порядку рядків saved_words (без власного
  // сортування тут; selectSavedWords, train5-session.ts, сортує/мішає
  // кожен тир САМ, із власним seeded rng, якого тут немає). Конкатенація
  // tier1++tier2++tier3 зберігає пріоритет тирів для БУДЬ-ЯКОГО
  // споживача, що бере просто .slice(0, N) без подальшої тир-логіки.
  savedCandidates: Train5Word[];
};

// word_training_stats може ще не існувати (0070 не застосована вручну,
// той самий факт, що train/actions.ts) — тоді просто немає статистики:
// жодне слово не "weak", усе падає в tier 2 ("new", classifyWord(w,
// undefined) === "new").
async function loadSavedWords(supabase: SupabaseClient, userId: string): Promise<SavedWordsLoad> {
  const { data: wordRows, error: wordsError } = await supabase
    .from("saved_words")
    .select("*")
    .eq("user_id", userId)
    .limit(MAX_WORDS);
  if (wordsError) throw wordsError;
  const words = (wordRows ?? []).map(rowToSavedWord);

  const byKey = new Map<string, SavedWord>();
  const byFoldKey = new Map<string, SavedWord>();
  for (const w of words) {
    byKey.set(w.wordKey, w);
    const foldKey = matchFoldKey(w.word);
    if (!byFoldKey.has(foldKey)) byFoldKey.set(foldKey, w);
  }

  if (words.length === 0) return { byKey, byFoldKey, savedCandidates: [] };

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

  function accuracy(stats: WordTrainingStats): number {
    if (stats.attempts === 0) return stats.lastCorrect === false ? 0 : 1;
    return stats.correct / stats.attempts;
  }

  function toTrain5Word(w: SavedWord, tier: 1 | 2 | 3): Train5Word {
    return {
      key: w.wordKey,
      fr: w.word,
      translation: w.translation,
      pos: w.partOfSpeech,
      contextFr: w.contextFr,
      savedWordId: w.id,
      source: "saved",
      tier,
      lastTrainedAt: statsByWordId[w.id]?.lastTrainedAt ?? null,
    };
  }

  const tier1: Train5Word[] = [];
  const tier2: Train5Word[] = [];
  const tier3: Train5Word[] = [];
  for (const w of words) {
    const classification = classifyWord(w, statsByWordId[w.id]);
    if (classification === "weak") tier1.push(toTrain5Word(w, 1));
    else if (classification === "new") tier2.push(toTrain5Word(w, 2));
    else tier3.push(toTrain5Word(w, 3));
  }
  // Tier 1 — найслабше першим (та сама точність-сортування, що й раніше
  // для weakWords, до цієї задачі); tier 2/3 лишаються в порядку рядків
  // saved_words — їхнє власне (seeded) впорядкування відбувається в
  // selectSavedWords (train5-session.ts), не тут.
  tier1.sort((a, b) => accuracy(statsByWordId[a.savedWordId!]) - accuracy(statsByWordId[b.savedWordId!]));

  return { byKey, byFoldKey, savedCandidates: [...tier1, ...tier2, ...tier3] };
}

type ConfigWordLike = { word: string; hintType: "definition" | "sentence"; hintText: string };

// Ефективний scene_id задачі — tasks.scene_id напряму, або, якщо задача —
// член групи (scene_id обнулений, 0031_task_groups.sql), scene_id САМОЇ
// ГРУПИ (той самий принцип, що resolveSceneId у mistakes-overview.ts /
// cabinet/mistakes/page.tsx).
function resolveSceneId(
  task: { sceneId: string | null; taskGroupId: string | null },
  groupSceneById: Map<string, string | null>
): string | null {
  if (task.sceneId) return task.sceneId;
  if (task.taskGroupId) return groupSceneById.get(task.taskGroupId) ?? null;
  return null;
}

type SceneVocabIndex = { byKey: Map<string, string>; byFoldKey: Map<string, string> };

// ЄДИНИЙ запит scenes (select id, dialogue) для УСІХ задіяних сцен одразу
// (задача, п.A.2: "ONE query for the distinct scene ids involved") — мапа
// sceneId -> (wordKey -> перший переклад) будується тут один раз;
// подальший lookup per-слово — лише читання з Map, без запитів. byFoldKey
// (задача "train5: missing translation hint fallback", п.1) — той самий
// нечіткий резерв, що byFoldKey у loadSavedWords (matchFoldKey вище).
async function loadSceneVocabByWordKey(
  supabase: SupabaseClient,
  sceneIds: string[]
): Promise<Map<string, SceneVocabIndex>> {
  const result = new Map<string, SceneVocabIndex>();
  if (sceneIds.length === 0) return result;

  const { data: sceneRows, error } = await supabase.from("scenes").select("id, dialogue").in("id", sceneIds);
  if (error) throw error;

  for (const row of sceneRows ?? []) {
    const vocab = collectSceneVocab((row.dialogue ?? []) as { vocab?: VocabItem[] }[]);
    const byKey = new Map<string, string>();
    const byFoldKey = new Map<string, string>();
    for (const v of vocab) {
      const translation = v.translation?.trim();
      if (!translation) continue;
      const variant = firstVocabVariant(v.word);
      const key = computeWordKey(variant);
      if (!byKey.has(key)) byKey.set(key, translation);
      const foldKey = matchFoldKey(variant);
      if (!byFoldKey.has(foldKey)) byFoldKey.set(foldKey, translation);
    }
    result.set(row.id as string, { byKey, byFoldKey });
  }

  return result;
}

export type MistakeWordEnrichmentInput = {
  configWord: ConfigWordLike;
  matchedTranslation: string | null;
  matchedPos: PartOfSpeech | null;
  matchedContextFr: string | null;
  matchedSavedWordId: string | null;
  sceneVocabTranslation: string | null;
};

export type MistakeWordTranslationSource = "saved" | "sceneVocab" | "hint" | "none";

export type MistakeWordEnrichmentResult = {
  translation: string | null;
  pos: PartOfSpeech | null;
  contextFr: string | null;
  savedWordId: string | null;
  translationSource: MistakeWordTranslationSource;
};

// Чиста функція (задача, п.A.4 — тестована синтетичними фікстурами без
// Supabase): переклад слова з помилки — у порядку (a) збіг у словнику
// студента, (b) вокабуляр сцени, якій належить задача, (c) hintText, коли
// hintType==="definition". hintType==="sentence" НІКОЛИ не стає перекладом
// (лише contextFr — та сама логіка, що й раніше, без змін).
export function resolveMistakeWordEnrichment(input: MistakeWordEnrichmentInput): MistakeWordEnrichmentResult {
  const configTranslation = input.configWord.hintType === "definition" ? input.configWord.hintText?.trim() || null : null;
  const configContextFr = input.configWord.hintType === "sentence" ? input.configWord.hintText?.trim() || null : null;

  let translation: string | null = null;
  let translationSource: MistakeWordTranslationSource = "none";
  if (input.matchedTranslation) {
    translation = input.matchedTranslation;
    translationSource = "saved";
  } else if (input.sceneVocabTranslation) {
    translation = input.sceneVocabTranslation;
    translationSource = "sceneVocab";
  } else if (configTranslation) {
    translation = configTranslation;
    translationSource = "hint";
  }

  return {
    translation,
    pos: input.matchedPos,
    contextFr: input.matchedContextFr ?? configContextFr,
    savedWordId: input.matchedSavedWordId,
    translationSource,
  };
}

async function loadMistakeWordCandidates(
  supabase: SupabaseClient,
  userId: string,
  savedByKey: Map<string, SavedWord>,
  savedByFoldKey: Map<string, SavedWord>
): Promise<Train5MistakeWordCandidate[]> {
  const { data: mistakeRows, error: mistakesError } = await supabase
    .from("mistakes")
    .select("task_id, ai_feedback, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(MAX_MISTAKE_ROWS);
  if (mistakesError) throw mistakesError;
  if (!mistakeRows || mistakeRows.length === 0) return [];

  const taskIds = [...new Set(mistakeRows.map((m) => m.task_id))];

  const { data: taskRows, error: tasksError } = await supabase
    .from("tasks")
    .select("id, type, config, scene_id, task_group_id")
    .in("id", taskIds);
  if (tasksError) throw tasksError;

  const wordLevelTasks = (taskRows ?? []).filter((t) => WORD_LEVEL_TASK_TYPES.has(t.type as WordLevelTaskType));
  if (wordLevelTasks.length === 0) return [];
  const wordLevelTaskIdSet = new Set(wordLevelTasks.map((t) => t.id));

  // Групи (task_group_id -> scene_id) — лише для задіяних груп, один
  // додатковий запит (.in на унікальні id), без N+1 (той самий принцип, що
  // cabinet/mistakes/page.tsx).
  const groupIds = [...new Set(wordLevelTasks.map((t) => t.task_group_id).filter((id): id is string => !!id))];
  const { data: groupRows, error: groupsError } = groupIds.length
    ? await supabase.from("task_groups").select("id, scene_id").in("id", groupIds)
    : { data: [], error: null };
  if (groupsError) throw groupsError;
  const groupSceneById = new Map<string, string | null>((groupRows ?? []).map((g) => [g.id as string, g.scene_id as string | null]));

  const sceneIdByTask = new Map<string, string | null>();
  for (const task of wordLevelTasks) {
    sceneIdByTask.set(
      task.id,
      resolveSceneId({ sceneId: task.scene_id as string | null, taskGroupId: task.task_group_id as string | null }, groupSceneById)
    );
  }
  const sceneIds = [...new Set([...sceneIdByTask.values()].filter((id): id is string => !!id))];
  const sceneVocabBySceneId = await loadSceneVocabByWordKey(supabase, sceneIds);

  const mistakeRowsByTask = new Map<string, MistakeRowLike[]>();
  for (const m of mistakeRows) {
    if (!wordLevelTaskIdSet.has(m.task_id)) continue;
    const arr = mistakeRowsByTask.get(m.task_id) ?? [];
    arr.push({ createdAt: m.created_at, detail: m.ai_feedback });
    mistakeRowsByTask.set(m.task_id, arr);
  }

  const candidates: Train5MistakeWordCandidate[] = [];
  for (const task of wordLevelTasks) {
    const config = task.config as (LetterGapsConfig | LetterRearrangementConfig) | null;
    const configWords = (config?.words ?? []) as ConfigWordLike[];
    if (configWords.length === 0) continue;

    const wrongItemIds = aggregateWrongItems(mistakeRowsByTask.get(task.id) ?? [], task.type, config as Record<string, unknown> | null);
    const sceneId = sceneIdByTask.get(task.id) ?? null;
    const sceneVocab = sceneId ? sceneVocabBySceneId.get(sceneId) : undefined;

    for (const itemId of wrongItemIds) {
      const index = Number(itemId);
      const configWord = configWords[index];
      if (!configWord) continue;

      const fr = configWord.word.trim();
      if (!fr) continue;
      const key = computeWordKey(fr);
      // Точний ключ спершу; нечіткий (matchFoldKey — діакритика-фолд +
      // стрип трейлінг-пунктуації ПОВЕРХ того самого computeWordKey)
      // лише коли точний не дав збігу (задача "train5: missing
      // translation hint fallback", п.1) — той самий приорітет для
      // збігу зі словником студента й з вокабуляром сцени.
      const matched = savedByKey.get(key) ?? savedByFoldKey.get(matchFoldKey(fr));
      const sceneVocabTranslation = sceneVocab?.byKey.get(key) ?? sceneVocab?.byFoldKey.get(matchFoldKey(fr)) ?? null;

      const enriched = resolveMistakeWordEnrichment({
        configWord,
        matchedTranslation: matched?.translation ?? null,
        matchedPos: matched?.partOfSpeech ?? null,
        matchedContextFr: matched?.contextFr ?? null,
        matchedSavedWordId: matched?.id ?? null,
        sceneVocabTranslation,
      });

      candidates.push({
        key,
        fr,
        translation: enriched.translation,
        pos: enriched.pos,
        contextFr: enriched.contextFr,
        savedWordId: enriched.savedWordId,
        source: "mistake",
        tier: null,
        lastTrainedAt: null,
        taskId: task.id,
      });
    }
  }

  return candidates;
}

export type Train5Candidates = {
  savedCandidates: Train5Word[];
  mistakeCandidates: Train5MistakeWordCandidate[];
  counts: { weak: number; mistakes: number };
};

export async function loadTrain5Candidates(supabase: SupabaseClient, userId: string): Promise<Train5Candidates> {
  const { byKey, byFoldKey, savedCandidates } = await loadSavedWords(supabase, userId);
  const mistakeCandidates = await loadMistakeWordCandidates(supabase, userId, byKey, byFoldKey);

  return {
    savedCandidates,
    mistakeCandidates,
    // counts.weak — лише isTrain5Eligible (page.tsx: "є бодай щось
    // тренувати") напряму використовує це число; задача каже не чіпати
    // оце рішення, тож лишено "weak" як назву поля (не перейменовано на
    // "saved"), значення — усі saved-кандидати (усіх 3 тирів), не лише
    // tier 1 — з появою tier 2/3 студент з 0 слабких, але 26 ніколи
    // не тренованими словами й так eligible (той самий isTrain5Eligible,
    // той самий порядок виклику). Задача "train5: missing translation
    // hint fallback" (п.3) — тепер рахує ЛИШЕ usable-слова (hasUsableHint,
    // train5-session.ts: переклад або masked-context), не всі кандидати —
    // buildTrain5Session сам відкидає непридатні при побудові сесії, тож
    // поріг eligibility (>=3, isTrain5Eligible) має рахувати те саме, що
    // реально потрапить у сесію, інакше студент бачив би "є чим
    // тренуватись" і одразу "нема 3 слів" на наступному кроці.
    counts: {
      weak: savedCandidates.filter(hasUsableHint).length,
      mistakes: mistakeCandidates.filter(hasUsableHint).length,
    },
  };
}
