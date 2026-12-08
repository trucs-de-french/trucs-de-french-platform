"use client";

import { useState, useEffect, useMemo } from "react";
import type {
  ChronologicalOrderPublic,
  ChronologicalOrderDetail,
  ChronologicalOrderAnswer,
  GradeResult,
} from "@/lib/exercises/types";
import { ImageOrPlaceholder } from "@/components/image-or-placeholder";
import { ImageZoomBadge } from "./image-zoom-badge";
import { ImageLightbox } from "./image-lightbox";
import { useExerciseCheck } from "./use-exercise-check";
import { usePracticeCheck } from "./use-practice-check";
import { WHOLE_TASK_ITEM_ID } from "@/lib/exercises/error-review";
import { DEFAULT_INSTRUCTIONS, DEFAULT_TRANSLATION_EN, taskTranslationLine } from "@/lib/exercises/default-instructions";
import { HintBulb } from "./hint-bulb";
import { TaskInstructionLine, PointsPill, HintPill } from "./task-panel-header";
import { hintExplanationText } from "./hint-explanation";
import { sanitizeInstructionsHtml } from "@/lib/sanitize-instructions-html";
import { frenchNbspHtml } from "@/lib/text/french-typography";
import { BlockTabs } from "./block-navigation";
import {
  ANSWER_CHIP_DEFAULT,
  COMPACT_IMAGE_GRID,
  COMPACT_IMAGE_CARD,
  COMPACT_IMAGE_FRAME,
  COMPACT_IMAGE_FILL,
  ITEM_NUMBER_BADGE,
} from "./answer-card-style";
import { BUTTON_CHECK } from "@/lib/button-styles";
import { EXERCISE_STACK, EXERCISE_BODY_ITEMS_GAP } from "@/lib/spacing";
import { RESULT_MESSAGE_CLASS } from "./score-style";
import { TaskResult, RowPointsTab, shouldShowRowScorePill, rowResultAriaLabel } from "./task-result";
import { PracticeAttemptFooter } from "./practice-attempt-footer";
import { headerPointsState } from "@/lib/exercises/header-points";
import { unevenPointsFlags } from "@/lib/exercises/uneven-points";
import { useCheckConfirm, CheckConfirmBar } from "./check-confirm";
import { useT } from "@/lib/i18n/context";
import { frenchNbsp } from "@/lib/text/french-typography";

// Режим практики "Робота над помилками" (пілот, частина 7, хвиля 3) — той
// самий принцип whole, що ReorderPracticeProps (reorder.tsx): ЦІЛЕ завдання
// як один елемент (WHOLE_TASK_ITEM_ID, error-review.ts).
export type ChronologicalOrderPracticeProps = { whole: true; failedAttempts: Record<string, number> };

// Літерні позначки (A, B, C...) тепер використовують спільний
// .item-number-badge (26px градієнтний кружок) — та сама форма, що й
// порядкові номери інших типів вправ, попри те, що тут це літера, не
// число (клас лише про форму/колір/шрифт, вміст байдужий).

// Мітка показу (A, B, C...) рахується на льоту з індексу вже перемішаного
// config.items — публічний тип свідомо не зберігає її окремо (див.
// ChronologicalOrderPublic у types.ts). Після Z переходить на AA, AB... —
// той самий принцип, що назви колонок у таблиці, про всяк випадок для
// вправ з >26 елементами (малоймовірно, але дешево покрити).
function indexToLabel(index: number): string {
  let n = index;
  let label = "";
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}

// Елементи toggle-картки "Правильні відповіді", відсортовані за
// correctPosition (сервер, grade.ts) — незалежно від того, у якому порядку
// студент їх бачив/вводив. detail.content для mode:"image"/"mixed" — URL
// картинки (детейл не містить підпису item.text, тож він береться окремо з
// initialItems за id), для mode:"text" — сам текст речення/слова.
function sortedByCorrectPosition(detail: ChronologicalOrderDetail) {
  return [...detail.items].sort((a, b) => a.correctPosition - b.correctPosition);
}

