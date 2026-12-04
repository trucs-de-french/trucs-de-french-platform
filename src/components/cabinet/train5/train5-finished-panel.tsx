"use client";

// Тимчасовий екран завершення "Тренування 5 хв" (крок 3) — лише
// підсумкові числа (без відсотків, задача прямо забороняє) і дві кнопки.
// Окремий МАЛЕНЬКИЙ компонент (не inline у train5-play-view.tsx) САМЕ
// для того, щоб крок 4 замінив ЛИШЕ цей файл новим дизайном результатів
// (той самий props-контракт: summary+onAgain), без торкання play-view чи
// збору результатів.
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { Train5OutcomeSummary } from "@/lib/cabinet/train5-session";

export function Train5FinishedPanel({
  lang,
  summary,
  saveState,
  onRetrySave,
  onAgain,
}: {
  lang: UiLang;
  summary: Train5OutcomeSummary;
  saveState: "idle" | "saving" | "error" | "saved";
  onRetrySave: () => void;
  onAgain: () => void;
}) {
  return (
    <div className="train-card train-play-summary" aria-live="polite" aria-label={t(lang, "cabinet.train5.finished.title")}>
      <h2 className="train-play-summary-score">{t(lang, "cabinet.train5.finished.title")}</h2>
      {summary.wordsTotal > 0 && (
        <p className="train-status-text">
          {t(lang, "cabinet.train5.finished.wordsLine", { correct: summary.wordsCorrect, total: summary.wordsTotal })}
        </p>
      )}
      {summary.mistakesTotal > 0 && (
        <p className="train-status-text">
          {t(lang, "cabinet.train5.finished.mistakesLine", {
            corrected: summary.mistakesCorrected,
            total: summary.mistakesTotal,
          })}
        </p>
      )}

      {saveState === "error" && (
        <div className="train-results-save-error">
          <p className="train-status-text">{t(lang, "cabinet.dictionary.train.results.saveError")}</p>
          <button type="button" className="dictionary-context-toggle" onClick={onRetrySave}>
            {t(lang, "cabinet.dictionary.train.results.retrySave")}
          </button>
        </div>
      )}

      <div className="train-cta-bar">
        <div className="train-results-secondary-row">
          <button
            type="button"
            className="train-cta-secondary train-cta-button"
            disabled={saveState === "saving"}
            onClick={onAgain}
          >
            {t(lang, "cabinet.train5.finished.again")}
          </button>
          <a href="/cabinet" className="train-cta-secondary train-cta-button">
            {t(lang, "cabinet.train5.finished.toCabinet")}
          </a>
        </div>
      </div>
    </div>
  );
}
