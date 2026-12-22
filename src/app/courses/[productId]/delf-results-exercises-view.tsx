"use client";

import { useState } from "react";
import Link from "next/link";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { formatPointsLocalized } from "@/lib/exercises/format-points";
import { COMPETENCE_CODES, type CompetenceCode } from "@/lib/delf/results-data";
import type { TestRow, ExerciseRow } from "./delf-results-types";

const COMPETENCE_LABEL_KEY: Record<CompetenceCode, MessageKey> = {
  co: "delf.section.co",
  ce: "delf.section.ce",
  pe: "delf.section.pe",
  po: "delf.section.po",
};

export function DelfResultsExercisesView({
  lang,
  testRows,
  exerciseRowsByTest,
}: {
  lang: UiLang;
  testRows: TestRow[];
  exerciseRowsByTest: Record<string, Record<CompetenceCode, ExerciseRow[]>>;
}) {
  const [competence, setCompetence] = useState<CompetenceCode>("ce");
  const [testKey, setTestKey] = useState<string>(
    testRows.length > 0 ? `${testRows[0].kind}:${testRows[0].testNumber}` : ""
  );

  if (testRows.length === 0) {
    return <p className="delf-results-empty">{t(lang, "delf.results.emptyNoTests")}</p>;
  }

  const rows = exerciseRowsByTest[testKey]?.[competence] ?? [];

  return (
    <div>
      <div className="delf-section-pill-row">
        {COMPETENCE_CODES.map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setCompetence(code)}
            className={`delf-section-pill ${competence === code ? "delf-section-pill--selected" : ""}`}
          >
            {code.toUpperCase()}
          </button>
        ))}
      </div>

      <label className="delf-results-test-selector">
        <span className="sr-only">{t(lang, "delf.results.testSelectorLabel")}</span>
        <select
          value={testKey}
          onChange={(e) => setTestKey(e.target.value)}
          className="delf-results-test-select"
        >
          {testRows.map((r) => (
            <option key={`${r.kind}:${r.testNumber}`} value={`${r.kind}:${r.testNumber}`}>
              {r.title}
            </option>
          ))}
        </select>
      </label>

      {rows.length === 0 ? (
        <p className="delf-results-empty">
          {t(lang, "delf.results.emptyNoExercises", { competence: t(lang, COMPETENCE_LABEL_KEY[competence]) })}
        </p>
      ) : (
        <div className="delf-results-table">
          <div className="delf-results-row delf-results-row--head delf-results-row--exercises" aria-hidden="true">
            <span>{t(lang, "delf.results.colExercise")}</span>
            <span>{t(lang, "delf.results.colAttempts")}</span>
            <span>{t(lang, "delf.results.colScore")}</span>
            <span />
          </div>
          {rows.map((row) => (
            <div key={row.exerciseNumber} className="delf-results-row delf-results-row--exercises">
              <span className="delf-results-cell" data-label={t(lang, "delf.results.colExercise")}>
                {t(lang, "delf.results.exerciseLabel", { n: row.exerciseNumber })}
              </span>
              <span className="delf-results-cell" data-label={t(lang, "delf.results.colAttempts")}>
                {row.attemptsCount}
              </span>
              <span className="delf-results-cell" data-label={t(lang, "delf.results.colScore")}>
                {row.previousScore !== null && (
                  <span className="delf-results-previous-score">
                    {t(lang, "delf.results.previousScore", {
                      score: formatPointsLocalized(row.previousScore, row.latestMax, lang),
                    })}
                  </span>
                )}
                <span className="delf-results-latest-score">
                  {formatPointsLocalized(row.latestScore, row.latestMax, lang)}
                </span>
              </span>
              <span className="delf-results-cell delf-results-cell--action">
                <Link href={row.href} className="delf-results-view-link">
                  {t(lang, "delf.results.viewButton")}
                </Link>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
