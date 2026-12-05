"use client";

// Спільні частини екрана результатів "Тренувати мої слова"
// (train-play-view.tsx, рядки ~373-488 ДО цього винесення) — тепер
// також використовуються train5 (задача "Тренування 5 хв", крок 4):
// пілюлі розбивки за типом (TrainResultsBreakdown) і плитки "Слова для
// повторення"/"Усі відповіді правильні" (TrainResultsReviewSection).
// TYPE_ICON/SHORT_TYPE_KEY — ОДНЕ джерело правди для обох типів
// викликачів (раніше дублювались локально в train-play-view.tsx) — усі
// 6 QuestionType (word-training-session.ts), не лише 4 старих, бо
// SHORT_TYPE_KEY/TYPE_ICON типово мусять покривати повний union
// (Record<QuestionType, ...>), навіть якщо train-play-view.tsx сама
// ніколи не рендерить lettersMissing/reverseChoice (enabledTypes там
// завжди ⊆ старих 4).
//
// ЧОГО тут немає навмисно (задача "extract if clean, otherwise reuse
// classes"): заголовок-рахунок/заохочення, кнопки, "Показати помилки
// ще раз"/налаштування-лінк (лише train-play-view.tsx — query-параметри
// сесії словника) чи "Додати до словника" (лише train5 — слова без
// savedWordId). Ці частини розходяться достатньо, щоб повне злиття в
// один компонент вимагало б більшої кількості умовних пропсів, ніж
// просто дублювання кількох рядків JSX — тож лишені окремими в кожному
// викликачі, той самий принцип, що решта фічі.
import { Layers, Languages, Shuffle, AlignLeft, SpellCheck, ArrowLeftRight } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { MessageKey } from "@/lib/i18n/messages/uk";
import type { UiLang } from "@/lib/ui/product-lang";
import type { AccuracyBand, QuestionType } from "@/lib/cabinet/word-training-session";
import { TRAIN_TYPE_CHIP_KEY } from "./train-question-block";

export const ENCOURAGEMENT_KEY: Record<AccuracyBand, MessageKey> = {
  low: "cabinet.dictionary.train.results.encouragementLow",
  mid: "cabinet.dictionary.train.results.encouragementMid",
  high: "cabinet.dictionary.train.results.encouragementHigh",
};

export const TYPE_ICON: Record<QuestionType, typeof Layers> = {
  cards: Layers,
  choice: Languages,
  unscramble: Shuffle,
  gap: AlignLeft,
  lettersMissing: SpellCheck,
  reverseChoice: ArrowLeftRight,
};

export const SHORT_TYPE_KEY: Record<QuestionType, MessageKey> = {
  cards: "cabinet.dictionary.train.results.shortCards",
  choice: "cabinet.dictionary.train.results.shortChoice",
  unscramble: "cabinet.dictionary.train.results.shortUnscramble",
  gap: "cabinet.dictionary.train.results.shortGap",
  lettersMissing: "cabinet.dictionary.train.results.shortLettersMissing",
  reverseChoice: "cabinet.dictionary.train.results.shortReverseChoice",
};

export type TypeBreakdownEntryLike = { type: QuestionType; correct: number; total: number };

export function TrainResultsBreakdown({ lang, breakdown }: { lang: UiLang; breakdown: TypeBreakdownEntryLike[] }) {
  if (breakdown.length === 0) return null;
  // --wide (globals.css) — ТІЛЬКИ коли більше 4 пілюль (train5, 5 типів
  // можливих): word-training (завжди ≤4) ніколи не отримує цей клас,
  // лишається на тому самому 520px-порозі компактного режиму без змін.
  const className = `train-results-breakdown${breakdown.length > 4 ? " train-results-breakdown--wide" : ""}`;
  return (
    <ul className={className}>
      {breakdown.map((entry) => {
        const Icon = TYPE_ICON[entry.type];
        const ariaLabel = t(lang, "cabinet.dictionary.train.results.breakdownAria", {
          type: t(lang, TRAIN_TYPE_CHIP_KEY[entry.type]),
          correct: entry.correct,
          total: entry.total,
        });
        return (
          <li key={entry.type} className="train-results-breakdown-item" aria-label={ariaLabel}>
            <Icon size={15} aria-hidden="true" className="train-results-breakdown-icon" />
            <span className="train-results-breakdown-name">{t(lang, SHORT_TYPE_KEY[entry.type])}</span>
            <span>
              {entry.correct}/{entry.total}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export type ReviewWordLike = { id: string; word: string; translation: string | null; type: QuestionType };

export function TrainResultsReviewSection({
  lang,
  wrongWords,
  className,
}: {
  lang: UiLang;
  wrongWords: ReviewWordLike[];
  // Модифікатор-гак на кореневий <div> (напр. "train5-review-words",
  // globals.css) — лише train5-finished-panel.tsx передає його
  // (центрована 28rem-колонка, та сама, що .train5-add-words нижче на
  // тому ж екрані); train-play-view.tsx (word-training) НЕ передає
  // нічого — поведінка/розмітка там лишається байтово тою самою.
  className?: string;
}) {
  if (wrongWords.length === 0) {
    return <p className="train-results-congrats">{t(lang, "cabinet.dictionary.train.results.allCorrect")}</p>;
  }
  return (
    <div className={`train-results-review${className ? ` ${className}` : ""}`}>
      <h3 className="train-results-review-title">{t(lang, "cabinet.dictionary.train.results.reviewListTitle")}</h3>
      <ul className="train-results-review-list">
        {wrongWords.map((w) => {
          const Icon = TYPE_ICON[w.type];
          const fullText = w.translation ? `${w.word} — ${w.translation}` : w.word;
          return (
            <li key={w.id} className="train-results-review-item" title={fullText}>
              <Icon size={16} aria-hidden="true" className="train-results-review-icon" />
              <span className="train-results-review-text">
                <span className="train-results-review-word">{w.word}</span>
                {w.translation && <span className="train-results-review-translation"> · {w.translation}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
