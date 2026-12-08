// Сценовий BILAN — чисті функції (без React/Supabase), той самий принцип,
// що error-review.ts: сторінка сцени (page.tsx) лише збирає дані з БД і
// передає сюди, усю арифметику робить цей файл, юніт-тестовний окремо.
//
// pointsPossible кожного завдання рахується з config НАПРЯМУ, тими самими
// resolveXxxPoints/getXxx-нормалізаторами, що вже й так реалізують
// knowledgeOf "скільки балів можлива ЦЯ вправа" у grade.ts (кожен виклик
// нижче — буквально та сама формула, що там на тій-таки позиції для
// totalPointsPossible/pointsPossible) — БЕЗ виклику gradeAnswer і БЕЗ
// жодної відповіді студента: нам потрібен лише знаменник, а не оцінка
// конкретної спроби, тож saving на виклику grading-коду, не дублювання
// його РЕЗУЛЬТАТУ (оцінки лишаються виключно роботою grade.ts/route.ts).
import {
  resolveFillBlankPoints,
  resolveLetterGapsPoints,
  resolveLetterRearrangementPoints,
  resolveWordChoicePoints,
  resolveWordSearchPoints,
  resolveCrosswordPoints,
  resolveKaraokePoints,
  resolveMultipleChoicePoints,
  getMultipleChoiceItems,
  resolveTrueFalsePoints,
  resolveMatchingPoints,
  getMatchingPairs,
  resolveListeningPoints,
  resolveReorderPoints,
  getReorderSequences,
  resolveDragDropPoints,
  getDragDropSentences,
  resolveSortColumnsPoints,
  resolveOpenAnswerPoints,
  getOpenAnswerQuestions,
  resolveTableFillPoints,
  getTableFillRows,
  resolveImageMatchPoints,
  resolveCheckboxGridPoints,
  resolveChronologicalOrderPoints,
} from "./sanitize";
import { isGradableTaskType } from "./gradable-types";
import type {
  FillBlankConfig,
  LetterGapsConfig,
  LetterRearrangementConfig,
  WordChoiceConfig,
  WordSearchConfig,
  CrosswordConfig,
  KaraokeConfig,
  MultipleChoiceConfig,
  TrueFalseConfig,
  TrueFalseStatement,
  MatchingConfig,
  ListeningConfig,
  ListeningQuestion,
  ReorderConfig,
  DragDropConfig,
  SortColumnsConfig,
  SortColumnsItem,
  OpenAnswerConfig,
  TableFillConfig,
  ImageMatchConfig,
  ImageMatchItem,
  CheckboxGridConfig,
  CheckboxGridRow,
  ChronologicalOrderConfig,
  ChronologicalOrderItem,
} from "./types";