export function ChronologicalOrderExercise({
  taskId,
  config,
  plaqueText,
  pointsVisible,
  onResult,
  hidePoints,
  isDelf,
  practice,
}: {
  taskId: string;
  config: ChronologicalOrderPublic;
  plaqueText?: string;
  pointsVisible: boolean;
  onResult?: (result: GradeResult) => void;
  hidePoints?: boolean;
  // Пілюля балів картки (RowPointsTab) — лише в DELF (showItemPoints);
  // поза DELF лишається видимою лише на картках, чиї бали відрізняються
  // від типових у цій вправі (unevenPointsFlags нижче).
  isDelf?: boolean;
  practice?: ChronologicalOrderPracticeProps;
}) {
  const { t, lang } = useT();
  const unevenFlags = useMemo(() => unevenPointsFlags(config.items.map((it) => it.points)), [config.items]);
  const unevenById = useMemo(() => {
    const m = new Map<string, boolean>();
    config.items.forEach((it, i) => m.set(it.id, unevenFlags[i]));
    return m;
  }, [config.items, unevenFlags]);
  const anyItemPointsShown = isDelf || unevenFlags.some(Boolean);
  const itemsGapClass = anyItemPointsShown ? "gap-[22px]" : EXERCISE_BODY_ITEMS_GAP;
  const [positions, setPositions] = useState<Record<string, string>>({});
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const { submit, pending, result, error } = useExerciseCheck(taskId);
  const checkConfirm = useCheckConfirm();
  const answeredCount = config.items.filter((item) => positions[item.id]?.trim()).length;
  const singleDetail = result?.detail as ChronologicalOrderDetail | undefined;

  // Дублікати введених номерів (п.1 задачі) — порожні поля ігноруються, "4"
  // і "04" рахуються тим самим числом (Number(...) прибирає ведучі нулі/
  // пробіли). isDuplicateItem нижче додатково перевіряє !d (ще не
  // перевірено) у inputClass/lineSlotClass — після перевірки дублікат-стиль
  // не застосовується (п.5 задачі), навіть якщо positions і далі містить
  // дублікат. canonicalNumber — текст для показу в попередженні/класі,
  // завжди без ведучих нулів ("04" -> "4").
  function canonicalNumber(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return null;
    return String(n);
  }
  const duplicateNumbers = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of config.items) {
      const canonical = canonicalNumber(positions[item.id] ?? "");
      if (canonical === null) continue;
      counts.set(canonical, (counts.get(canonical) ?? 0) + 1);
    }
    return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([n]) => n));
  }, [positions, config.items]);
  // Текст попередження (п.3) — числа за зростанням, не за порядком введення
  // (стабільніше для студента, не "стрибає" залежно від того, яке поле
  // виправили останнім).
  const duplicateNumbersText = useMemo(
    () => [...duplicateNumbers].sort((a, b) => Number(a) - Number(b)).join(", "),
    [duplicateNumbers]
  );
  function isDuplicateItem(itemId: string): boolean {
    const canonical = canonicalNumber(positions[itemId] ?? "");
    return canonical !== null && duplicateNumbers.has(canonical);
  }

  // config.items приходить із sanitizeChronologicalOrder, яка тепер
  // перемішує deterministicShuffle(items, seed) — той самий seed (task.id)
  // дає ТОЙ САМИЙ порядок на кожен рендер (сервер, гідратація, і
  // router.refresh() у use-exercise-check.ts після "Перевірити"), тож
  // сам hydration-mismatch, що раніше тут міг виникнути через Math.random()
  // без seed, усунено на рівні sanitize.ts. useState-ініціалізатор нижче
  // лишається — захоплює показаний порядок ОДИН РАЗ при монтуванні заради
  // стабільності "до перевірки" (не реагує на сам re-render/resize/theme) і
  // стабільних міток A, B, C... (indexToLabel за позицією в ЦЬОМУ
  // захопленому масиві, не в живому config.items) — без цієї конкретної
  // гарантії сам факт, що тепер config.items детермінований, не звільняв
  // би від потреби "заморозити" порядок саме на момент монтування.
  const [initialItems] = useState(() => config.items);
  const initialLabelById = useMemo(
    () => new Map(initialItems.map((item, i) => [item.id, indexToLabel(i)])),
    [initialItems]
  );
  // Підпис картинки (mode: "mixed") для alt toggle-картки "Правильні
  // відповіді" нижче — ChronologicalOrderDetail.content не містить item.text,
  // тож беремо його тут за id із захопленого initialItems.
  const initialTextById = useMemo(
    () => new Map(initialItems.map((item) => [item.id, item.text])),
    [initialItems]
  );

  // Підказка вчительки (лампочка) на все завдання — той самий принцип, що
  // word-choice.tsx (27fd820): hintShown (перманентний, іде в hintUsed) і
  // hintVisible (лише поточна видимість) розділені, щоб згортання/повторне
  // відкриття блоку ніколи не могло вдруге зняти бали. Практика нижче
  // (isPractice) ці стани взагалі не використовує — лампочка там не
  // рендериться (п.6 задачі).
  const [hintShown, setHintShown] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);
  function toggleHintVisible() {
    setHintShown(true);
    setHintVisible((v) => !v);
  }

  // ==== Гілка практики (whole, частина 7, хвиля 3) — ЦІЛЕ завдання як
  // один елемент (WHOLE_TASK_ITEM_ID), той самий принцип, що reorder.tsx.
  const isPractice = !!practice;
  const practiceCheck = usePracticeCheck(taskId);
  const [practiceDetail, setPracticeDetail] = useState<ChronologicalOrderDetail | undefined>(undefined);
  const [practiceCorrect, setPracticeCorrect] = useState(false);
  const [practiceFailedAttempts, setPracticeFailedAttempts] = useState<Record<string, number>>(
    practice?.failedAttempts ?? {}
  );

  const detail = isPractice ? practiceDetail : singleDetail;
  const locked = isPractice ? practiceCorrect : !!result;
  useEffect(() => {
    if (!isPractice && result) onResult?.(result);
  }, [isPractice, result, onResult]);

  async function submitPractice() {
    const answer: ChronologicalOrderAnswer = {
      items: config.items.map((item) => ({
        itemId: item.id,
        position: Number(positions[item.id] ?? ""),
      })),
    };
    const r = await practiceCheck.check([WHOLE_TASK_ITEM_ID], answer);
    if (!r) return;
    const correct = r.results[0]?.correct ?? false;
    setPracticeCorrect(correct);
    setPracticeDetail(r.detail as ChronologicalOrderDetail | undefined);
    setPracticeFailedAttempts(r.failedAttempts);
    // Задача "unify attempt/reveal behaviour" — без автоматичного
    // розкриття (shouldAutoReveal, error-review.ts, завжди false), лише
    // кнопкою "Відповідь" (BUTTON_REVEAL_ANSWER, reveal(id, true)).
  }

  function updatePosition(itemId: string, value: string) {
    setPositions((prev) => ({ ...prev, [itemId]: value }));
  }

  function itemDetail(itemId: string) {
    return detail?.items.find((i) => i.id === itemId);
  }

  // Той самий лавандовий вигляд, що lineSlotClass (режим text) — раніше тут
  // був окремий золотий border-[rgba(217,183,101,.55)]/bg-white, через що
  // компактний Nº (image/mixed) виглядав інакше за текстовий. --empty/
  // --filled (без базового .chrono-number-slot — той задає 44px, compact
  // лишається на своєму h-10 w-12) несуть ОБИДВІ теми самі (.dark-дзеркало
  // в globals.css дає ті самі значення, що раніше були тут хардкодом).
  function inputClass(itemId: string) {
    const d = itemDetail(itemId);
    if (d) {
      return d.isCorrect
        ? "border-green-500 bg-green-50 dark:bg-green-950/30"
        : "border-red-500 bg-red-50 dark:bg-red-950/30";
    }
    // Дублікат (п.1-2 задачі) — лише ДО перевірки (d вище вже перехопив
    // after-check вітку), перебиває --filled (та сама пріоритетність, що й
    // звичайне "заповнено", бо дублікат за визначенням не порожній).
    if (isDuplicateItem(itemId)) return "chrono-number-slot--duplicate";
    const filled = !!positions[itemId]?.trim();
    return filled ? "chrono-number-slot--filled" : "chrono-number-slot--empty";
  }

  // Рамка+фон КАРТКИ (режим text, окрема картка на кожну фразу) після
  // перевірки — .chrono-phrase-row--correct/--incorrect (globals.css),
  // той самий зелений/червоний, що matching-card--correct/--incorrect
  // (border-green-500/bg-green-50, dark:bg-green-950/30 — рівно ті самі
  // RGBA, лише окремий клас, бо .glass-item-card (unlayered CSS) інакше
  // переміг би Tailwind-утиліту border-green-500/border-red-500 тієї ж
  // специфічності в каскаді шарів).
  function rowStateClass(itemId: string) {
    const d = itemDetail(itemId);
    if (!d) return "";
    return d.isCorrect ? "chrono-phrase-row--correct" : "chrono-phrase-row--incorrect";
  }

  // "line" (текстовий режим, слот праворуч картки) — додає базовий
  // .chrono-number-slot (44px/радіус/шрифт) поверх тих самих --empty/
  // --filled/correct/wrong класів, що тепер і inputClass вище (compact,
  // image/mixed): той не несе базовий клас (лишається на своєму h-10 w-12),
  // лише кольори/рамку/плейсхолдер тепер спільні з цією функцією.
  function lineSlotClass(itemId: string) {
    const d = itemDetail(itemId);
    if (d) {
      return d.isCorrect
        ? "chrono-number-slot border border-green-500 bg-green-50 dark:bg-green-950/30"
        : "chrono-number-slot border border-red-500 bg-red-50 dark:bg-red-950/30";
    }
    if (isDuplicateItem(itemId)) return "chrono-number-slot chrono-number-slot--duplicate";
    const filled = !!positions[itemId]?.trim();
    return `chrono-number-slot ${filled ? "chrono-number-slot--filled" : "chrono-number-slot--empty"}`;
  }

  // "Marie : « ... »" — якщо текст фрази починається з мітки виступаючого
  // за цим рівно форматом (пробіл-двокрапка-пробіл-французька лапка),
  // підсвічуємо її напівжирним (п.3б задачі), без зміни самих даних
  // (config.items[].content лишається одним рядком, як і було) — текст,
  // що не відповідає формату, рендериться так само, як і раніше (plain).
  function renderPhraseText(content: string) {
    const sepIndex = content.indexOf(" : «");
    if (sepIndex === -1) return frenchNbsp(content);
    const speaker = content.slice(0, sepIndex);
    const rest = content.slice(sepIndex);
    return (
      <>
        <span className="font-heading font-extrabold">{frenchNbsp(speaker)}</span>
        {frenchNbsp(rest)}
      </>
    );
  }

  // Коли пілюля (RowScorePill) схована (рядок ≤1 бал), поле-номер — єдиний
  // елемент відповіді цього рядка, тож воно отримує aria-label
  // "Правильно"/"Неправильно" на додачу до власного "Номер події N" (той
  // самий принцип, що matching-board.tsx).
  function numberInputAriaLabel(itemId: string, points: number, base: string) {
    const d = itemDetail(itemId);
    if (!d || shouldShowRowScorePill(points)) return base;
    return `${base}: ${rowResultAriaLabel(d.isCorrect, lang)}`;
  }

  function handleSubmit() {
    const answer: ChronologicalOrderAnswer = {
      items: config.items.map((item) => ({
        itemId: item.id,
        position: Number(positions[item.id] ?? ""),
      })),
      hintUsed: hintShown,
    };
    submit(answer);
  }

  function numberInput(
    itemId: string,
    variant: "wide" | "square" | "compact" | "line" = "wide",
    label?: string,
    points: number = 1,
  ) {
    // "line" — слот-картка режиму text (мокап задачі): 56x56 на десктопі,
    // 48x48 на мобільному, порожній/заповнений вигляд через
    // lineSlotClass — повністю ОКРЕМИЙ від "compact" (image/mixed), той
    // не зачіпається.
    if (variant === "line") {
      return (
        <input
          type="number"
          min={1}
          max={config.items.length}
          value={positions[itemId] ?? ""}
          onChange={(e) => updatePosition(itemId, e.target.value)}
          disabled={locked}
          placeholder="№"
          aria-label={numberInputAriaLabel(itemId, points, label ? t("aria.eventNumberLabeled", { label }) : t("aria.eventNumber"))}
          aria-invalid={isDuplicateItem(itemId) || undefined}
          className={lineSlotClass(itemId)}
        />
      );
    }
    // "compact" — лише щільна сітка image/mixed (НЕ торкається режиму text
    // вище): h-10 (40px) за замовчуванням покриває і дотик, і вузький
    // екран; sm:pointer-fine:h-8 (32px) звужує лише на реальному десктопі
    // з мишкою (sm+ ширина ТА pointer:fine) — на touch-екрані будь-якої
    // ширини лишається 40px. text-base (16px) завжди, щоб Safari не зумив
    // сторінку при фокусі на дотику (вимагає ≥16px), на десктопі це теж
    // ≥14px з запасом.
    if (variant === "compact") {
      return (
        <input
          type="number"
          min={1}
          max={config.items.length}
          value={positions[itemId] ?? ""}
          onChange={(e) => updatePosition(itemId, e.target.value)}
          disabled={locked}
          placeholder="№"
          aria-label={numberInputAriaLabel(itemId, points, label ? t("aria.eventNumberLabeled", { label }) : t("aria.eventNumber"))}
          aria-invalid={isDuplicateItem(itemId) || undefined}
          className={`h-10 w-12 rounded border text-center text-base sm:pointer-fine:h-8 ${inputClass(itemId)}`}
        />
      );
    }
    const sizeClass = variant === "square" ? "h-11 w-11 px-1 text-center" : "w-16 px-2 text-center";
    return (
      <input
        type="number"
        min={1}
        max={config.items.length}
        value={positions[itemId] ?? ""}
        onChange={(e) => updatePosition(itemId, e.target.value)}
        disabled={locked}
        placeholder="№"
        aria-invalid={isDuplicateItem(itemId) || undefined}
        className={`${sizeClass} rounded border py-1 text-sm ${inputClass(itemId)}`}
      />
    );
  }

  // Текст-підказка нумерації (дизайн B, задача M) — для image/mixed поле
  // підписане "n°" (рядок 358 нижче), для text такого підпису біля поля
  // нема (audit: лише буква-бейдж + текст + поле), тож формулювання інше.
  const numberingNoteText =
    config.mode === "text"
      ? t("chrono.numberingNoteText", { n: config.items.length })
      : t("chrono.numberingNoteCompact", { n: config.items.length });

  // Пілюля "N балів" у заголовку панелі — лише image/mixed (режим text уже
  // показує бали на рядку кожної картки через RowPointsTab, той самий
  // принцип, що pooled-score вправи з одним блоком). Без балів/пілюлі в
  // практиці.
  const totalPoints = config.items.reduce((sum, item) => sum + item.points, 0);
  // Пілюля балів — лише image/mixed (режим text має власний прогрес-рядок
  // "Заповнено X з N", свідоме рішення, не чіпається); завжди загальний
  // бал вправи, не змінюється після перевірки (earned sur possible +
  // статус-чіп — у підсумковому рядку TaskResult нижче, не тут).
  const headerPoints =
    config.mode !== "text" && !hidePoints && !isPractice
      ? headerPointsState(result?.pointsPossible ?? totalPoints, result?.pointsEarned, lang)
      : undefined;
  // Задача "Chronological order: static hint legend with editable text" —
  // ОКРЕМО від наявного чипа-розкриття config.hint (toggleHintVisible,
  // лампочка справа від інструкції) — та сама СТАТИЧНА пілюля-пояснення,
  // що в усіх інших типах із лампочкою (TaskPanelHeader/HintPill), просто
  // вставлена вручну (цей файл малює власний заголовок, не через
  // TaskPanelHeader). Та сама умова показу лампочки, що вже є вище
  // (!isPractice && config.hint) — "немає підказки взагалі" лишається
  // єдиною причиною не показувати її, без окремого резервування місця.
  const hintLegendText =
    !isPractice && config.hint
      ? config.hintLegend?.[lang]?.trim() || hintExplanationText("chronological_order", lang)
      : null;

  return (
    <div className={EXERCISE_STACK}>
      <BlockTabs plaqueText={plaqueText} />
      <div className="task-panel-header">
        {/* position:relative + лампочка absolute (той самий патерн, що
            word-card-number-row/pr-[52px] у letter-gaps.tsx) — РАНІШЕ
            лампочка була flex-sibling з items-start (принцип word-choice.tsx,
            27fd820): items-start вирівнює лампочку по верху, але НЕ рятує
            від того, що flex-рядок все одно розтягується на висоту
            найвищої дитини — 40px-кнопка (GOLD_CIRCLE_HIT_AREA_PADDING,
            hint-bulb.tsx) вища за один рядок тексту (~25px), тож ряд ставав
            ~42px замість висоти самого тексту, і це "зайве" опускало
            .chrono-order-note нижче (видимий збільшений відступ під
            заголовком лише коли є підказка). Absolute прибирає лампочку з
            потоку висоти геть — текстовий блок сам займає рівно свою
            висоту, pr-[52px] (40px кнопка + 12px відступ, як у
            letter-gaps.tsx) лишає місце, щоб текст переносився ДО лампочки,
            не під неї. Практика (isPractice) лампочку не показує взагалі
            (п.6 задачі) — той самий `!isPractice && config.hint`. */}
        <div className="relative">
          <div className={!isPractice && config.hint ? "pr-[52px]" : ""}>
            <TaskInstructionLine
              fr={frenchNbspHtml(
                sanitizeInstructionsHtml(config.instructions ?? DEFAULT_INSTRUCTIONS.chronological_order.instruction)
              )}
              uk={(() => {
                const translation = taskTranslationLine({ uk: config.subInstructions, en: config.subInstructionsEn }, lang, {
                  uk: DEFAULT_INSTRUCTIONS.chronological_order.subInstruction,
                  en: DEFAULT_TRANSLATION_EN.chronological_order,
                });
                return translation ? frenchNbspHtml(sanitizeInstructionsHtml(translation)) : undefined;
              })()}
            />
          </div>
          {!isPractice && config.hint && (
            <HintBulb
              state={hintShown ? "used" : "available"}
              onClick={toggleHintVisible}
              label={t("chrono.hintWholeTask")}
              ariaExpanded={hintVisible}
              className="absolute right-0 top-0.5 shrink-0"
            />
          )}
        </div>
        <p className="chrono-order-note">
          <span className="chrono-order-note-badge" aria-hidden="true">
            n°
          </span>
          {numberingNoteText}
        </p>
        {/* Задача "Exercise-level hint panel (mobile): normal flow, full
            height, no overlap with instructions" — DOM-порядок: чип
            підказки тепер ПІСЛЯ інструкції "n°... Впишіть у поле" (раніше
            стояв МІЖ основною інструкцією й нею), перед пілюлею балів/
            рядком прогресу нижче (п.3 задачі). Сам чип і його
            показ/приховування (hintVisible/toggleHintVisible) не
            змінюються. */}
        {!isPractice && config.hint && hintVisible && (
          <div role="status" aria-live="polite" className="word-choice-hint-chip">
            <HintBulb state="available" as="span" className="word-choice-hint-chip-bulb" />
            <span className="word-choice-hint-chip-text">{config.hint}</span>
          </div>
        )}
        {config.mode === "text" ? (
          // Рядок прогресу (п.2 задачі) — лише режим text: пілюля
          // "Заповнено X з N" (X = answeredCount, те саме, що й кнопка
          // "Перевірити" нижче вже рахує) + смужка-бар, той самий gradient
          // #5a55e6→#3b36c4, що й .chrono-order-note-badge/.item-number-
          // badge вище (не новий колір). Власна нижня лінія замінює
          // task-panel-header-divider для цього режиму (п.2: "Thin hairline
          // below" — рівно під цим рядком, не над ним вдруге).
          <>
            {hintLegendText && (
              <div className="task-panel-pills-row">
                <div className="task-panel-pills-left">
                  <HintPill text={hintLegendText} />
                </div>
              </div>
            )}
            <div className="chrono-progress-row">
            <span className="chrono-progress-pill">
              {t("chrono.filledOfTotal", { n: answeredCount, m: config.items.length })}
            </span>
            <div
              className="chrono-progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={config.items.length}
              aria-valuenow={answeredCount}
              aria-label={t("aria.filledFields")}
            >
              <div
                className="chrono-progress-fill"
                style={{ width: `${config.items.length > 0 ? (answeredCount / config.items.length) * 100 : 0}%` }}
              />
            </div>
            {/* Попередження про дублікати (п.3 задачі) — лише ДО перевірки
                (locked — те саме !!result/practiceCorrect, що ховає й сам
                дублікат-стиль полів вище, п.5): зникає разом із самим
                дублікатом, коли студент виправляє поле, а не лишається
                "застарілим" повідомленням. Рядок з'являється/зникає в
                звичайному потоці (не зарезервоване місце) — сам рядок
                напряму прив'язаний до дії студента (ввести/виправити
                дублікат), тож зсув контенту під ним очікуваний, той самий
                принцип, що звичайне повідомлення валідації форми. */}
            {duplicateNumbers.size > 0 && !locked && (
              <p className="chrono-duplicate-warning" role="status" aria-live="polite">
                {t("chrono.duplicateNumbers", { numbers: duplicateNumbersText })}
              </p>
            )}
            </div>
          </>
        ) : (
          <>
            {(headerPoints || hintLegendText) && (
              <div className="task-panel-pills-row">
                <div className="task-panel-pills-left">
                  {headerPoints && <PointsPill text={headerPoints.pointsText} />}
                  {hintLegendText && <HintPill text={hintLegendText} />}
                </div>
              </div>
            )}
            <div className="task-panel-header-divider" data-header-divider="" />
          </>
        )}
      </div>

      {config.mode === "image" || config.mode === "mixed" ? (
        // Щільна сітка: 3/4/5 колонок за брейкпоінтами, gap-2 — щоб 10+
        // картинок вміщались на екран майже без прокрутки (попередня
        // версія — 2/3 колонки з великим квадратом (до 12rem) — і 10
        // елементів розтягувались на кілька екранів прокрутки).
        <div className={COMPACT_IMAGE_GRID}>
          {initialItems.map((item) => {
            const label = initialLabelById.get(item.id) ?? "";
            return (
              <div
                key={item.id}
                className={`${COMPACT_IMAGE_CARD} ${ANSWER_CHIP_DEFAULT}`}
              >
                {/* overflow-hidden + img absolute inset-0 — <img> більше не
                    задає власну висоту через проценти (h-full проти
                    батька, чия висота похідна від aspect-square, давало
                    нестабільний розрахунок і картинка "наповзала" на
                    рядок номера нижче). inset-0 завжди прилягає рівно до
                    країв найближчого position:relative предка — без
                    відсоткового розв'язання, тому немає залежності від
                    self-stretch (видалено — він нічого корисного не
                    додавав: width тут і так "100%", не "auto", align-self
                    на явний відсоток не впливає, а в парі з aspect-square
                    саме він і провокував непослідовний розрахунок хіпотетичного
                    cross-size ДО застосування max-width, звідки квадрат
                    ~208px замість затиснутого max-w-[6.5rem]=104px). */}
                <div className={COMPACT_IMAGE_FRAME}>
                  <ImageOrPlaceholder
                    src={item.content}
                    alt=""
                    className={COMPACT_IMAGE_FILL}
                    useFocus
                  />
                  <span
                    className="item-number-badge image-match-card-badge z-10"
                    aria-label={t("aria.card", { n: label })}
                  >
                    {label}
                  </span>
                  {/* boxClass без "relative": span уже absolute (своя база
                      класів компонента) — зайвий "relative" поруч з
                      "absolute" в ОДНОМУ className — та сама CSS-властивість
                      position двічі, переміг "relative" (пізніший у
                      згенерованому Tailwind-шарі) і кнопка стала звичайним
                      "relative" (в потоці) flex-блоком, який авто-розтягся
                      на всю ширину батька — звідси суцільна смуга; w-6/h-6
                      тепер явно, без purge-залежного p-1+iconSize підбору. */}
                  <ImageZoomBadge
                    onOpen={() => setLightboxSrc(item.content)}
                    boxClass="h-6 w-6 before:absolute before:-inset-2 before:content-['']"
                    iconSize={12}
                  />
                </div>
                {config.mode === "mixed" && (
                  <p className="line-clamp-2 text-center text-xs font-medium" title={item.text}>
                    {frenchNbsp(item.text)}
                  </p>
                )}
                <div className="mt-1.5 flex items-center justify-center gap-1.5">
                  <span className="text-xs text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">n°</span>
                  {numberInput(item.id, "compact", label, item.points)}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        // Компактні рядки: ОДИН контейнер-картка (рамка/тло/закруглення —
        // те саме ANSWER_CARD_DEFAULT, що й раніше на кожній картці
        // окремо), рядки всередині — без власних карток, розділені тонкою
        // лінією (divide-y з явним кольором рамки — не border/currentColor,
        // щоб уникнути відомого Tailwind v4 бага). Висота рядка — за
        // вмістом (py-2 px-2.5, без фіксованої min-height), тож довге
        // (дворядкове) речення просто займає трохи більше місця, а не
        // обрізається.
        <div className={`flex flex-col ${itemsGapClass} pt-3`}>
          {/* initialItems, НЕ orderedItems — п.1 задачі: після перевірки
              картки лишаються у тому самому порядку/позиціях, що студент
              бачив під час роботи (той самий порядок і при "Corrigez vos
              erreurs", і при поверненні до перевіреного блоку через чипи
              навігації), жоден автосорт за correctPosition тут не
              застосовується. Правильний порядок видно лише в toggle-списку
              нижче (TaskResult children). */}
          {initialItems.map((item) => {
            const label = initialLabelById.get(item.id) ?? "";
            const d = itemDetail(item.id);
            const showTab = !hidePoints && (isDelf || unevenById.get(item.id)) && (pointsVisible || !!d);
            return (
              <div key={item.id} className={`row-points-tab-wrap ${showTab ? "row-points-tab-wrap--has-tab" : ""}`}>
                {showTab && (
                  <RowPointsTab earned={d ? (d.isCorrect ? item.points : 0) : undefined} possible={item.points} />
                )}
                <div className={`chrono-phrase-row glass-item-card transition-colors ${rowStateClass(item.id)}`}>
                  <span className="item-number-badge" aria-label={t("aria.card", { n: label })}>
                    {label}
                  </span>
                  <span className="min-w-0 flex-1 break-words text-left text-base leading-snug [overflow-wrap:anywhere]">
                    {renderPhraseText(item.content)}
                  </span>
                  {numberInput(item.id, "line", label, item.points)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isPractice ? (
        <div className="flex flex-col gap-2">
          {!practiceCorrect && (
            <button
              type="button"
              onClick={submitPractice}
              disabled={practiceCheck.pending}
              className={`self-start ${BUTTON_CHECK}`}
            >
              {practiceCheck.pending ? t("button.checking") : t("button.check")}
            </button>
          )}
          {practiceCorrect && (
            <p className={`${RESULT_MESSAGE_CLASS} text-green-600 dark:text-green-400`}>{t("status.correctExclaim")}</p>
          )}
          {practiceDetail && !practiceCorrect && (
            <>
              <PracticeAttemptFooter state="failed" failedAttempts={practiceFailedAttempts[WHOLE_TASK_ITEM_ID] ?? 0} />
              <TaskResult
                correct={false}
                hideVerdictChip
                toggleTitle={t("panel.correctAnswers")}
                toggleCount={practiceCheck.revealed[WHOLE_TASK_ITEM_ID] ? 1 : undefined}
                onOpenChange={(open) => {
                  if (open && !practiceCheck.revealed[WHOLE_TASK_ITEM_ID]) practiceCheck.reveal(WHOLE_TASK_ITEM_ID, true);
                }}
              >
                {!practiceCheck.revealed[WHOLE_TASK_ITEM_ID] ? (
                  <p className="text-sm text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">
                    {t("panel.loadingAnswers")}
                  </p>
                ) : (
                  // Той самий вигляд, що панель звичайної вправи вище
                  // (glass-item-card рядки для "text", COMPACT_IMAGE_GRID
                  // для решти) — лише порядок береться НАПРЯМУ з
                  // revealed (уже правильний порядок id, sortedByCorrectPosition
                  // тут не потрібен: немає detail.correctPosition у практиці,
                  // revealed і так послідовний).
                  (() => {
                    const revealedItems = practiceCheck.revealed[WHOLE_TASK_ITEM_ID]
                      .map((id) => config.items.find((it) => it.id === id))
                      .filter((it): it is (typeof config.items)[number] => !!it);
                    return config.mode === "text" ? (
                      <div className="flex flex-col gap-2">
                        {revealedItems.map((it, i) => (
                          <div key={it.id} className="chrono-phrase-row glass-item-card">
                            <span className={ITEM_NUMBER_BADGE} aria-hidden="true">
                              {i + 1}
                            </span>
                            <span className="min-w-0 flex-1 break-words text-left text-base leading-snug [overflow-wrap:anywhere]">
                              {renderPhraseText(it.content)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={COMPACT_IMAGE_GRID}>
                        {revealedItems.map((it, i) => {
                          const label = initialLabelById.get(it.id) ?? "";
                          const caption = initialTextById.get(it.id);
                          const alt = caption
                            ? frenchNbsp(caption)
                            : t("chrono.cardPositionAlt", { label, position: i + 1 });
                          return (
                            <div key={it.id} className={`${COMPACT_IMAGE_CARD} ${ANSWER_CHIP_DEFAULT}`}>
                              <div className={COMPACT_IMAGE_FRAME}>
                                <ImageOrPlaceholder src={it.content} alt={alt} className={COMPACT_IMAGE_FILL} useFocus />
                                <span className={`absolute left-1 top-1 z-10 ${ITEM_NUMBER_BADGE}`} aria-hidden="true">
                                  {i + 1}
                                </span>
                              </div>
                              <span className="text-xs text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">{label}</span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()
                )}
              </TaskResult>
            </>
          )}
          {practiceCheck.error && <p className="text-sm text-red-600 dark:text-red-400">{practiceCheck.error}</p>}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {!result ? (
            <div className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() =>
                  checkConfirm.attemptCheck(config.items.length - answeredCount, handleSubmit)
                }
                disabled={pending}
                className={`self-start ${BUTTON_CHECK}`}
              >
                {pending ? t("button.checking") : t("button.check")}
              </button>
              {checkConfirm.confirming && (
                <CheckConfirmBar
                  unansweredCount={config.items.length - answeredCount}
                  onConfirm={() => checkConfirm.confirmCheck(handleSubmit)}
                  onCancel={checkConfirm.cancelCheck}
                />
              )}
            </div>
          ) : (
            <TaskResult
              correct={result.correct}
              pointsEarned={result.pointsEarned}
              pointsPossible={result.pointsPossible}
              toggleTitle={t("panel.correctAnswers")}
              toggleCount={detail ? 1 : undefined}
              hintSummary={
                detail?.hintUsed ? { hintCount: "task", reducesPoints: config.hintsReducePoints } : undefined
              }
            >
              {detail && config.mode === "text" && (
                // Окремі картки (п.2 задачі), не один контейнер з hairline-
                // розділювачами: той самий .chrono-phrase-row.glass-item-
                // card, що й картки вправи вище (gold-gradient рамка 1.5px,
                // radius 14px, тінь, light/dark — токен-залежні, нічого не
                // хардкодиться тут), gap-2 (8px) між картками. Без слота-
                // номера й без letter-бейджа — лише індиго-кружок
                // ITEM_NUMBER_BADGE із правильною позицією і текст того
                // самого розміру/стилю (renderPhraseText — Nunito bold
                // спікер + Lora цитата), що й у фразових картках вище.
                <div className="flex flex-col gap-2">
                  {sortedByCorrectPosition(detail).map((it) => (
                    <div key={it.id} className="chrono-phrase-row glass-item-card">
                      <span className={ITEM_NUMBER_BADGE} aria-hidden="true">
                        {it.correctPosition}
                      </span>
                      <span className="min-w-0 flex-1 break-words text-left text-base leading-snug [overflow-wrap:anywhere]">
                        {renderPhraseText(it.content)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {detail && config.mode !== "text" && (
                <div className={COMPACT_IMAGE_GRID}>
                  {sortedByCorrectPosition(detail).map((it) => {
                    const label = initialLabelById.get(it.id) ?? "";
                    const caption = initialTextById.get(it.id);
                    const alt = caption
                      ? frenchNbsp(caption)
                      : t("chrono.cardPositionAlt", { label, position: it.correctPosition });
                    return (
                      <div key={it.id} className={`${COMPACT_IMAGE_CARD} ${ANSWER_CHIP_DEFAULT}`}>
                        <div className={COMPACT_IMAGE_FRAME}>
                          <ImageOrPlaceholder src={it.content} alt={alt} className={COMPACT_IMAGE_FILL} useFocus />
                          <span className={`absolute left-1 top-1 z-10 ${ITEM_NUMBER_BADGE}`} aria-hidden="true">
                            {it.correctPosition}
                          </span>
                        </div>
                        <span className="text-xs text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">{label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </TaskResult>
          )}
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        </div>
      )}

      {lightboxSrc && <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />}
    </div>
  );
}
