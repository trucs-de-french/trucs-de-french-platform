"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye } from "lucide-react";
import { useStudentPreview } from "@/lib/use-student-preview";
import { ImportVocabPanel } from "../../../../tasks/import-vocab-panel";
import {
  BULK_VOCAB_TASK_TYPES,
  STRIP_ARTICLES_DEFAULT,
  type BulkVocabTaskType,
} from "@/lib/exercises/task-config-builder";
import { TASK_TYPE_LABELS, TASK_TYPE_DESCRIPTIONS } from "@/lib/exercises/task-type-meta";
import { TaskTypeIconBadge } from "@/lib/exercises/task-type-icon-badge";
import { StripArticlesToggle } from "../../../../tasks/strip-articles-toggle";
import type { LetterHideMode } from "@/lib/exercises/letter-hide";
import { normalizePartOfSpeech } from "@/lib/vocab-categories";
import type { DistributeMode } from "@/lib/exercises/build-blocks-config";
import type { VocabItem } from "@/lib/vocab";
import { pluralizeExercisesAccusative } from "@/lib/pluralize-exercises";
import { SAVE_PILL_CLASS } from "../../../../save-pill-style";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT, HINT_TEXT } from "@/lib/typography-styles";

const STEP_HEADING_CLASS = "font-heading text-[20px] font-bold leading-tight text-gray-800";
const FORM_ID = "bulk-from-vocab-form";

type ImportedWord = {
  word: string;
  translation: string;
  image_url?: string;
  partOfSpeech?: string | null;
};

// Сітка на 1-2 слова технічно згенерується (генератор не падає), але
// виглядає як завдання заради завдання — лише попередження, не блокування.
const MIN_WORDS_FOR_GRID = 3;

// flip_cards — самостійний тип без правильної відповіді (не оцінюється,
// той самий принцип, що вже в types.ts) — єдиний із 7 без поля "Бали".
const NO_POINTS_TYPES = new Set<BulkVocabTaskType>(["flip_cards"]);

// Типи, де КОЖЕН елемент — обов'язково пара слово+переклад (той самий
// список, що PAIR_TYPES у task-config-fields.tsx, лише тут окремий, бо
// призначення інше: там — яку колонку показати в ImportVocabPanel, тут —
// чи вистачає перекладів для повноцінних пар при масовому створенні).
const PAIR_TYPES = new Set<BulkVocabTaskType>(["matching", "table_fill", "flip_cards"]);

type TypeState = {
  checked: boolean;
  points: number;
  letterHideMode: LetterHideMode;
  crosswordClueStyle: "short" | "long";
  stripArticles: boolean;
  // Лише для word_search/crossword (ЕТАП C/3) — радіо "Розподіл слів по
  // блоках"; решта типів це поле просто не читають.
  distributeMode: DistributeMode;
};

function defaultTypeState(type: BulkVocabTaskType): TypeState {
  return {
    checked: false,
    points: 1,
    letterHideMode: "default",
    crosswordClueStyle: "short",
    stripArticles: STRIP_ARTICLES_DEFAULT[type] ?? false,
    distributeMode: "optimize",
  };
}

const DISTRIBUTE_MODE_OPTIONS: { mode: DistributeMode; label: string }[] = [
  { mode: "optimize", label: "Перемішати (найкраща сітка)" },
  { mode: "order", label: "За порядком у скрипті" },
  { mode: "category", label: "За категоріями" },
];

const LETTER_HIDE_OPTIONS: { mode: LetterHideMode; label: string }[] = [
  { mode: "default", label: "~40%" },
  { mode: "vowels", label: "Голосні" },
  { mode: "every_second", label: "Кожну другу" },
];

const CROSSWORD_CLUE_STYLES = [
  { style: "short" as const, label: "Коротка" },
  { style: "long" as const, label: "Довга (речення)" },
];

