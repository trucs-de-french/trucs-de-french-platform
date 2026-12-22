"use client";

import { useState } from "react";
import { ClipboardList, ListChecks } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { CompetenceCode } from "@/lib/delf/results-data";
import type { TestRow, ExerciseRow } from "./delf-results-types";
import { DelfResultsTestsView } from "./delf-results-tests-view";
import { DelfResultsExercisesView } from "./delf-results-exercises-view";

// Два великих switch-картки "Тести"/"Вправи" (задача "build the DELF
// Results tab", п.2) — той самий .delf-mode-card-grid/.delf-mode-card*
// вигляд, що Entraînement/Examen (delf-mode-tabs.tsx): ОДНОЧАСНО
// правильний стиль ("styled like the Entraînement / Examen cards") і
// нуль нового CSS для самого перемикача.
const VIEWS: { value: "tests" | "exercises"; icon: typeof ClipboardList; titleKey: "delf.results.testsTitle" | "delf.results.exercisesTitle"; descKey: "delf.results.testsDesc" | "delf.results.exercisesDesc" }[] = [
  { value: "tests", icon: ClipboardList, titleKey: "delf.results.testsTitle", descKey: "delf.results.testsDesc" },
  { value: "exercises", icon: ListChecks, titleKey: "delf.results.exercisesTitle", descKey: "delf.results.exercisesDesc" },
];

export function DelfResultsSwitch({
  lang,
  publishedCount,
  testRows,
  exerciseRowsByTest,
}: {
  lang: UiLang;
  publishedCount: number;
  testRows: TestRow[];
  exerciseRowsByTest: Record<string, Record<CompetenceCode, ExerciseRow[]>>;
}) {
  const [view, setView] = useState<"tests" | "exercises">("tests");

  return (
    <div className="mt-2">
      <div className="delf-mode-card-grid">
        {VIEWS.map((v) => {
          const Icon = v.icon;
          const isActive = view === v.value;
          return (
            <button
              key={v.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => setView(v.value)}
              className={`delf-mode-card ${isActive ? "delf-mode-card--selected" : ""}`}
            >
              <span className="delf-mode-card-head">
                <Icon size={28} strokeWidth={2} aria-hidden="true" className="delf-mode-card-icon" />
                <span className="delf-mode-card-title">{t(lang, v.titleKey)}</span>
              </span>
              <span className="delf-mode-card-desc">{t(lang, v.descKey)}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        {view === "tests" ? (
          <DelfResultsTestsView lang={lang} publishedCount={publishedCount} testRows={testRows} />
        ) : (
          <DelfResultsExercisesView
            lang={lang}
            testRows={testRows}
            exerciseRowsByTest={exerciseRowsByTest}
          />
        )}
      </div>
    </div>
  );
}
