"use client";

import { Fragment, useState, type ReactNode } from "react";
import { Info, FileText, ListChecks, Star } from "lucide-react";
import { ExerciseBlock, type ExerciseTask } from "./exercise-block";
import { DelfReadingText } from "./delf-reading-text";
import { parseCeBlockText, parseInlineBold, type ParsedCeBlock } from "@/lib/delf/parse-ce-block";
import { computeExplicationHighlights } from "@/lib/delf/explication-highlights";
import { DelfDocumentFrame } from "@/components/delf/frames/delf-document-frame";
import { gradeAnswer } from "@/lib/exercises/grade";
import { isGradableTaskType } from "@/lib/exercises/gradable-types";
import { EXERCISE_STACK } from "@/lib/spacing";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

// Текст запитання для одного пункту [[explication]] (задача "add an
// Explication panel to the student CE exercise rows", п.3) — N рахується
// ПОСЛІДОВНО через усі task-картки рядка в порядку показу: для
// checkbox_grid — кожен РЯДОК таблиці окремо, для multiple_choice/
// true_false (одноелементні в CE) — вся ЗАДАЧА як один пункт. Той самий
// RAW task.config, що й сама вправа отримує ДО sanitizeConfigForStudent
// (тут лише читаємо текст-мітку, не правильну відповідь).
function explicationItemLabel(tasks: ExerciseTask[], n: number): string | null {
  let counter = 0;
  for (const task of tasks) {
    const config = task.config as Record<string, unknown> | null;
    if (task.type === "checkbox_grid") {
      const rows = (config?.rows as { label?: string }[] | undefined) ?? [];
      for (const row of rows) {
        counter += 1;
        if (counter === n) return row.label ?? null;
      }
    } else if (task.type === "multiple_choice") {
      counter += 1;
      if (counter === n) {
        const items = (config?.items as { sentence?: string }[] | undefined) ?? [];
        return items[0]?.sentence ?? null;
      }
    } else if (task.type === "true_false") {
      counter += 1;
      if (counter === n) {
        const statements = (config?.statements as { text?: string }[] | undefined) ?? [];
        return statements[0]?.text ?? null;
      }
    }
  }
  return null;
}

// Сума балів задач рядка (задача "refine the CE exercise row, variant A
// 50/50", п.2/4: "the pill... using the existing total") — та сама
// формула, що resolveMaxPoints (src/app/admin/block-points.ts), узята тут
// напряму з gradeAnswer/isGradableTaskType (чисті lib-функції), а НЕ
// імпортом із block-points.ts: той файл сам імпортує
// @/lib/supabase/server (серверний модуль), небезпечний для клієнтського
// компонента.
function taskMaxPoints(task: ExerciseTask): number {
  if (!isGradableTaskType(task.type)) return 0;
  return gradeAnswer(task.type, task.config ?? {}, []).pointsPossible ?? 0;
}

function rowMaxPoints(tasks: ExerciseTask[]): number {
  return tasks.reduce((sum, task) => sum + taskMaxPoints(task), 0);
}

// DELF CE — картка ОДНОГО кластера вправи (задача "refine the student
// DELF CE exercise block", п.1): кілька сусідніх task_groups ОДНІЄЇ вправи
// (Document 1/2/3 тощо) тепер одна картка — заголовок вправи й панель
// consigne беруться ЛИШЕ з ПЕРШОЇ групи кластера (rows[0]), кожна група
// кластера — власний РЯДОК нижче (текст зліва/запитання справа). Сам
// кластер рахує src/lib/delf/group-ce-exercises.ts, викликається з
// delf-test-tasks.tsx (там видно всі сусідні CE-групи секції одразу, чого
// TaskGroupBlock — один виклик на одну групу — не може).
export type DelfCeRow = {
  group: { id: string; content_text: string | null; points_mode: string };
  tasks: ExerciseTask[];
};

// "show the line only above the first task if they all share one
// instruction, otherwise above each one" (п.7) — порівнюємо тип+сирі
// config.instructions (ДО фолбеку на DEFAULT_INSTRUCTIONS, той самий
// рядок, що й передає сама задача в TaskPanelHeader) двох задач: однакові
// -> той самий текст інструкції неодмінно вийде однаковим і в компоненті.
function sameInstruction(a: ExerciseTask, b: ExerciseTask): boolean {
  if (a.type !== b.type) return false;
  const ai = (a.config as { instructions?: string } | null)?.instructions ?? null;
  const bi = (b.config as { instructions?: string } | null)?.instructions ?? null;
  return ai === bi;
}

