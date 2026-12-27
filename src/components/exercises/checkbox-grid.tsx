"use client";

import { useState, useEffect, useId, useMemo } from "react";
import { Check, X } from "lucide-react";
import type {
  CheckboxGridPublic,
  CheckboxGridDetail,
  CheckboxGridAnswer,
  GradeResult,
} from "@/lib/exercises/types";
import { useExerciseCheck } from "./use-exercise-check";
import { usePracticeCheck } from "./use-practice-check";
import { WHOLE_TASK_ITEM_ID } from "@/lib/exercises/error-review";
import { DEFAULT_INSTRUCTIONS, DEFAULT_TRANSLATION_EN, taskTranslationLine } from "@/lib/exercises/default-instructions";
import { formatScoreLocalized, formatPointsCountLocalized } from "@/lib/exercises/format-points";
import { useT } from "@/lib/i18n/context";
import { TaskPanelHeader } from "./task-panel-header";
import { BlockTabs } from "./block-navigation";
import { frenchNbsp } from "@/lib/text/french-typography";
import { BUTTON_CHECK } from "@/lib/button-styles";
import { EXERCISE_STACK } from "@/lib/spacing";
import { RESULT_MESSAGE_CLASS } from "./score-style";
import { TaskResult, rowPointsTabStatus } from "./task-result";
import { ExplicationPill, type ExplicationToggle } from "./explication-pill";
import { RetryPill, type RetryToggle } from "./retry-pill";
import { PracticeAttemptFooter } from "./practice-attempt-footer";
import { maskMissedCheckboxCells } from "@/lib/exercises/format-reveal-answer";
import { useCheckConfirm, CheckConfirmBar } from "./check-confirm";
import { unevenPointsFlags } from "@/lib/exercises/uneven-points";
import { headerPointsState } from "@/lib/exercises/header-points";

// Режим практики "Робота над помилками" (пілот, частина 7, хвиля 3) — той
// самий принцип whole, що ReorderPracticeProps тощо.
export type CheckboxGridPracticeProps = { whole: true; failedAttempts: Record<string, number> };

// Картка-грід — одна розкладка для обох ширин (раніше "table"/"matrix",
// pickLayout, checkbox-grid-layout.ts — видалено). overflow-clip (НЕ
// overflow-hidden): на телефоні шапка липка (sticky top-0) усередині цієї
// самої картки — sticky рахує "containing block" від найближчого предка з
// overflow інакшим за visible/clip, тож overflow-hidden тут зламав би
// прилипання шапки до сторінки; overflow-clip все одно зрізає кути картки
// під rounded-xl, просто не створює новий скрол-контейнер.
const GRID_TABLE_CARD =
  "w-full max-w-[60rem] overflow-clip rounded-[14px] border-[1.5px] dark:border-[1.5px] glass-gold-edge bg-white glass-card-shadow dark:shadow-none dark:border-[var(--card-border)] dark:bg-[rgba(120,150,235,0.12)]";

// Вертикальна риска після першої колонки (твердження) — лише на md+, де
// твердження справді стоїть окремою колонкою зліва від чекбоксів; на
// телефоні твердження — банер на всю ширину (col-span-full), риска справа
// від нього була би не межею колонки, а довільною лінією під текстом.
const GRID_FIRST_COL_DIVIDER = "md:border-r md:border-[#e6e6f0] md:dark:border-[var(--card-border)]";

// Обгортка-лейбл клітинки з чекбоксом — min-h-14 (56px) мобільна/md:min-h-16
// (64px): хіт-зона (мінімум 44px із задачі) з запасом під новий 30px-чекбокс
// на md+.
const GRID_CELL_LABEL = "flex min-h-14 w-full items-center justify-center md:min-h-16";

// Сам квадрат чекбокса — нативний <input type="checkbox"> лишається
// sr-only + peer, видимий квадрат — сусідній <span> (стан рахується в JS,
// answers-set, а не CSS :checked — той самий принцип, що в
// imageCardClass/imageOptionIndicator, multiple-choice.tsx). border-2 з
// явним токеном кольору (Tailwind v4: bare "border" резолвиться в
// currentColor).
const GRID_CHECKBOX_BOX =
  "cg-checkbox-box flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md border-2 transition-colors md:h-[30px] md:w-[30px] dark:h-[34px] dark:w-[34px] dark:rounded-[9px] dark:md:h-[36px] dark:md:w-[36px] peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-focus-visible:ring-offset-1 peer-disabled:opacity-60";