// Один майстер на одній сторінці (не справжній покроковий wizard із
// навігацією між кроками) — "Крок 1"/"Крок 2" тут лише заголовки секцій:
// увесь вибір (слова + типи + налаштування) живе в ОДНІЙ формі й сабмітиться
// одним кліком наприкінці, той самий принцип, що вже TaskConfigFields
// (довга одна форма, не багатосторінковий процес).
export function BulkFromVocabForm({
  action,
  productId,
  sceneId,
  taskGroupId,
  anchor,
  sceneVocab,
}: {
  action: (formData: FormData) => void;
  productId: string;
  sceneId: string;
  taskGroupId: string | null;
  anchor: string | null;
  sceneVocab: VocabItem[];
}) {
  // "До сцени" — той самий якір, куди приведе й сам сабміт
  // (bulkCreateTasksFromVocab, admin/tasks/actions.ts) — звідки прийшли,
  // туди й веде кнопка. "Переглянути як студент" — студентська сторінка
  // сцени, де з'являться нові вправи; якір на блок, лише коли вправи йдуть
  // у вже наявний task_group (той самий принцип, що tasks/[taskId]/
  // page.tsx studentHref для task.task_group_id).
  const backHref = `/admin/courses/${productId}/scenes/${sceneId}${anchor ? `#${anchor}` : ""}`;
  const studentHref = taskGroupId
    ? `/courses/${productId}/scenes/${sceneId}#group-${taskGroupId}`
    : `/courses/${productId}/scenes/${sceneId}`;

  const [selectedWords, setSelectedWords] = useState<ImportedWord[]>([]);
  const [typeState, setTypeState] = useState<Record<BulkVocabTaskType, TypeState>>(
    () =>
      Object.fromEntries(BULK_VOCAB_TASK_TYPES.map((t) => [t, defaultTypeState(t)])) as Record<
        BulkVocabTaskType,
        TypeState
      >
  );

  function updateType(type: BulkVocabTaskType, patch: Partial<TypeState>) {
    setTypeState((prev) => ({ ...prev, [type]: { ...prev[type], ...patch } }));
  }

  // Скільки з обраних слів узагалі без перекладу — для попередження/
  // деактивації парних типів (matching/table_fill/flip_cards) нижче.
  const missingTranslationCount = selectedWords.filter((w) => !w.translation.trim()).length;

  function isTypeActive(type: BulkVocabTaskType): boolean {
    if (!PAIR_TYPES.has(type) || selectedWords.length === 0) return true;
    return missingTranslationCount < selectedWords.length;
  }

  // Чи хоч одне обране слово має категорію (частину мови зі скрипту) —
  // "За категоріями" (word_search/crossword) доступне лише тоді.
  const categorizedCount = new Set(
    selectedWords.map((w) => normalizePartOfSpeech(w.partOfSpeech)).filter((pos): pos is NonNullable<typeof pos> => pos !== null)
  ).size;
  const categoryDistributeAvailable = categorizedCount > 0;

  // isTypeActive, не лише s.checked — якщо студентка спершу відмітила
  // парний тип, а тоді прибрала переклади з усіх слів, чекбокс стає
  // disabled (нижче), але сам React-стан checked міг лишитись true: тип не
  // повинен рахуватись у список створення, навіть якщо DOM-чекбокс
  // заблокований, а не знято програмно.
  const selectedTypes = BULK_VOCAB_TASK_TYPES.filter((t) => typeState[t].checked && isTypeActive(t));
  // Рівно одна вправа на обраний тип — для word_search/crossword слова, що
  // не влізли в один блок, автоматично йдуть у наступний (splitWordsIntoBlocks,
  // build-blocks-config.ts), а не в окрему вправу.
  const taskCount = selectedTypes.length;
  const canSubmit = selectedWords.length > 0 && taskCount > 0;

  // Форма для server action — та сама розкладка полів, що VocabWordInput/
  // BulkTypeSelection у tasks/actions.ts (bulkCreateTasksFromVocab).
  const selectedWordsForServer = selectedWords.map((w) => ({
    word: w.word,
    translation: w.translation,
    imageUrl: w.image_url,
    partOfSpeech: w.partOfSpeech,
  }));
  const { pending: previewPending, handleClick: handlePreviewClick } = useStudentPreview(productId, studentHref);

  const selections = selectedTypes.map((type) => ({
    type,
    points: NO_POINTS_TYPES.has(type) ? undefined : typeState[type].points,
    letterHideMode: type === "letter_gaps" ? typeState[type].letterHideMode : undefined,
    crosswordClueStyle: type === "crossword" ? typeState[type].crosswordClueStyle : undefined,
    // letter_gaps не прибирає артикль узагалі (він завжди лишається видимим,
    // лише захищений від приховування) — buildConfigFromVocab однаково
    // ігнорує stripArticles для цього типу, але не надсилаємо його явно, щоб
    // не створювати враження, ніби перемикач для letter_gaps щось важить.
    stripArticles: type === "letter_gaps" ? undefined : typeState[type].stripArticles,
    distributeMode:
      type === "word_search" || type === "crossword"
        ? typeState[type].distributeMode === "category" && !categoryDistributeAvailable
          ? "optimize"
          : typeState[type].distributeMode
        : undefined,
  }));

  return (
    // Fragment — .task-sticky-bar тепер СИБЛІНГ ПІСЛЯ форми (не всередині
    // неї), той самий принцип, що SaveForm actionBarVariant="flush"
    // (save-form.tsx): бар інакше успадкував би padding/border картки
    // форми (p-4 нижче) замість лежати впритул до справжнього краю
    // .cabinet-panel. Кнопка-сабміт пов'язана з формою через HTML-атрибут
    // form= (не вкладеність у React-дерево) — SubmitButton/useFormStatus
    // тут не підійшов би (потребує БУТИ нащадком <form>, не лише
    // DOM-асоціації через form=).
    <>
      <form
        id={FORM_ID}
        action={action}
        className="mt-4 flex flex-col gap-6 rounded-lg border border-gray-100 bg-white p-4 shadow-sm dark:border-neutral-700 dark:bg-neutral-800"
      >
      <input type="hidden" name="product_id" value={productId} />
      <input type="hidden" name="scene_id" value={sceneId} />
      {taskGroupId && <input type="hidden" name="task_group_id" value={taskGroupId} />}
      {anchor && <input type="hidden" name="anchor" value={anchor} />}
      <input type="hidden" name="selected_words" value={JSON.stringify(selectedWordsForServer)} readOnly />
      <input type="hidden" name="selections" value={JSON.stringify(selections)} readOnly />

      <div className="flex flex-col gap-2">
        <h2 className={STEP_HEADING_CLASS}>Крок 1: слова</h2>
        <ImportVocabPanel sceneVocab={sceneVocab} onSelectionChange={setSelectedWords} />
      </div>

      <div className="flex flex-col gap-3">
        <h2 className={STEP_HEADING_CLASS}>Крок 2: типи</h2>
        {BULK_VOCAB_TASK_TYPES.map((type) => {
          const s = typeState[type];
          const isGridType = type === "word_search" || type === "crossword";
          const showGridWarning = s.checked && isGridType && selectedWords.length > 0 && selectedWords.length < MIN_WORDS_FOR_GRID;
          const typeActive = isTypeActive(type);
          const showSomeMissingTranslation =
            PAIR_TYPES.has(type) && typeActive && missingTranslationCount > 0;

          return (
            <div
              key={type}
              className={`rounded-md border p-3 ${
                !typeActive
                  ? "border-gray-100 opacity-60 dark:border-neutral-700"
                  : s.checked
                    ? "border-brand bg-brand/5 dark:border-brand dark:bg-neutral-800"
                    : "border-gray-100 dark:border-neutral-700"
              }`}
            >
              <label
                className={`flex items-start gap-2 ${typeActive ? "cursor-pointer" : "cursor-not-allowed"}`}
                title={typeActive ? undefined : "У жодного з обраних слів немає перекладу"}
              >
                <input
                  type="checkbox"
                  checked={s.checked && typeActive}
                  disabled={!typeActive}
                  onChange={(e) => updateType(type, { checked: e.target.checked })}
                  className="mt-1"
                />
                <span className="flex flex-1 items-start gap-2">
                  <TaskTypeIconBadge type={type} size="xs" />
                  <span className="flex flex-col">
                    <span className="text-sm font-medium">{TASK_TYPE_LABELS[type]}</span>
                    <span className={HINT_TEXT}>{TASK_TYPE_DESCRIPTIONS[type]}</span>
                  </span>
                </span>
              </label>

              {s.checked && (
                <div className="mt-2 flex flex-wrap items-end gap-3 pl-6">
                  {!NO_POINTS_TYPES.has(type) && (
                    <div className="flex flex-col gap-1">
                      <label className={LABEL_TEXT}>Бали</label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={s.points}
                        onChange={(e) => updateType(type, { points: Number(e.target.value) || 0 })}
                        className={`${INPUT_BORDER} w-20 px-2 py-1 text-sm`}
                      />
                    </div>
                  )}

                  {type === "letter_gaps" && (
                    <div className="flex flex-col gap-1">
                      <label className={LABEL_TEXT}>Приховати літери</label>
                      <div className="flex gap-1">
                        {LETTER_HIDE_OPTIONS.map(({ mode, label }) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => updateType("letter_gaps", { letterHideMode: mode })}
                            className={`rounded border px-2 py-1 text-xs ${
                              s.letterHideMode === mode
                                ? "border-brand bg-brand/10 text-brand"
                                : "border-gray-200 text-neutral-600 dark:border-neutral-700 dark:text-neutral-400"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {type === "crossword" && (
                    <div className="flex flex-col gap-1">
                      <label className={LABEL_TEXT}>Стиль підказки</label>
                      <div className="flex gap-1">
                        {CROSSWORD_CLUE_STYLES.map(({ style, label }) => (
                          <button
                            key={style}
                            type="button"
                            onClick={() => updateType("crossword", { crosswordClueStyle: style })}
                            className={`rounded border px-2 py-1 text-xs ${
                              s.crosswordClueStyle === style
                                ? "border-brand bg-brand/10 text-brand"
                                : "border-gray-200 text-neutral-600 dark:border-neutral-700 dark:text-neutral-400"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {type !== "letter_gaps" && (
                    <StripArticlesToggle
                      checked={s.stripArticles}
                      onChange={(value) => updateType(type, { stripArticles: value })}
                    />
                  )}

                  {type === "letter_gaps" && (
                    <p className={HINT_TEXT}>Артикль лишається видимим і ніколи не приховується.</p>
                  )}

                  {isGridType && (
                    <div className="flex flex-col gap-1">
                      <label className={LABEL_TEXT}>Розподіл слів по блоках</label>
                      <div role="radiogroup" aria-label="Розподіл слів по блоках" className="flex flex-wrap gap-2">
                        {DISTRIBUTE_MODE_OPTIONS.filter((o) => o.mode !== "category" || categoryDistributeAvailable).map(
                          ({ mode, label }) => (
                            <label key={mode} className="flex items-center gap-1 text-xs">
                              <input
                                type="radio"
                                name={`${type}_distribute_mode`}
                                checked={s.distributeMode === mode}
                                onChange={() => updateType(type, { distributeMode: mode })}
                              />
                              {mode === "category" ? `${label} (${categorizedCount})` : label}
                            </label>
                          )
                        )}
                      </div>
                      <p className={HINT_TEXT}>
                        Одна вправа — слова автоматично діляться на блоки (менші сітки, зручні на телефоні).
                      </p>
                    </div>
                  )}
                </div>
              )}

              {showGridWarning && (
                <p className="mt-2 pl-6 text-xs text-amber-600 dark:text-amber-400">
                  ⚠ Обрано менше {MIN_WORDS_FOR_GRID} слів — {type === "word_search" ? "філворд" : "кросворд"} матиме
                  сенс лише за більшої кількості.
                </p>
              )}

              {showSomeMissingTranslation && (
                <p className="mt-2 pl-6 text-xs text-amber-600 dark:text-amber-400">
                  ⚠ Слів без перекладу: {missingTranslationCount} — пари будуть неповними.
                </p>
              )}

              {!typeActive && (
                <p className="mt-2 pl-6 text-xs text-neutral-500 dark:text-neutral-500">
                  Недоступно — у жодного з обраних слів немає перекладу.
                </p>
              )}
            </div>
          );
        })}
      </div>

      </form>

      {/* Задача "fixed bottom bar and no top link" — той самий .task-
          sticky-bar/.task-sticky-outline-pill шелл, що task-group-sticky-
          actions.tsx/сторінка задачі (SaveForm actionBarVariant="flush") —
          СИБЛІНГ ПІСЛЯ форми (коментар над <form> вище), кнопка-сабміт
          пов'язана через form={FORM_ID}, не вкладеність. */}
      <div className="task-sticky-bar">
        <button
          type="submit"
          form={FORM_ID}
          disabled={!canSubmit}
          className={SAVE_PILL_CLASS}
        >
          {`Створити ${taskCount} ${pluralizeExercisesAccusative(taskCount)}`}
        </button>
        <Link href={backHref} className="task-sticky-outline-pill" aria-label="До сцени" title="До сцени">
          <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
          <span className="task-sticky-pill-label">До сцени</span>
        </Link>
        <button
          type="button"
          onClick={handlePreviewClick}
          disabled={previewPending}
          className="task-sticky-outline-pill"
          aria-label="Переглянути як студент"
          title="Переглянути як студент"
        >
          <Eye size={17} strokeWidth={2.4} aria-hidden="true" />
          <span className="task-sticky-pill-label">Переглянути як студент</span>
        </button>
      </div>
    </>
  );
}