function headerModeFor(tasks: ExerciseTask[], index: number): "shown" | "hidden" {
  if (index === 0) return "shown";
  return sameInstruction(tasks[0], tasks[index]) ? "hidden" : "shown";
}

// "new CE exercise layout for single-document clusters" — multiple_choice
// і true_false можуть відокремити свій заголовок-інструкцію (compactHeader
// "only") від тіла (compactHeader "hidden") у ДВА окремих монтування того
// самого task (нижче, renderStackedTaskItems); checkbox_grid цього не
// підтримує (рендериться реальним ARIA-грідом, не карткою) — лишається
// ОДНИМ монтуванням, на всю ширину питань-сітки.
function canSplitHeader(task: ExerciseTask): boolean {
  return task.type === "multiple_choice" || task.type === "true_false";
}

export function DelfCeExerciseCard({
  rows,
  productId,
  allowAddWord,
  isDelf,
  lang,
  // "add an Explication panel to the student CE exercise rows" — лише
  // Entraînement показує пілюлю/панель (Examen НІКОЛИ, навіть прихованим
  // DOM — компонент просто не отримує toggle-об'єкт нижче, нема що
  // приховувати). Обов'язковий (без дефолту) проп — кожен виклик-сайт
  // мусить явно вирішити, у якому режимі він перебуває; єдиний сьогоднішній
  // виклик-сайт (delf-test-tasks.tsx) передає "entrainement" з коментарем,
  // чому це коректно сьогодні.
  mode,
}: {
  rows: DelfCeRow[];
  productId: string;
  allowAddWord: boolean;
  isDelf: boolean;
  lang: UiLang;
  mode: "entrainement" | "examen";
}) {
  const parsedRows: (DelfCeRow & { parsed: ParsedCeBlock })[] = rows.map((r) => ({
    ...r,
    parsed: parseCeBlockText(r.group.content_text ?? ""),
  }));
  const header = parsedRows[0].parsed;

  // "new CE exercise layout for single-document clusters" — кластер з
  // РІВНО одною групою (Exercices 2/3, одна document) рендериться у
  // "складеній" розкладці (текст зверху на всю ширину, запитання нижче в
  // 2 колонки) замість звичної 50/50-сітки одна-група-на-рядок; рішення
  // береться від РОЗМІРУ КЛАСТЕРА (rows.length), а не від номера вправи —
  // кластер з 2+ групами (Exercice 1, чотири документи) лишається
  // незміненим. data-layout — гачок для globals.css.
  const isStacked = rows.length === 1;

  // Відстежуємо, які задачі вже перевірені (onResult спрацьовує рівно
  // раз на реальну перевірку — той самий колбек, що TaskGroupBlock уже
  // використовує для підсумку балів блоку, тут лише ДОДАТКОВИЙ споживач).
  // openRowId — ID ЄДИНОГО рядка, чия панель зараз відкрита (локальний
  // стан, ніде не зберігається); якщо колись з'явиться реальне
  // скидання перевірки ("À revoir"), checkedTaskIds для тих задач
  // спорожниться, пілюля того рядка зникне, а сам компонент-пілюля
  // (явно умовно змонтований нижче) розмонтується й забере свій
  // локальний стан — той самий ефект, що "панель закривається", без
  // додаткового коду.
  const [checkedTaskIds, setCheckedTaskIds] = useState<ReadonlySet<string>>(new Set());
  const [openRowId, setOpenRowId] = useState<string | null>(null);

  function renderTextBlock(row: (typeof parsedRows)[number], sourceId: string, stackedColumns?: boolean) {
    return row.parsed.frame ? (
      // Тема оформлення (cadre) — сама собі контейнер (власна рамка/
      // шапка, delf-document-frame.tsx), без зайвої білої панелі навколо
      // (задача "three small appearance fixes", п.1): .delf-ce-text-panel
      // тут узагалі не рендериться.
      <DelfDocumentFrame
        frame={row.parsed.frame}
        texte={row.parsed.body}
        titre={row.parsed.title}
        sousTitre={row.parsed.sousTitre}
        rubrique={row.parsed.rubrique}
        etiquette={row.parsed.etiquette}
        site={row.parsed.site}
        accroche={row.parsed.accroche}
        notes={row.parsed.notes}
        notesIcon={row.parsed.notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        stackedColumns={stackedColumns}
      />
    ) : (
      <div className="delf-ce-text-panel">
        <DelfDocumentFrame
          frame={null}
          texte={row.parsed.body}
          titre={row.parsed.title}
          sousTitre={row.parsed.sousTitre}
          rubrique={row.parsed.rubrique}
          etiquette={row.parsed.etiquette}
          site={row.parsed.site}
          accroche={row.parsed.accroche}
          notes={row.parsed.notes}
          notesIcon={row.parsed.notesIcon}
          productId={productId}
          sourceId={sourceId}
          allowAddWord={allowAddWord}
        />
      </div>
    );
  }

  // Панель "Explication" (задача "add an Explication panel to the student
  // CE exercise rows") — під усім рядком (обидві колонки/на всю ширину),
  // та сама розмітка для 50/50 і "складеної" розкладки (п.2 нової задачі:
  // "stays under all the questions at full width, with its 50/50 inner
  // grid as now") — винесена в окрему функцію, щоб не дублювати між двома
  // гілками рендеру рядка нижче.
  function renderExplicationPanel(row: (typeof parsedRows)[number], explicationPanelId: string) {
    return (
      <div id={explicationPanelId} className="delf-ce-explication-panel">
        <div className="delf-ce-explication-grid">
          <div className="delf-ce-explication-col">
            <span className="delf-ce-column-label">{t(lang, "delf.testPage.annotatedTextLabel")}</span>
            {row.parsed.frame ? (
              <DelfDocumentFrame
                frame={row.parsed.frame}
                texte={row.parsed.body}
                titre={row.parsed.title}
                sousTitre={row.parsed.sousTitre}
                rubrique={row.parsed.rubrique}
                etiquette={row.parsed.etiquette}
                site={row.parsed.site}
                accroche={row.parsed.accroche}
                notes={row.parsed.notes}
                notesIcon={row.parsed.notesIcon}
                productId={productId}
                sourceId={`${row.group.id}-annotated`}
                allowAddWord={allowAddWord}
                textHighlights={computeExplicationHighlights(row.parsed.body, row.parsed.explication)}
                accrocheHighlights={
                  row.parsed.accroche
                    ? computeExplicationHighlights(row.parsed.accroche, row.parsed.explication)
                    : undefined
                }
              />
            ) : (
              <div className="delf-ce-text-panel">
                <DelfDocumentFrame
                  frame={null}
                  texte={row.parsed.body}
                  titre={row.parsed.title}
                  sousTitre={row.parsed.sousTitre}
                  rubrique={row.parsed.rubrique}
                  etiquette={row.parsed.etiquette}
                  site={row.parsed.site}
                  accroche={row.parsed.accroche}
                  notes={row.parsed.notes}
                  notesIcon={row.parsed.notesIcon}
                  productId={productId}
                  sourceId={`${row.group.id}-annotated`}
                  allowAddWord={allowAddWord}
                  textHighlights={computeExplicationHighlights(row.parsed.body, row.parsed.explication)}
                  accrocheHighlights={
                    row.parsed.accroche
                      ? computeExplicationHighlights(row.parsed.accroche, row.parsed.explication)
                      : undefined
                  }
                />
              </div>
            )}
          </div>
          <div className="delf-ce-explication-col">
            <span className="delf-ce-column-label">{t(lang, "delf.testPage.whyLabel")}</span>
            <ul className="delf-ce-explication-list">
              {row.parsed.explication.map((item) => {
                const question = explicationItemLabel(row.tasks, item.n);
                return (
                  <li key={item.n} className="delf-ce-explication-item">
                    <span className="delf-ce-explication-badge" aria-hidden="true">
                      {item.n}
                    </span>
                    <div className="min-w-0">
                      {question && <p className="delf-ce-explication-question">{question}</p>}
                      <span className="delf-ce-explication-answer-chip">
                        {t(lang, "delf.testPage.explicationAnswer", { answer: item.answer })}
                      </span>
                      <div className="delf-ce-explication-explanation">
                        <DelfReadingText
                          text={item.explanation}
                          productId={productId}
                          sourceId={`${row.group.id}-expl-${item.n}`}
                          allowAddWord={allowAddWord}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="delf-ce-block" data-layout={isStacked ? "stacked" : "grid"}>
      {header.exercise && (
        <div className="delf-ce-block-header">
          <span className="delf-ce-exercise-chip">{t(lang, "delf.testPage.exerciseChip", { n: header.exercise.n })}</span>
          {header.exercise.points !== null && (
            <span className="delf-ce-points-pill">
              <Star size={14} aria-hidden="true" />
              {t(lang, "delf.testPage.pointsSuffix", { n: header.exercise.points })}
            </span>
          )}
        </div>
      )}

      {header.consigne && (
        <div className="delf-ce-instruction-panel">
          <Info size={14} aria-hidden="true" className="delf-ce-instruction-icon" />
          <div className="min-w-0">
            <p className="delf-ce-instruction-label">{t(lang, "delf.testPage.instructionLabel")}</p>
            {/* "consigne panel spacing" — розбиваємо на абзаци за ПОРОЖНІМИ
                рядками (не за кожним \n: один буллет-список лишається
                ОДНИМ абзацем, кожен рядок усередині нього — й далі
                окремий рядок через white-space:pre-line нижче), кожен
                абзац — окремий <p> із margin-top 8px (CSS, сусідський
                селектор) замість порожнього рядка, що раніше малювався
                як повна пуста лінія всередині ОДНОГО <p> (white-
                space:pre-wrap). Збережений текст (content_text) не
                міняється — лише спосіб рендеру. */}
            {header.consigne
              .split(/\n[ \t]*\n+/)
              .map((paragraph) => paragraph.trim())
              .filter(Boolean)
              .map((paragraph, i) => (
                <p key={i} className="delf-ce-instruction-body">
                  {parseInlineBold(paragraph).map((seg, j) =>
                    seg.bold ? <strong key={j}>{seg.text}</strong> : <Fragment key={j}>{seg.text}</Fragment>
                  )}
                </p>
              ))}
          </div>
        </div>
      )}

      {/* "Текст"/"Запитання" — у 50/50-розкладці обидва чипи на всю
          ширину своєї колонки, ОДИН спільний рядок над усіма групами
          кластера (задача "fix layout issues in the CE exercise rows",
          п.1); "складена" розкладка (isStacked) показує ці самі чипи
          ПО-ОДНОМУ, безпосередньо над своїм блоком (текст/запитання),
          нижче в самому рядку — там немає сенсу в спільному 2-колонковому
          рядку чипів, групи все одно рівно одна. */}
      {!isStacked && (
        <div className="delf-ce-column-labels">
          <span className="delf-ce-column-label">
            <FileText size={16} aria-hidden="true" />
            {t(lang, "delf.testPage.textLabel")}
          </span>
          <span className="delf-ce-column-label">
            <ListChecks size={16} aria-hidden="true" />
            {t(lang, "delf.testPage.questionsLabel")}
          </span>
        </div>
      )}

      {parsedRows.map((row, index) => {
        // Пілюля суми балів РЯДКА (задача "fix layout issues in the CE
        // exercise rows", п.2) — тепер на лінії інструкції першої задачі
        // цього рядка (compactPointsText, TaskPanelHeader), а не на
        // окремій лінії; задачі 2+ того самого рядка цей текст не
        // отримують — пілюля показується рівно один раз на рядок.
        const rowPoints = rowMaxPoints(row.tasks);
        const rowPointsText = rowPoints > 0 ? t(lang, "delf.testPage.pointsSuffix", { n: rowPoints }) : null;
        // Пілюля "Пояснення" (задача "add an Explication panel to the
        // student CE exercise rows") — лише Entraînement, лише коли в
        // групи є [[explication]], і лише коли УСІ задачі рядка вже
        // перевірені; рендериться на ОСТАННІЙ задачі рядка нижче
        // (taskIndex === row.tasks.length - 1), для рядка з одною
        // задачею це та сама задача.
        const rowAllChecked = row.tasks.every((task) => checkedTaskIds.has(task.id));
        const rowShowsExplicationPill = mode === "entrainement" && row.parsed.explication.length > 0 && rowAllChecked;
        const explicationPanelId = `explication-panel-${row.group.id}`;

        if (isStacked) {
          return (
            <div key={row.group.id} className="delf-ce-row">
              <span className="delf-ce-column-label">
                <FileText size={16} aria-hidden="true" />
                {t(lang, "delf.testPage.textLabel")}
              </span>
              <div className="delf-ce-stacked-text" data-frame={row.parsed.frame?.name ?? "none"}>
                {renderTextBlock(row, row.group.id, true)}
              </div>

              {row.tasks.length > 0 && (
                <>
                  <span className="delf-ce-column-label delf-ce-stacked-questions-label">
                    <ListChecks size={16} aria-hidden="true" />
                    {t(lang, "delf.testPage.questionsLabel")}
                  </span>
                  <div className="delf-ce-questions-panel delf-ce-questions-grid">
                    {row.tasks.flatMap((task, taskIndex): ReactNode[] => {
                      const headerMode = headerModeFor(row.tasks, taskIndex);
                      const splittable = canSplitHeader(task);
                      const items: ReactNode[] = [];
                      // Заголовок-інструкція спільний на всю групу задач
                      // (headerMode "shown" — перша задача групи) —
                      // рендериться ОКРЕМИМ монтуванням тієї самої задачі
                      // (compactHeader="only"), на всю ширину сітки
                      // запитань; тіло (нижче) для ВСІХ задач групи,
                      // включно з першою, завжди compactHeader="hidden".
                      if (headerMode === "shown" && splittable) {
                        items.push(
                          <div key={`${task.id}-header`} className="delf-ce-question-span">
                            <ExerciseBlock
                              task={task}
                              lang={lang}
                              hidePoints={row.group.points_mode === "flat"}
                              isDelf={isDelf}
                              showPlaque={false}
                              compactHeader="only"
                              compactPoints
                              compactPointsText={taskIndex === 0 ? rowPointsText : undefined}
                              compactConfirm
                            />
                          </div>
                        );
                      }
                      // checkbox_grid (не ділиться) лишається одним
                      // монтуванням на всю ширину сітки, як і раніше
                      // (never squeezed into a single grid cell) —
                      // РІВНО той самий compactHeader, що й headerMode
                      // (shown/hidden), без "only"/"hidden"-пари.
                      const fullSpan = !splittable;
                      items.push(
                        <div
                          key={task.id}
                          id={`task-${task.id}`}
                          className={`scroll-mt-4 ${EXERCISE_STACK} ${fullSpan ? "delf-ce-question-span" : ""}`}
                        >
                          <ExerciseBlock
                            task={task}
                            lang={lang}
                            hidePoints={row.group.points_mode === "flat"}
                            isDelf={isDelf}
                            showPlaque={false}
                            compactHeader={splittable ? "hidden" : headerMode}
                            compactPoints
                            compactPointsText={!splittable && taskIndex === 0 ? rowPointsText : undefined}
                            compactConfirm
                            onResult={() =>
                              setCheckedTaskIds((prev) => (prev.has(task.id) ? prev : new Set(prev).add(task.id)))
                            }
                            explicationToggle={
                              taskIndex === row.tasks.length - 1 && rowShowsExplicationPill
                                ? {
                                    open: openRowId === row.group.id,
                                    onToggle: () =>
                                      setOpenRowId((prev) => (prev === row.group.id ? null : row.group.id)),
                                    panelId: explicationPanelId,
                                  }
                                : undefined
                            }
                          />
                        </div>
                      );
                      return items;
                    })}
                  </div>
                </>
              )}

              {openRowId === row.group.id && renderExplicationPanel(row, explicationPanelId)}
            </div>
          );
        }

        return (
          <div key={row.group.id} className={`delf-ce-row ${index > 0 ? "delf-ce-row--divider" : ""}`}>
            <div className="delf-ce-columns">
              {renderTextBlock(row, row.group.id)}

              {row.tasks.length > 0 && (
                <div className="delf-ce-questions-panel">
                  <div className="flex flex-col gap-8 md:gap-12">
                    {row.tasks.map((task, taskIndex) => (
                      <div key={task.id} id={`task-${task.id}`} className={`scroll-mt-4 ${EXERCISE_STACK}`}>
                        <ExerciseBlock
                          task={task}
                          lang={lang}
                          hidePoints={row.group.points_mode === "flat"}
                          isDelf={isDelf}
                          showPlaque={false}
                          compactHeader={headerModeFor(row.tasks, taskIndex)}
                          compactPoints
                          compactPointsText={taskIndex === 0 ? rowPointsText : undefined}
                          compactConfirm
                          onResult={() =>
                            setCheckedTaskIds((prev) => (prev.has(task.id) ? prev : new Set(prev).add(task.id)))
                          }
                          explicationToggle={
                            taskIndex === row.tasks.length - 1 && rowShowsExplicationPill
                              ? {
                                  open: openRowId === row.group.id,
                                  onToggle: () =>
                                    setOpenRowId((prev) => (prev === row.group.id ? null : row.group.id)),
                                  panelId: explicationPanelId,
                                }
                              : undefined
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Панель "Explication" (задача "add an Explication panel to
                the student CE exercise rows") — під усім рядком (обидві
                колонки), а не всередині .delf-ce-questions-panel: саме
                тому стан відкриття живе тут (openRowId), а не в задачі,
                що лише ТРИГЕРИТЬ його через explicationToggle вище. */}
            {openRowId === row.group.id && renderExplicationPanel(row, explicationPanelId)}
          </div>
        );
      })}
    </div>
  );
}