const GRID_CHECKBOX_UNCHECKED = "cg-cb-unchecked glass-gap-shadow border-[rgba(217,183,101,0.55)] bg-white dark:border-[var(--card-field-border)] dark:bg-[var(--dark-surface-fill)]";
const GRID_CHECKBOX_CHECKED =
  "border-brand bg-brand dark:border-[#8a88f5] dark:bg-[linear-gradient(135deg,var(--gradient-indigo-from),var(--gradient-indigo-to))] dark:shadow-[0_0_8px_rgba(138,136,245,0.45)]";
// Білий чекмарк — лише для ДО-перевірочного "позначено" стану (квадрат
// суцільно залитий кольором бренду, текст на ньому має бути світлим).
const GRID_CHECKBOX_ICON_ON_BRAND = "h-3.5 w-3.5 text-white md:h-4 md:w-4";

// Позначки результату після "Перевірити" (замість колишнього фону комірки
// bg-green-50/bg-red-50): 4 стани, розрізнені і кольором, і значком, і
// типом лінії рамки (суцільна/пунктирна) — не лише кольором. result-
// border-width-sm — тонша рамка результату для дрібної клітинки (26-36px),
// перекриває border-2 базового GRID_CHECKBOX_BOX (globals.css).
const GRID_MARK_CORRECT = "result-border-width-sm border-green-600 bg-green-50 dark:border-green-500 dark:bg-green-950/30";
const GRID_MARK_WRONG = "result-border-width-sm border-red-600 bg-red-50 dark:border-red-500 dark:bg-red-950/30";
const GRID_MARK_MISSED = "result-border-width-sm border-dashed border-green-600 bg-white dark:border-green-500 dark:bg-[var(--card-bg)]";
const RESULT_ICON_CORRECT = "h-3.5 w-3.5 text-green-700 dark:text-green-400 md:h-4 md:w-4";
const RESULT_ICON_WRONG = "h-3.5 w-3.5 text-red-700 dark:text-red-400 md:h-4 md:w-4";

// Маленький квадрат-зразок у легенді під таблицею — та сама форма, що й
// справжній чекбокс (rounded-md border-2), але фіксованого дрібного
// розміру (легенда не чекбокс, не клікабельна).
const LEGEND_SQUARE = "flex h-4 w-4 shrink-0 items-center justify-center rounded-md border-2";
const LEGEND_ICON_CORRECT = "h-2.5 w-2.5 text-green-700 dark:text-green-400";
const LEGEND_ICON_WRONG = "h-2.5 w-2.5 text-red-700 dark:text-red-400";

