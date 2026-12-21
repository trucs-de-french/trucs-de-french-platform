"use client";

import { Info, FileText } from "lucide-react";
import { ExerciseBlock, type ExerciseTask } from "./exercise-block";
import { DelfReadingText } from "./delf-reading-text";
import { parseCeBlockText } from "@/lib/delf/parse-ce-block";
import { EXERCISE_STACK } from "@/lib/spacing";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

// DELF CE text-блок (задача "restyle the student DELF test page", п.6) —
// окрема картка з маркерами [[exercice:N:P]]/[[consigne]]/[[titre]]/
// [[texte]]/[[notes]] у content_text (parse-ce-block.ts), двоколонковий
// макет (текст зліва/запитання справа). Викликається з TaskGroupBlock
// ЛИШЕ коли content_type="text" і delf_section="CE" — усі інші блоки
// (CO/PE/PO, не-CE, аудіо/відео/embed) і далі йдуть старим шляхом у
// самому task-group-block.tsx, без змін.
//
// consigne/titre/notes — ПЛАЗНИЙ текст (не HTML), той самий принцип, що
// вже в DelfReadingText/body нижче (CE content_text ЗАВЖДИ рендериться як
// текст, не dangerouslySetInnerHTML, — одне й те саме поле БД, один і той
// самий спосіб читання для всіх його частин).
export function DelfCeBlock({
  group,
  tasks,
  productId,
  allowAddWord,
  isDelf,
  lang,
}: {
  group: { id: string; content_text: string | null; points_mode: string };
  tasks: ExerciseTask[];
  productId: string;
  allowAddWord: boolean;
  isDelf: boolean;
  lang: UiLang;
}) {
  const parsed = parseCeBlockText(group.content_text ?? "");

  return (
    <div className="delf-ce-block">
      {parsed.exercise && (
        <div className="delf-ce-block-header">
          <span className="delf-ce-exercise-chip">{t(lang, "delf.testPage.exerciseChip", { n: parsed.exercise.n })}</span>
          {parsed.exercise.points !== null && (
            <span className="delf-ce-exercise-points">{t(lang, "delf.testPage.pointsSuffix", { n: parsed.exercise.points })}</span>
          )}
        </div>
      )}

      {parsed.consigne && (
        <div className="delf-ce-instruction-panel">
          <Info size={14} aria-hidden="true" className="delf-ce-instruction-icon" />
          <div className="min-w-0">
            <p className="delf-ce-instruction-label">{t(lang, "delf.testPage.instructionLabel")}</p>
            <p className="delf-ce-instruction-body">{parsed.consigne}</p>
          </div>
        </div>
      )}

      <div className="delf-ce-columns">
        <div className="delf-ce-text-card">
          <p className="delf-ce-text-label">
            <FileText size={13} aria-hidden="true" />
            <span>{t(lang, "delf.testPage.textLabel")}</span>
          </p>
          {parsed.title && <p className="delf-ce-reading-title">{parsed.title}</p>}
          <DelfReadingText text={parsed.body} productId={productId} sourceId={group.id} allowAddWord={allowAddWord} />
          {parsed.notes && <p className="delf-ce-notes">{parsed.notes}</p>}
        </div>

        {tasks.length > 0 && (
          <div className="delf-ce-questions-card">
            <p className="delf-ce-questions-label">{t(lang, "delf.testPage.questionsLabel")}</p>
            <div className="flex flex-col gap-8 md:gap-12">
              {tasks.map((task) => (
                <div key={task.id} id={`task-${task.id}`} className={`scroll-mt-4 ${EXERCISE_STACK}`}>
                  <ExerciseBlock
                    task={task}
                    lang={lang}
                    hidePoints={group.points_mode === "flat"}
                    isDelf={isDelf}
                    showPlaque={false}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
