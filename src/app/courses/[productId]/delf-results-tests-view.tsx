"use client";

import { useState } from "react";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { formatPointsLocalized, formatScoreLocalized } from "@/lib/exercises/format-points";
import { COMPETENCE_CODES, type CompetenceCode } from "@/lib/delf/results-data";
import type { TestRow } from "./delf-results-types";

type Filter = "all" | "passed" | "failed" | "in_progress";

const FILTERS: { value: Filter; labelKey: MessageKey }[] = [
  { value: "all", labelKey: "delf.results.filterAll" },
  { value: "passed", labelKey: "delf.results.filterPassed" },
  { value: "failed", labelKey: "delf.results.filterFailed" },
  { value: "in_progress", labelKey: "delf.results.filterInProgress" },
];

const STATUS_LABEL_KEY: Record<TestRow["status"], MessageKey> = {
  passed: "delf.results.statusPassed",
  failed: "delf.results.statusFailed",
  in_progress: "delf.results.statusInProgress",
};
const STATUS_CLASS: Record<TestRow["status"], string> = {
  passed: "delf-results-status--passed",
  failed: "delf-results-status--failed",
  in_progress: "delf-results-status--progress",
};

export function DelfResultsTestsView({
  lang,
  publishedCount,
  testRows,
}: {
  lang: UiLang;
  publishedCount: number;
  testRows: TestRow[];
}) {
  const [filter, setFilter] = useState<Filter>("all");

  // "completed tests out of published tests" (п.2 задачі) — completed =
  // статус passed/failed (НЕ "почато"): "in progress" тест усе одно
  // started, але не completed.
  const completed = testRows.filter((r) => r.status === "passed" || r.status === "failed");
  const passedCount = testRows.filter((r) => r.status === "passed").length;
  const averageTotal =
    completed.length > 0
      ? completed.reduce((sum, r) => sum + (r.totalScore ?? 0), 0) / completed.length
      : null;

  const filtered = filter === "all" ? testRows : testRows.filter((r) => r.status === filter);

  if (testRows.length === 0) {
    return <p className="delf-results-empty">{t(lang, "delf.results.emptyNoTests")}</p>;
  }

  return (
    <div>
      <div className="delf-results-summary-row">
        <span className="delf-results-summary-chip">
          {t(lang, "delf.results.summaryCompleted", { completed: completed.length, total: publishedCount })}
        </span>
        <span className="delf-results-summary-chip">
          {t(lang, "delf.results.summaryPassed", { n: passedCount })}
        </span>
        <span className="delf-results-summary-chip">
          {t(lang, "delf.results.summaryAverage", {
            value: averageTotal === null ? "—" : formatScoreLocalized(averageTotal, lang),
          })}
        </span>
      </div>

      <div className="delf-results-filter-row" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            role="tab"
            aria-selected={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`delf-results-filter-chip ${filter === f.value ? "delf-results-filter-chip--active" : ""}`}
          >
            {t(lang, f.labelKey)}
          </button>
        ))}
      </div>

      <div className="delf-results-table">
        <div className="delf-results-row delf-results-row--head" aria-hidden="true">
          <span>{t(lang, "delf.results.colTest")}</span>
          {COMPETENCE_CODES.map((code) => (
            <span key={code}>{code.toUpperCase()}</span>
          ))}
          <span>{t(lang, "delf.results.colTotal")}</span>
          <span>{t(lang, "delf.results.colStatus")}</span>
        </div>

        {filtered.map((row) => (
          <div key={`${row.kind}:${row.testNumber}`} className="delf-results-row">
            <span className="delf-results-cell" data-label={t(lang, "delf.results.colTest")}>
              {row.title}
            </span>
            {COMPETENCE_CODES.map((code: CompetenceCode) => (
              <span key={code} className="delf-results-cell" data-label={code.toUpperCase()}>
                {row.competences[code] ? formatPointsLocalized(row.competences[code]!.score, row.competences[code]!.max, lang) : "—"}
              </span>
            ))}
            <span className="delf-results-cell" data-label={t(lang, "delf.results.colTotal")}>
              {row.totalScore === null ? "—" : formatPointsLocalized(row.totalScore, row.totalMax, lang)}
            </span>
            <span className="delf-results-cell delf-results-cell--status" data-label={t(lang, "delf.results.colStatus")}>
              <span className={`delf-results-status-pill ${STATUS_CLASS[row.status]}`}>
                {t(lang, STATUS_LABEL_KEY[row.status])}
              </span>
              {row.isExamComplete && (
                <span className="delf-results-exam-tag">{t(lang, "delf.results.examTag")}</span>
              )}
            </span>
          </div>
        ))}

        {filtered.length === 0 && (
          <p className="delf-results-empty">{t(lang, "delf.results.emptyNoMatch")}</p>
        )}
      </div>
    </div>
  );
}