// Повний знаменник балів цієї вправи (знаменник ЦІЛОЇ вправи, не блоку —
// той самий сенс, що totalPointsPossible у grade.ts/GradeResult). 0 для
// негардованого/невідомого типу (не має трапитись, бо виклик-сайт фільтрує
// isGradableTaskType заздалегідь — цей return лишається лише як безпечний
// дефолт, не частина формули).
export function totalPointsPossibleForTask(
  taskType: string,
  config: Record<string, unknown> | null
): number {
  const c = config ?? {};
  switch (taskType) {
    case "fill_blank":
      return resolveFillBlankPoints(c as unknown as FillBlankConfig);
    case "letter_gaps":
      return resolveLetterGapsPoints(c as unknown as LetterGapsConfig);
    case "letter_rearrangement":
      return resolveLetterRearrangementPoints(c as unknown as LetterRearrangementConfig);
    case "word_choice":
      return resolveWordChoicePoints(c as unknown as WordChoiceConfig);
    case "word_search":
      return resolveWordSearchPoints(c as unknown as WordSearchConfig);
    case "crossword":
      return resolveCrosswordPoints(c as unknown as CrosswordConfig);
    case "karaoke": {
      const karaokeConfig = c as unknown as KaraokeConfig;
      const gapCount = (karaokeConfig.lines ?? []).reduce(
        (sum, line) => sum + (line.gapTokenIndices?.length ?? 0),
        0
      );
      return resolveKaraokePoints(karaokeConfig) * gapCount;
    }
    case "multiple_choice":
      return getMultipleChoiceItems(c as unknown as MultipleChoiceConfig).reduce(
        (sum, item) => sum + resolveMultipleChoicePoints(item),
        0
      );
    case "true_false":
      return ((c as unknown as TrueFalseConfig).statements ?? []).reduce(
        (sum: number, s: TrueFalseStatement) => sum + resolveTrueFalsePoints(s),
        0
      );
    case "matching":
      return getMatchingPairs(c as unknown as MatchingConfig).reduce(
        (sum, pair) => sum + resolveMatchingPoints(pair),
        0
      );
    case "listening":
      return ((c as unknown as ListeningConfig).questions ?? []).reduce(
        (sum: number, q: ListeningQuestion) => sum + resolveListeningPoints(q),
        0
      );
    case "reorder":
      return getReorderSequences(c as unknown as ReorderConfig).reduce(
        (sum, seq) => sum + resolveReorderPoints(seq),
        0
      );
    case "drag_drop":
      return getDragDropSentences(c as unknown as DragDropConfig).reduce(
        (sum, sentence) => sum + resolveDragDropPoints(sentence),
        0
      );
    case "sort_columns":
      return ((c as unknown as SortColumnsConfig).items ?? []).reduce(
        (sum: number, item: SortColumnsItem) => sum + resolveSortColumnsPoints(item),
        0
      );
    case "open_answer":
      return getOpenAnswerQuestions(c as unknown as OpenAnswerConfig).reduce(
        (sum, q) => sum + resolveOpenAnswerPoints(q),
        0
      );
    case "table_fill":
      return getTableFillRows(c as unknown as TableFillConfig)
        .filter((row) => row.leftHidden || row.rightHidden)
        .reduce((sum, row) => sum + resolveTableFillPoints(row), 0);
    case "image_match":
      return ((c as unknown as ImageMatchConfig).items ?? []).reduce(
        (sum: number, item: ImageMatchItem) => sum + resolveImageMatchPoints(item),
        0
      );
    case "checkbox_grid":
      return ((c as unknown as CheckboxGridConfig).rows ?? []).reduce(
        (sum: number, row: CheckboxGridRow) => sum + resolveCheckboxGridPoints(row),
        0
      );
    case "chronological_order":
      return ((c as unknown as ChronologicalOrderConfig).items ?? []).reduce(
        (sum: number, item: ChronologicalOrderItem) => sum + resolveChronologicalOrderPoints(item),
        0
      );
    default:
      return 0;
  }
}

export type SceneTaskProgressRow = {
  score: number | null;
  bestScore: number | null;
  blockProgress: Record<string, { pointsEarned?: number; bestPointsEarned?: number }> | null;
};

export type SceneTaskBest = {
  pointsPossible: number;
  pointsEarned: number;
  attempted: boolean;
};

// Бали НАЙКРАЩОЇ спроби завдання — для блокових типів (word_search/
// crossword/matching/table_fill/letter_gaps/letter_rearrangement) напряму
// з block_progress[*].bestPointsEarned (0063_best_attempt.sql; fallback
// pointsEarned для рядків, де найкращу спробу ще не рахували); для решти —
// з best_score (fallback score, якщо рядок створений до 0062) у відсотку
// від pointsPossible, тим самим перетворенням, що RPC record_task_attempt
// робить навпаки (score = round(100*earned/possible)).
export function computeTaskBest(
  taskType: string,
  config: Record<string, unknown> | null,
  progress: SceneTaskProgressRow | undefined
): SceneTaskBest {
  const pointsPossible = totalPointsPossibleForTask(taskType, config);

  if (!progress) {
    return { pointsPossible, pointsEarned: 0, attempted: false };
  }

  if (progress.blockProgress && Object.keys(progress.blockProgress).length > 0) {
    const pointsEarned = Object.values(progress.blockProgress).reduce(
      (sum, block) => sum + (block.bestPointsEarned ?? block.pointsEarned ?? 0),
      0
    );
    return { pointsPossible, pointsEarned, attempted: true };
  }

  const bestPercent = progress.bestScore ?? progress.score ?? 0;
  const pointsEarned = pointsPossible > 0 ? (pointsPossible * bestPercent) / 100 : 0;
  return { pointsPossible, pointsEarned, attempted: true };
}

export type SceneSummaryTaskInput = {
  taskId: string;
  taskType: string;
  config: Record<string, unknown> | null;
  progress: SceneTaskProgressRow | undefined;
};

export type SceneSummary = {
  pointsEarned: number;
  pointsPossible: number;
  percent: number;
  allAttempted: boolean;
};