export function CheckboxGridExercise({
  taskId,
  config,
  plaqueText,
  pointsVisible,
  onResult,
  hidePoints,
  isDelf,
  practice,
  compactHeader,
  compactPoints,
  compactPointsText,
  compactConfirm,
  explicationToggle,
  retryToggle,
  onAnswerSubmit,
  initialResult,
}: {
  taskId: string;
  config: CheckboxGridPublic;
  plaqueText?: string;
  pointsVisible: boolean;
  onResult?: (result: GradeResult) => void;
  hidePoints?: boolean;
  // Пілюля балів рядка (rowPointsTab нижче) — лише в DELF (showItemPoints);
  // поза DELF лишається видимою лише на рядках, чиї бали відрізняються
  // від типових у цій вправі (unevenPointsFlags нижче).
  isDelf?: boolean;
  practice?: CheckboxGridPracticeProps;
  // "refine the student DELF CE exercise block" — delf-ce-block.tsx.
  compactHeader?: "shown" | "hidden";
  // "refine the CE exercise row, variant A 50/50", п.6 — rowPointsTab
  // нижче показує лише число ("0,5"), повний текст — у aria-label/title.
  compactPoints?: boolean;
  // "fix layout issues in the CE exercise rows", п.2 — пілюля суми
  // балів РЯДКА кластера, на лінії інструкції (TaskPanelHeader).
  compactPointsText?: string | null;
  // "fix appearance issues in the CE exercise card", п.3 — слім
  // CheckConfirmBar (.delf-ce-confirm-*), і велика кнопка "Перевірити"
  // ховається, доки бар підтвердження видимий (не обидві одночасно).
  compactConfirm?: boolean;
  // "add an Explication panel to the student CE exercise rows" —
  // передається ЛИШЕ на останню задачу рядка кластера (delf-ce-block.tsx),
  // рендериться як третя пілюля поруч із балами/вердиктом у TaskResult.
  explicationToggle?: ExplicationToggle;
  // "add retry controls to the DELF CE test page" — RetryPill поряд з
  // Explication у тому самому рядку пілюль (п.A.2, Exercice 1); той
  // самий дефолт-undefined принцип, що explicationToggle вище.
  retryToggle?: RetryToggle;
  // "store DELF exercise attempts" — той самий коментар, що
  // multiple-choice.tsx.
  onAnswerSubmit?: (answer: unknown) => void;
  // "restore the latest attempt of each unit" — той самий коментар, що
  // multiple-choice.tsx.
  initialResult?: GradeResult;
}) {
  const { t, lang } = useT();
  const unevenFlags = useMemo(() => unevenPointsFlags(config.rows.map((r) => r.points)), [config.rows]);
  const unevenById = useMemo(() => {
    const m = new Map<string, boolean>();
    config.rows.forEach((r, i) => m.set(r.id, unevenFlags[i]));
    return m;
  }, [config.rows, unevenFlags]);
  const [answers, setAnswers] = useState<Record<string, Set<string>>>(() => {
    const detail = initialResult?.detail as CheckboxGridDetail | undefined;
    if (!detail) return {};
    const seeded: Record<string, Set<string>> = {};
    for (const cell of detail.cells) {
      if (!cell.studentChecked) continue;
      const set = seeded[cell.rowId] ?? new Set<string>();
      set.add(cell.columnId);
      seeded[cell.rowId] = set;
    }
    return seeded;
  });
  const { submit, pending, result, error } = useExerciseCheck(taskId, initialResult);
  const singleDetail = result?.detail as CheckboxGridDetail | undefined;
  const uid = useId();
  // Задача "Exercises: show the unanswered-items confirmation before
  // checking in every task type" — "незаповнений" тут означає рядок, де
  // студент не позначив ЖОДНОГО чекбокса (answers[row.id] відсутній/
  // порожній Set) — той самий рівень, що unfilledWords/unansweredPairs в
  // інших типах (рахуємо РЯДКАМИ, не окремими клітинками).
  const checkConfirm = useCheckConfirm();
  const unansweredRows = useMemo(
    () => config.rows.filter((row) => (answers[row.id]?.size ?? 0) === 0).length,
    [config.rows, answers]
  );

  // ==== Гілка практики (whole, частина 7, хвиля 3) — ЦІЛЕ завдання як один
  // елемент (WHOLE_TASK_ITEM_ID), той самий принцип, що інші whole-типи.
  const isPractice = !!practice;
  const practiceCheck = usePracticeCheck(taskId);
  const [practiceDetail, setPracticeDetail] = useState<CheckboxGridDetail | undefined>(undefined);
  const [practiceCorrect, setPracticeCorrect] = useState(false);
  const [practiceFailedAttempts, setPracticeFailedAttempts] = useState<Record<string, number>>(
    practice?.failedAttempts ?? {}
  );

  // Задача "checkbox_grid: in-place marking instead of panel/pill" —
  // грід/легенда тепер СПІЛЬНІ для сцени й практики (renderGrid()/
  // легенда нижче — той самий `detail`, без окремого practice-розгалуження):
  // практика передає practiceDetail з missed-клітинками замаскованими
  // (maskMissedCheckboxCells, format-reveal-answer.ts) до явного
  // розкриття — correct/wrong (власні позначки студента) показуються
  // одразу після будь-якої перевірки, "пропущену правильну" видно лише
  // після кнопки "Відповідь" у футері (той самий принцип, що решта
  // типів: не розкривати відповідь до reveal).
  const practiceRevealed = !!practiceCheck.revealed[WHOLE_TASK_ITEM_ID];
  const detail = isPractice
    ? practiceDetail
      ? { cells: maskMissedCheckboxCells(practiceDetail.cells, practiceRevealed) }
      : undefined
    : singleDetail;
  const locked = isPractice ? practiceCorrect : !!result;

  useEffect(() => {
    if (!isPractice && result) onResult?.(result);
  }, [isPractice, result, onResult]);

  async function submitPractice() {
    const answer: CheckboxGridAnswer = config.rows.map((row) => ({
      rowId: row.id,
      columnIds: Array.from(answers[row.id] ?? []),
    }));
    const r = await practiceCheck.check([WHOLE_TASK_ITEM_ID], answer);
    if (!r) return;
    const correct = r.results[0]?.correct ?? false;
    setPracticeCorrect(correct);
    setPracticeDetail(r.detail as CheckboxGridDetail | undefined);
    setPracticeFailedAttempts(r.failedAttempts);
    // Задача "unify attempt/reveal behaviour" — без автоматичного
    // розкриття (shouldAutoReveal, error-review.ts, завжди false), лише
    // кнопкою "Відповідь" (BUTTON_REVEAL_ANSWER, reveal(id, true)).
  }

  function toggleCell(rowId: string, columnId: string) {
    setAnswers((prev) => {
      const current = new Set(prev[rowId] ?? []);
      if (current.has(columnId)) current.delete(columnId);
      else current.add(columnId);
      return { ...prev, [rowId]: current };
    });
  }

  // Телефонні картки (renderPhoneCards нижче) — задача "replace the
  // table look on phones": вибір ОДНОГО стовпця на рядок (radio, не
  // checkbox) — замінює весь Set рядка рівно на [columnId], а не
  // toggle (toggleCell вище, для renderGrid()/планшета+десктопа,
  // незмінний). "Scoring and answer logic unchanged" — grade.ts і далі
  // рахує СЕРЕДИНУ будь-якого answers[row.id] незалежно від того, скільки
  // стовпців у ньому; на телефоні ця функція просто гарантує, що там
  // ніколи не опиниться більш ніж один.
  function selectRadioForRow(rowId: string, columnId: string) {
    setAnswers((prev) => ({ ...prev, [rowId]: new Set([columnId]) }));
  }

  // Компактна лавандова вкладка балів рядка — той самий вигляд
  // (.row-points-tab/--correct/--partial/--wrong), що RowPointsTab
  // (task-result.tsx), але statically позиціонована (не абсолютний
  // сусід картки — тут немає картки, лише grid-клітинка), тож рендериться
  // окремо, а не через сам компонент RowPointsTab. Завжди видима (на
  // відміну від колишнього RowScorePill, схованого для рядків ≤1 бал) —
  // рядок із 1 балом однаково показує вкладку. formatScore (shared
  // format-points.ts) — округлення до 0.5 і дробовий запис через кому.
  function rowPointsTab(row: CheckboxGridPublic["rows"][number]) {
    if (hidePoints) return null;
    if (!isDelf && !unevenById.get(row.id)) return null;
    const rowCell = detail?.cells.find((c) => c.rowId === row.id);
    if (!pointsVisible && !rowCell) return null;
    const fullText = formatPointsCountLocalized(row.points, lang);
    // "colour the per-row points pill in the CE block (variant B)" —
    // CE-картка (compactPoints=true) ховає великий бейдж-результат
    // (гілка нижче, поза compactPoints) і замість нього фарбує САМУ
    // маленьку пілюлю зеленим (earned === макс, status "correct") чи
    // рожевим (будь-який інший стан — "wrong" або проміжний "partial",
    // той самий рожевий, без окремого третього кольору). Текст — лише
    // earned ("0,5", без "sur"), повна фраза — в aria-label/title.
    if (compactPoints) {
      if (!rowCell) {
        return (
          <span className="row-points-tab" style={{ position: "static" }} aria-label={fullText} title={fullText}>
            {formatScoreLocalized(row.points, lang)}
          </span>
        );
      }
      const status = rowPointsTabStatus(rowCell.earnedPoints, row.points);
      const colorClass = status === "correct" ? "row-points-tab--correct" : "row-points-tab--wrong";
      const earnedText = formatScoreLocalized(rowCell.earnedPoints, lang);
      const full = t("common.outOf", { a: earnedText, b: formatScoreLocalized(row.points, lang) });
      return (
        <span className={`row-points-tab ${colorClass}`} style={{ position: "static" }} aria-label={full} title={full}>
          {earnedText}
        </span>
      );
    }
    if (!rowCell) {
      return (
        <span className="row-points-tab" style={{ position: "static" }}>
          {fullText}
        </span>
      );
    }
    const status = rowPointsTabStatus(rowCell.earnedPoints, row.points);
    return (
      <span className={`row-points-tab row-points-tab--${status}`} style={{ position: "static" }}>
        {status === "correct" && <Check strokeWidth={3} className="h-3 w-3" />}
        {status === "wrong" && <X strokeWidth={3} className="h-3 w-3" />}
        {t("common.outOf", { a: formatScoreLocalized(rowCell.earnedPoints, lang), b: formatScoreLocalized(row.points, lang) })}
      </span>
    );
  }

  // Спільний для всіх клітинок грід — малює чекбокс-квадрат і визначає,
  // яку з 4 позначок результату показати після "Перевірити". descId —
  // прихований текст стану для читалки (aria-describedby), окремий від
  // aria-labelledby (назва колонки + твердження).
  function renderCheckboxControl(rowId: string, columnId: string, labelledBy: string, descId: string) {
    const checked = answers[rowId]?.has(columnId) ?? false;
    const cell = detail?.cells.find((c) => c.rowId === rowId && c.columnId === columnId);

    let boxClass = checked ? GRID_CHECKBOX_CHECKED : GRID_CHECKBOX_UNCHECKED;
    let icon: React.ReactNode = checked ? (
      <Check strokeWidth={3} className={GRID_CHECKBOX_ICON_ON_BRAND} />
    ) : null;
    let stateText = "";

    if (cell) {
      if (cell.studentChecked && cell.correctChecked) {
        boxClass = GRID_MARK_CORRECT;
        icon = <Check strokeWidth={3} className={RESULT_ICON_CORRECT} />;
        stateText = t("cbg.stateCorrectAria");
      } else if (cell.studentChecked && !cell.correctChecked) {
        boxClass = GRID_MARK_WRONG;
        icon = <X strokeWidth={3} className={RESULT_ICON_WRONG} />;
        stateText = t("cbg.stateWrongAria");
      } else if (!cell.studentChecked && cell.correctChecked) {
        boxClass = GRID_MARK_MISSED;
        icon = <Check strokeWidth={3} className={RESULT_ICON_CORRECT} />;
        stateText = t("cbg.stateMissedAria");
      } else {
        boxClass = GRID_CHECKBOX_UNCHECKED;
        icon = null;
      }
    }

    return (
      <label className={GRID_CELL_LABEL}>
        <input
          type="checkbox"
          className="peer sr-only"
          aria-labelledby={labelledBy}
          aria-describedby={stateText ? descId : undefined}
          checked={checked}
          onChange={() => toggleCell(rowId, columnId)}
          disabled={locked}
        />
        {stateText && (
          <span id={descId} className="sr-only">
            {stateText}
          </span>
        )}
        <span aria-hidden="true" className={`${GRID_CHECKBOX_BOX} ${boxClass}`}>
          {icon}
        </span>
      </label>
    );
  }

  function handleSubmit() {
    const answer: CheckboxGridAnswer = config.rows.map((row) => ({
      rowId: row.id,
      columnIds: Array.from(answers[row.id] ?? []),
    }));
    onAnswerSubmit?.(answer);
    submit(answer);
  }

  // Одна розкладка на всіх ширинах: CSS grid, твердження — перша широка
  // колонка на md+ (col-span-1), на телефоні — банер на всю ширину
  // (col-span-full), далі N колонок чекбоксів. --cb-cols (кількість колонок)
  // — CSS-змінна: Tailwind не вміє repeat(N,...) статичною утилітою для
  // динамічного N, var() у довільному значенні класу читає її в обох
  // медіа-розкладках без дублювання дерева.
  function renderGrid() {
    const columns = config.columns;
    const manyColumns = columns.length > 6;
    const mobileColTemplate = manyColumns
      ? "grid-cols-[repeat(var(--cb-cols),minmax(2.75rem,1fr))]"
      : "grid-cols-[repeat(var(--cb-cols),minmax(0,1fr))]";
    const headerTextSize = manyColumns ? "text-[10px]" : "text-[11px]";

    return (
      <div
        role="table"
        style={{ "--cb-cols": columns.length } as React.CSSProperties}
        className={`cg-grid-table grid ${mobileColTemplate} md:grid-cols-[minmax(12rem,2.4fr)_repeat(var(--cb-cols),minmax(4.5rem,1fr))_auto] ${GRID_TABLE_CARD}`}
      >
        <div role="row" className="contents">
          {/* Порожній заповнювач над колонкою твердження — лише на md+,
              де ця колонка реально існує; на телефоні твердження — банер,
              не колонка, заповнювач там не потрібен і схований. */}
          <div
            aria-hidden="true"
            className={`hidden border-b border-[#e6e6f0] bg-white dark:border-[rgba(130,160,240,0.2)] dark:bg-[rgba(8,10,40,0.35)] md:block ${GRID_FIRST_COL_DIVIDER}`}
          />
          {columns.map((c) => (
            <div
              key={c.id}
              id={`${uid}col-${c.id}`}
              role="columnheader"
              className={`sticky top-0 z-10 border-b border-[#e6e6f0] bg-white px-1.5 py-2 text-center font-medium leading-tight break-words text-[#3b36c4] dark:border-[rgba(130,160,240,0.2)] dark:bg-[rgba(8,10,40,0.35)] dark:text-[#f3d98b] md:static md:text-sm ${headerTextSize}`}
            >
              {frenchNbsp(c.label)}
            </div>
          ))}
          {/* Порожній заповнювач над крайньою колонкою балів — лише
              md+ (там же й сама колонка, п.3 задачі); на телефоні бали
              рядка показані всередині банера твердження, цієї колонки
              нема взагалі. */}
          <div
            aria-hidden="true"
            className="hidden border-b border-[#e6e6f0] bg-white dark:border-[rgba(130,160,240,0.2)] dark:bg-[rgba(8,10,40,0.35)] md:block"
          />
        </div>

        {config.rows.map((row, index) => {
          const stmtId = `${uid}stmt-${row.id}`;
          const rowDivider = index > 0 ? "border-t border-[#e6e6f0] dark:border-[rgba(130,160,240,0.2)]" : "";
          const rowStripe = index % 2 === 1 ? "cg-row-stripe" : "";
          return (
            <div role="row" key={row.id} className="contents">
              <div
                role="rowheader"
                id={stmtId}
                className={`col-span-full flex items-start gap-2.5 px-2.5 py-2 md:col-span-1 md:min-h-16 md:items-center ${rowDivider} ${rowStripe} ${GRID_FIRST_COL_DIVIDER}`}
              >
                <span className="item-number-badge" aria-label={t("aria.row", { n: index + 1 })}>
                  {index + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="min-w-0 break-words text-sm leading-snug md:text-base">
                    {frenchNbsp(row.label)}
                  </span>
                  <span className="md:hidden">{rowPointsTab(row)}</span>
                </div>
              </div>
              {columns.map((c) => {
                const colId = `${uid}col-${c.id}`;
                const descId = `${uid}desc-${row.id}-${c.id}`;
                return (
                  <div key={c.id} role="gridcell" className={`flex items-center justify-center ${rowDivider} ${rowStripe}`}>
                    {renderCheckboxControl(row.id, c.id, `${colId} ${stmtId}`, descId)}
                  </div>
                );
              })}
              <div
                role="gridcell"
                className={`hidden items-center justify-center px-2 md:flex ${rowDivider} ${rowStripe}`}
              >
                {rowPointsTab(row)}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Картки для телефону (<640px, задача "replace the table look on
  // phones") — геть іншу розмітку, не рефлоу тієї самої таблиці: без
  // шапки OUI/NON, без клітинок-смуг, одна картка на критерій (номер +
  // текст [+ бал після перевірки] зверху, два (чи більше — columns.map,
  // хоча ця вправа завжди рівно OUI/NON) рівноширокі radio-кнопки знизу).
  // renderGrid() вище лишається БАЙТОВО незмінним — лише видимий тепер
  // від sm (640px), а не від самого початку: усе, що там уже й так
  // показувалось на "мобільному" (<768px, md:-утиліти всередині
  // renderGrid), тепер замість цього показує ЦЕЙ блок, і бачить його
  // лише планшет/десктоп (≥640px), де renderGrid() і так не змінювався.
  // Бал у правому верхньому куті телефонної картки (задача, п.3/4) — ТА
  // САМА видимість, що rowPointsTab() вище (hidePoints/isDelf+uneven/
  // pointsVisible), лише інший формат: ДО перевірки — просто "0,5"
  // (нейтральний колір), ПІСЛЯ — "0,5 / 0,5" (зелений/рожевий), замість
  // "0,5 бали"/значка-check-check/X, що rowPointsTab показує на
  // планшеті/десктопі.
  function phoneScoreNode(row: CheckboxGridPublic["rows"][number]) {
    if (hidePoints) return null;
    if (!isDelf && !unevenById.get(row.id)) return null;
    const rowCell = detail?.cells.find((c) => c.rowId === row.id);
    if (rowCell) {
      const status = rowPointsTabStatus(rowCell.earnedPoints, rowCell.points);
      const cls = status === "correct" ? "cg-phone-score--correct" : "cg-phone-score--wrong";
      return (
        <span className={`cg-phone-score ${cls}`}>
          {formatScoreLocalized(rowCell.earnedPoints, lang)}&nbsp;/&nbsp;{formatScoreLocalized(rowCell.points, lang)}
        </span>
      );
    }
    if (!pointsVisible) return null;
    return <span className="cg-phone-score cg-phone-score--neutral">{formatScoreLocalized(row.points, lang)}</span>;
  }

  function renderPhoneCards() {
    return (
      <div className="flex flex-col gap-2 sm:hidden">
        {config.rows.map((row, index) => {
          const stmtId = `${uid}phone-stmt-${row.id}`;
          return (
            <div key={row.id} className="cg-phone-card">
              <div className="cg-phone-card-head">
                <span className="item-number-badge" aria-label={t("aria.row", { n: index + 1 })}>
                  {index + 1}
                </span>
                <span id={stmtId} className="cg-phone-card-text">
                  {frenchNbsp(row.label)}
                </span>
                {phoneScoreNode(row)}
              </div>
              <div className="cg-phone-card-buttons" role="radiogroup" aria-labelledby={stmtId}>
                {config.columns.map((c) => {
                  const checked = answers[row.id]?.has(c.id) ?? false;
                  const cell = detail?.cells.find((cc) => cc.rowId === row.id && cc.columnId === c.id);
                  let stateClass = "cg-phone-btn--neutral";
                  let icon: React.ReactNode = null;
                  let stateText = "";
                  if (cell) {
                    if (cell.studentChecked && cell.correctChecked) {
                      stateClass = "cg-phone-btn--correct";
                      icon = <Check strokeWidth={3} size={15} aria-hidden="true" />;
                      stateText = t("cbg.stateCorrectAria");
                    } else if (cell.studentChecked && !cell.correctChecked) {
                      stateClass = "cg-phone-btn--wrong";
                      icon = <X strokeWidth={3} size={15} aria-hidden="true" />;
                      stateText = t("cbg.stateWrongAria");
                    } else if (!cell.studentChecked && cell.correctChecked) {
                      stateClass = "cg-phone-btn--missed";
                      icon = <Check strokeWidth={3} size={15} aria-hidden="true" />;
                      stateText = t("cbg.stateMissedAria");
                    }
                  } else if (checked) {
                    stateClass = "cg-phone-btn--selected";
                  }
                  const descId = `${uid}phone-desc-${row.id}-${c.id}`;
                  return (
                    <label key={c.id} className="cg-phone-btn-label">
                      <input
                        type="radio"
                        name={`${uid}phone-radio-${row.id}`}
                        className="sr-only"
                        aria-label={c.label}
                        aria-describedby={stateText ? descId : undefined}
                        checked={checked}
                        onChange={() => selectRadioForRow(row.id, c.id)}
                        disabled={locked}
                      />
                      {stateText && (
                        <span id={descId} className="sr-only">
                          {stateText}
                        </span>
                      )}
                      <span aria-hidden="true" className={`cg-phone-btn ${stateClass}`}>
                        {icon}
                        {frenchNbsp(c.label)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className={EXERCISE_STACK}>
      <BlockTabs plaqueText={plaqueText} />
      <TaskPanelHeader
        {...(hidePoints
          ? {}
          : headerPointsState(
              result?.pointsPossible ?? config.rows.reduce((sum, r) => sum + r.points, 0),
              result?.pointsEarned,
              lang
            ))}
        instructionText={config.instructions ?? DEFAULT_INSTRUCTIONS.checkbox_grid.instruction}
        subInstructionText={taskTranslationLine({ uk: config.subInstructions, en: config.subInstructionsEn }, lang, {
          uk: DEFAULT_INSTRUCTIONS.checkbox_grid.subInstruction,
          en: DEFAULT_TRANSLATION_EN.checkbox_grid,
        })}
        compactHeader={compactHeader}
        compactPointsText={compactPointsText}
      />

      {/* renderGrid() — планшет/десктоп (≥640px, той самий поріг, що
          renderPhoneCards() нижче, лише навпаки — було md=768px, таблиця
          "мобільного" вигляду раніше й так уже показувалась до 768px);
          renderPhoneCards() — лише <640px, геть інша розмітка (задача
          "replace the table look on phones"), не рефлоу тієї самої. */}
      <div className="hidden sm:block">{renderGrid()}</div>
      {renderPhoneCards()}

      {/* Легенда позначок — лише після "Перевірити", один раз під таблицею;
          схована на телефоні (задача, п.4) — картки-критерії вище вже
          самодостатньо показують стан значком+кольором+підписом кнопки,
          таблиця, яку легенда пояснювала, там більше не рендериться. */}
      {detail && (
        <div className="hidden flex-wrap gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)] sm:flex">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`${LEGEND_SQUARE} ${GRID_MARK_CORRECT}`}>
              <Check strokeWidth={3} className={LEGEND_ICON_CORRECT} />
            </span>
            {t("cbg.legendCorrect")}
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`${LEGEND_SQUARE} ${GRID_MARK_WRONG}`}>
              <X strokeWidth={3} className={LEGEND_ICON_WRONG} />
            </span>
            {t("cbg.legendWrong")}
          </span>
          {/* missed (пунктирна зелена) — у практиці лише ПІСЛЯ розкриття
              (той самий гейт, що maskMissedCheckboxCells вище): до того
              жодна клітинка цей стан і не матиме, легенда не показує
              запис, якого зараз нема в кого з'явитись. */}
          {(!isPractice || practiceRevealed) && (
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`${LEGEND_SQUARE} ${GRID_MARK_MISSED}`}>
                <Check strokeWidth={3} className={LEGEND_ICON_CORRECT} />
              </span>
              {t("cbg.legendMissed")}
            </span>
          )}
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
            // Задача "checkbox_grid: in-place marking instead of panel/
            // panel" — сітка (renderGrid()) і легенда вище ВЖЕ показують
            // усе потрібне (correct/wrong одразу, dashed missed лише
            // після reveal) — текстовий список/панель тут був би вдруге
            // тим самим. Футер лишається в "failed" (крапки+підпис+
            // пілюля) незалежно від revealed — пілюля й далі викликає
            // reveal() (той самий API), просто вже нема окремого тексту
            // понад те, що й так видно в сітці.
            <PracticeAttemptFooter
              state="failed"
              failedAttempts={practiceFailedAttempts[WHOLE_TASK_ITEM_ID] ?? 0}
              onReveal={() => practiceCheck.reveal(WHOLE_TASK_ITEM_ID, true)}
              revealDisabled={!!practiceCheck.revealPending[WHOLE_TASK_ITEM_ID]}
            />
          )}
          {practiceCheck.error && <p className="text-sm text-red-600 dark:text-red-400">{practiceCheck.error}</p>}
        </div>
      ) : (
      // mt-[10px] лише коли є result — тоді над цим блоком щойно показалась
      // легенда (detail/result стають truthy одночасно поза практикою), й
      // пілюльний рядок TaskResult має трохи більше відступу від неї
      // (задача "spacing only, pill row too close to legend"); кнопка
      // "Перевірити" (result ще falsy) лишається з попереднім відступом.
      <div className={`flex flex-col gap-3 ${result ? "mt-[10px]" : ""}`}>
        {!result ? (
          <div className="flex flex-col items-start gap-2">
            {!(compactConfirm && checkConfirm.confirming) && (
              <button
                type="button"
                onClick={() => checkConfirm.attemptCheck(unansweredRows, handleSubmit)}
                disabled={pending}
                className={`self-start ${BUTTON_CHECK}`}
              >
                {pending ? t("button.checking") : t("button.check")}
              </button>
            )}
            {checkConfirm.confirming && (
              <CheckConfirmBar
                unansweredCount={unansweredRows}
                onConfirm={() => checkConfirm.confirmCheck(handleSubmit)}
                onCancel={checkConfirm.cancelCheck}
                compact={compactConfirm}
              />
            )}
          </div>
        ) : (
          <TaskResult
            correct={result.correct}
            pointsEarned={result.pointsEarned}
            pointsPossible={result.pointsPossible}
            extraPill={
              explicationToggle || retryToggle ? (
                <>
                  {explicationToggle && <ExplicationPill {...explicationToggle} />}
                  {retryToggle && <RetryPill {...retryToggle} />}
                </>
              ) : undefined
            }
          />
        )}
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
      )}
    </div>
  );
}
