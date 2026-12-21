"use client";

import { Fragment } from "react";
import { Info, FileText, ListChecks, Star } from "lucide-react";
import { ExerciseBlock, type ExerciseTask } from "./exercise-block";
import { parseCeBlockText, parseInlineBold, type ParsedCeBlock } from "@/lib/delf/parse-ce-block";
import { DelfDocumentFrame } from "@/components/delf/frames/delf-document-frame";
import { gradeAnswer } from "@/lib/exercises/grade";
import { isGradableTaskType } from "@/lib/exercises/gradable-types";
import { EXERCISE_STACK } from "@/lib/spacing";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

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

export function DelfCeExerciseCard({
  rows,
  productId,
  allowAddWord,
  isDelf,
  lang,
}: {
  rows: DelfCeRow[];
  productId: string;
  allowAddWord: boolean;
  isDelf: boolean;
  lang: UiLang;
}) {
  const parsedRows: (DelfCeRow & { parsed: ParsedCeBlock })[] = rows.map((r) => ({
    ...r,
    parsed: parseCeBlockText(r.group.content_text ?? ""),
  }));
  const header = parsedRows[0].parsed;

  return (
    <div className="delf-ce-block">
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
            <p className="delf-ce-instruction-body">
              {parseInlineBold(header.consigne).map((seg, i) =>
                seg.bold ? <strong key={i}>{seg.text}</strong> : <Fragment key={i}>{seg.text}</Fragment>
              )}
            </p>
          </div>
        </div>
      )}

      <div className="delf-ce-column-labels">
        <span className="delf-ce-column-label">
          <FileText size={16} aria-hidden="true" />
          {t(lang, "delf.testPage.textLabel")}
        </span>
        <div className="delf-ce-column-labels-right">
          <span className="delf-ce-column-label">
            <ListChecks size={16} aria-hidden="true" />
            {t(lang, "delf.testPage.questionsLabel")}
          </span>
          {/* Пілюля балів першого рядка — одразу тут, на тій самій лінії,
              що "Запитання" (задача, п.2). Рядки 2+ (Exercice 1: 4 групи
              в одному кластері) не мають спільного рядка лейблів, тож
              для них — власна .delf-ce-row-points-row над картками
              запитань, та сама пілюля. "Належить першій групі задач
              рядка" = рахується з tasks ЦЬОГО рядка (кожен DelfCeRow —
              рівно одна task_group, тож "перша група" й "уся група
              рядка" тут одне й те саме; кілька карток усередині неї
              дають ОДНУ пілюлю з сумою, "using the existing total"). */}
          {rowMaxPoints(parsedRows[0].tasks) > 0 && (
            <span className="delf-ce-row-points-pill">
              {t(lang, "delf.testPage.pointsSuffix", { n: rowMaxPoints(parsedRows[0].tasks) })}
            </span>
          )}
        </div>
      </div>

      {parsedRows.map((row, index) => (
        <div key={row.group.id} className={`delf-ce-row ${index > 0 ? "delf-ce-row--divider" : ""}`}>
          <div className="delf-ce-columns">
            {row.parsed.frame ? (
              // Тема оформлення (cadre) — сама собі контейнер (власна
              // рамка/шапка, delf-document-frame.tsx), без зайвої білої
              // панелі навколо (задача "three small appearance fixes",
              // п.1): .delf-ce-text-panel тут узагалі не рендериться.
              <DelfDocumentFrame
                frame={row.parsed.frame}
                texte={row.parsed.body}
                titre={row.parsed.title}
                sousTitre={row.parsed.sousTitre}
                rubrique={row.parsed.rubrique}
                etiquette={row.parsed.etiquette}
                site={row.parsed.site}
                notes={row.parsed.notes}
                productId={productId}
                sourceId={row.group.id}
                allowAddWord={allowAddWord}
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
                  notes={row.parsed.notes}
                  productId={productId}
                  sourceId={row.group.id}
                  allowAddWord={allowAddWord}
                />
              </div>
            )}

            {row.tasks.length > 0 && (
              <div className="delf-ce-questions-panel">
                {/* Рядки 2+ кластера (Exercice 1: 4 групи) не мають
                    спільного рядка лейблів над собою — пілюля балів ЦЬОГО
                    рядка йде тут, над його картками запитань (рядок 0 вже
                    показав свою поруч із "Запитання" вище). Сама ЛІНІЯ
                    (32px, delf-ce-row-points-row) рендериться БЕЗУМОВНО
                    для index>0 — навіть коли пілюлі нема (rowMaxPoints
                    === 0), вона лишається порожньою "буферною" лінією,
                    щоб інструкція нижче ніколи не опинялась першим
                    елементом панелі й не могла "зіллятись" із чимось
                    вище за жодної ширини (задача "fix the position of
                    the task points pill in the CE exercise rows"). */}
                {index > 0 && (
                  <div className="delf-ce-row-points-row">
                    {rowMaxPoints(row.tasks) > 0 && (
                      <span className="delf-ce-row-points-pill">
                        {t(lang, "delf.testPage.pointsSuffix", { n: rowMaxPoints(row.tasks) })}
                      </span>
                    )}
                  </div>
                )}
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
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