// Відсоток, нижче якого завдання потрапляє в "Exercices à refaire" — той
// самий порядок величини, що межа verdict-у "Très bien !" нижче (одна й та
// сама межа навмисно: "ще не Très bien" і "варто повторити" — те саме
// судження). Винесено в константу, щоб легко змінити лише в одному місці.
export const BILAN_REDO_THRESHOLD_PERCENT = 70;

// Межі verdict-у — ЄДИНЕ місце для порогів (задача просить саме це), легко
// змінити. Перевіряються згори вниз, перший, що підходить (percent >= min),
// виграє — порядок елементів масиву важливий. trophy — ім'я файла
// /public/trophies/<trophy>.webp (задача "map by the verdict thresholds
// already used… not by a second copy of the numbers": один масив, одне
// джерело правди і для тексту вердикту, і для картинки кубка — жодних
// власних percent-меж десь іще).
export const BILAN_VERDICT_THRESHOLDS = [
  { min: 90, label: "Excellent !", trophy: "excellent" },
  { min: BILAN_REDO_THRESHOLD_PERCENT, label: "Très bien !", trophy: "tres-bien" },
  { min: 50, label: "Bien", trophy: "bien" },
  { min: 0, label: "À retravailler", trophy: "a-retravailler" },
] as const;

// Вердикт — ЗАВЖДИ французькою (задача: "verdict ALWAYS French, never
// translated"), незалежно від ui_lang продукту — тому НЕ через i18n-словники
// (uk/fr/en.ts вимагають рядок для КОЖНОЇ мови, тут навмисно один і той же
// текст для всіх). frenchNbsp (нерозривний пробіл перед "!") застосовує
// викликач (bilan-card.tsx), не тут — ця функція лише вибирає рядок.
export function bilanVerdict(percent: number): string {
  for (const threshold of BILAN_VERDICT_THRESHOLDS) {
    if (percent >= threshold.min) return threshold.label;
  }
  return BILAN_VERDICT_THRESHOLDS[BILAN_VERDICT_THRESHOLDS.length - 1].label;
}

// Ім'я файла кубка для поточного вердикту — ТОЙ САМИЙ прохід по ТОМУ
// САМОМУ масиву, що bilanVerdict вище (не друга копія порогів 90/70/50/0).
export function bilanTrophyImage(percent: number): string {
  for (const threshold of BILAN_VERDICT_THRESHOLDS) {
    if (percent >= threshold.min) return threshold.trophy;
  }
  return BILAN_VERDICT_THRESHOLDS[BILAN_VERDICT_THRESHOLDS.length - 1].trophy;
}

// Найближче кратне 0.5 — ТА САМА формула, що roundToHalf (format-points.ts)
// і pluralizePoints (pluralize-points.ts); навмисна КОПІЯ, не імпорт — цей
// файл чистий (без React/Supabase/i18n), а format-points.ts тягне t()/
// plural()/pluralizePoints. "Знайти причину 16 проти 16,5" (задача-фікс):
// computeTaskBest має ДВА шляхи підрахунку pointsEarned одного завдання —
// block_progress (точні бали) і, для рядків прогресу СТАРІШИХ за міграцію
// 0063 (чи де block_progress порожній), fallback best_score/score —
// ЦІЛИЙ відсоток (0-100), перемножений назад на pointsPossible: `pointsPossible
// * bestPercent / 100` (scene-summary.ts, computeTaskBest). Для
// pointsPossible, що не ділиться рівно на 100/4 (типові "непарні" суми
// балів із кількох vocab-пунктів), це дає ДОВІЛЬНИЙ дробовий хвіст —
// напр. pointsPossible=37, bestPercent=55 -> 20.35, НЕ кратне 0.5. Сума
// кількох таких завдань (buildSceneSummary) і дає "сирі" 123.8-подібні
// earned, які formatScoreLocalized (ЛИШЕ для показу) округлює до
// найближчих 0.5 і показує як "124" — але pointsToNextVerdict раніше
// рахував N від ЦЬОГО СИРОГО 123.8, не від показаних "124", звідки й
// розбіжність "16 проти 16,5" (задача). Фікс — округлити ОБИДВІ суми до
// 0.5 ОДИН РАЗ тут, у buildSceneSummary, і звідти й percent/вердикт, і
// pointsEarned/pointsPossible у поверненому SceneSummary (те, що
// показує formatScoreLocalized) — ОДНЕ і те саме округлене число всюди,
// а не повторне (і, як тут, по-різному застосоване) округлення в кожного
// викликача окремо.
function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

// null — "не рендерити BILAN взагалі" (задача, крок 3): або в сцені немає
// жодного завдання з балами (possible<=0), або студент іще нічого не здавав
// (жодного progress-рядка серед гардованих завдань).
//
// Задача-редизайн "Bilan: remove exercise list" прибрала tasksToRedo/
// allMastered (список "Exercices à refaire" і кнопку більше не рендерять —
// SceneSummaryTask як тип теж прибраний, ніхто інший його не імпортував,
// звірено grep'ом): per-task percent/attempted рахувались лише для сортування
// того списку, тож тепер досить самих сум pointsEarned/pointsPossible.
export function buildSceneSummary(tasks: SceneSummaryTaskInput[]): SceneSummary | null {
  const computed = tasks.filter((t) => isGradableTaskType(t.taskType)).map((t) => {
    const { pointsPossible, pointsEarned, attempted } = computeTaskBest(t.taskType, t.config, t.progress);
    return { pointsPossible, pointsEarned, attempted };
  });

  const rawPointsPossible = computed.reduce((sum, t) => sum + t.pointsPossible, 0);
  const rawPointsEarned = computed.reduce((sum, t) => sum + t.pointsEarned, 0);
  const anyAttempted = computed.some((t) => t.attempted);

  if (rawPointsPossible <= 0 || !anyAttempted) return null;

  // Округлено ОДИН РАЗ тут (коментар roundToHalf вище) — percent/вердикт
  // і pointsToNextVerdict (bilan-card.tsx, отримує саме ЦІ поля) рахують
  // від ТОГО САМОГО числа, яке потім показує formatScoreLocalized.
  const pointsEarned = roundToHalf(rawPointsEarned);
  const pointsPossible = roundToHalf(rawPointsPossible);

  const percent = Math.round((100 * pointsEarned) / pointsPossible);
  const allAttempted = computed.every((t) => t.attempted);

  return { pointsEarned, pointsPossible, percent, allAttempted };
}

// Найменше кратне 0.5, не менше за x (з epsilon-запасом проти float-хвостів
// типу 15.799999999999997) — скільки БАЛІВ (не "скільки відсотків") реально
// бракує, рахуючи в тих самих одиницях, що й сама картка показує (бали, не
// відсотки, задача "no percentages anywhere in this block").
function roundUpToHalf(x: number): number {
  const EPS = 1e-9;
  return Math.ceil(x / 0.5 - EPS) * 0.5;
}

export type PointsToNextVerdict = { points: number; labelNoBang: string };

// "Ще N балів до «Bien»" — N має бути НАЙМЕНШИМ кратним 0.5, при якому
// Math.round(100*(earned+N)/possible) досягає порогу СЛІДУЮЧОГО вердикту
// (та сама формула округлення, що bilanVerdict/percent вище, навмисно
// узгоджена: інакше показаний відсоток і "ще скільки балів" могли б
// розходитись на межі). Math.round(v)>=T точно тоді, коли v>=T-0.5 (round
// округляє x.5 ВГОРУ) — тож рівно стільки earned потрібно, щоб
// 100*earned/possible сягнуло (T-0.5)/100*possible; "скільки ще" —
// різниця з уже заробленим, округлена ВГОРУ до 0.5 (половинки балів —
// найменша одиниця, яку система рахує, formatScore/pluralizePoints).
//
// idx<=0 (вже на топовому вердикті, 90%+) — null, підказки нема (задача
// "No hint at the top grade"). labelNoBang — назва вердикту БЕЗ "!"
// (задача: "the next verdict label without its exclamation mark") —
// лише "Excellent !"/"Très bien !" мають "!", "Bien"/"À retravailler" і
// так без нього, regex безпечний для обох випадків.
export function pointsToNextVerdict(pointsEarned: number, pointsPossible: number): PointsToNextVerdict | null {
  if (pointsPossible <= 0) return null;
  const percent = Math.round((100 * pointsEarned) / pointsPossible);
  const idx = BILAN_VERDICT_THRESHOLDS.findIndex((th) => percent >= th.min);
  if (idx <= 0) return null;

  const next = BILAN_VERDICT_THRESHOLDS[idx - 1];
  const earnedNeeded = ((next.min - 0.5) / 100) * pointsPossible;
  const points = roundUpToHalf(earnedNeeded - pointsEarned);
  if (points <= 0) return null;

  return { points, labelNoBang: next.label.replace(/\s*!$/, "") };
}
