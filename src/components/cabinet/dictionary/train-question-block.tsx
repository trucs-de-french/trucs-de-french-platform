"use client";

// Спільний блок одного питання "Тренувати мої слова" (cards/choice/
// unscramble/gap) — винесено з train-play-view.tsx (задача "Тренування
// 5 хв", крок 3): train5-play-view.tsx монтує ТОЙ САМИЙ компонент для
// kind:"word"-питань своєї змішаної сесії, замість копії розмітки/
// поведінки. Увесь робочий стан (selected/tiles/flipped/cardKnown/
// ukExpanded) і коллбеки (onCheck/onNext/onCardAnswer) лишаються в
// батьківському компоненті (той самий підхід, що й раніше в
// train-play-view.tsx) — цей файл НЕ містить жодного useState/useEffect,
// лише рендер і дрібна чиста клавіатурна навігація (handleOptionsKeyDown),
// тож поведінка train-play-view.tsx лишається байтово тою самою (просто
// викликає цей компонент замість inline JSX, що раніше було тут).
import { X, Check, ChevronDown, ChevronRight } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { MessageKey } from "@/lib/i18n/messages/uk";
import type { UiLang } from "@/lib/ui/product-lang";
import type { Question } from "@/lib/cabinet/word-training-session";
import { SortableTileRow } from "@/components/exercises/sortable-tile-row";

export const TRAIN_TYPE_CHIP_KEY: Record<Question["type"], MessageKey> = {
  cards: "cabinet.dictionary.train.setup.exercise.flipCards.name",
  choice: "cabinet.dictionary.train.setup.exercise.translationChoice.name",
  unscramble: "cabinet.dictionary.train.setup.exercise.unscramble.name",
  gap: "cabinet.dictionary.train.setup.exercise.sentenceGap.name",
  lettersMissing: "cabinet.dictionary.train.setup.exercise.lettersMissing.name",
  reverseChoice: "cabinet.dictionary.train.setup.exercise.reverseChoice.name",
};

export type TrainQuestionPhase = "answering" | "checked";

// Та сама 2x2-сітка-навігація, що раніше жила лише в train-play-view.tsx
// (handleOptionsKeyDown) — чиста функція без власного стану, тож безпечно
// спільна для обох викликачів (train-play-view.tsx/train5-play-view.tsx).
const GRID_COLUMNS = 2;
export function handleTrainOptionsKeyDown(
  e: React.KeyboardEvent,
  options: string[],
  params: {
    phase: TrainQuestionPhase;
    selected: string | null;
    setSelected: (value: string) => void;
    optionRefs: React.RefObject<HTMLButtonElement[]>;
    onCheck: () => void;
  }
) {
  if (params.phase !== "answering") return;
  const currentIdx = params.selected ? options.indexOf(params.selected) : -1;
  let next: number | null = null;
  if (e.key === "ArrowRight") next = (currentIdx + 1 + options.length) % options.length;
  else if (e.key === "ArrowLeft") next = (currentIdx - 1 + options.length) % options.length;
  else if (e.key === "ArrowDown") next = (currentIdx + GRID_COLUMNS + options.length) % options.length;
  else if (e.key === "ArrowUp") next = (currentIdx - GRID_COLUMNS + options.length) % options.length;
  else if (e.key === "Enter") {
    e.preventDefault();
    params.onCheck();
    return;
  }
  if (next !== null) {
    e.preventDefault();
    params.setSelected(options[next]);
    params.optionRefs.current[next]?.focus();
  }
}

function optionClass(option: string, selected: string | null, phase: TrainQuestionPhase, correctAnswer: string): string {
  const isSelected = selected === option;
  if (phase === "checked") {
    if (option === correctAnswer) return "train-option train-option--correct";
    if (isSelected) return "train-option train-option--wrong";
    return "train-option train-option--disabled";
  }
  return `train-option ${isSelected ? "train-option--selected" : ""}`;
}

export function TrainWordQuestionCard({
  lang,
  question,
  phase,
  selected,
  setSelected,
  tiles,
  setTiles,
  flipped,
  setFlipped,
  cardKnown,
  onCardAnswer,
  ukExpanded,
  setUkExpanded,
  optionRefs,
  onCheck,
  onNext,
  lastCorrect,
  letterAnswers,
  setLetterAnswers,
  fallbackContextHint,
}: {
  lang: UiLang;
  question: Question;
  phase: TrainQuestionPhase;
  selected: string | null;
  setSelected: (value: string | null) => void;
  tiles: string[];
  setTiles: (value: string[]) => void;
  flipped: boolean;
  setFlipped: (value: boolean) => void;
  cardKnown: boolean | null;
  onCardAnswer: (known: boolean) => void;
  ukExpanded: boolean;
  setUkExpanded: (value: boolean | ((prev: boolean) => boolean)) => void;
  optionRefs: React.RefObject<HTMLButtonElement[]>;
  onCheck: () => void;
  onNext: () => void;
  // results[results.length-1]?.correct — для рядка фідбеку нижче, той
  // самий принцип, що раніше в train-play-view.tsx.
  lastCorrect: boolean | undefined;
  // lettersMissing — по одному символу на hiddenIndex (той самий порядок,
  // що question.hiddenIndices), не задіяні іншими типами.
  letterAnswers: string[];
  setLetterAnswers: (value: string[]) => void;
  // Задача "train5: missing translation hint fallback" — французьке
  // речення з цільовим словом, замасковане на "…" (train5-session.ts,
  // maskWordInSentence), показується ЛИШЕ коли question.translation
  // порожній (unscramble/lettersMissing нижче) — опційний проп, не
  // передається "Тренувати мої слова" (train-play-view.tsx), тож той
  // шлях лишається байтово тим самим без жодної зміни тут.
  fallbackContextHint?: string | null;
}) {
  return (
    <>
      <span className="train-type-chip">{t(lang, TRAIN_TYPE_CHIP_KEY[question.type])}</span>

      <div
        className="train-card train-play-card"
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          if (phase === "checked") {
            onNext();
          } else if (question.type === "unscramble" || question.type === "lettersMissing") {
            // choice/gap уже самі обробляють Enter у своєму radiogroup
            // (handleTrainOptionsKeyDown) і зупиняють сплив раніше, ніж
            // стан фази в ЦЬОМУ замиканні встигає побачити зміну — тож
            // ця гілка безпечно спрацьовує лише для unscramble (плитки не
            // мають власного Enter-обробника для "Перевірити", на
            // відміну від radiogroup-варіантів).
            onCheck();
          }
        }}
      >
        {question.type === "cards" && (
          <div className="train-cards-face">
            <div
              role="button"
              tabIndex={0}
              onClick={() => !flipped && setFlipped(true)}
              onKeyDown={(e) => {
                if (!flipped && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  setFlipped(true);
                }
              }}
              className="train-cards-tap-area"
              aria-label={!flipped ? t(lang, "cabinet.dictionary.train.play.flipAria") : undefined}
            >
              <p className="train-cards-word">{question.word}</p>
              {flipped && (
                <>
                  <p className="train-cards-translation">{question.translation}</p>
                  {question.contextFr && <p className="dictionary-context">{question.contextFr}</p>}
                </>
              )}
              {!flipped && <p className="train-cards-hint">{t(lang, "cabinet.dictionary.train.play.flipHint")}</p>}
            </div>
            {flipped && (
              <div className="train-cards-actions">
                <button
                  type="button"
                  disabled={phase === "checked"}
                  aria-pressed={cardKnown === false}
                  onClick={() => onCardAnswer(false)}
                  className={`train-know-btn train-know-btn--no ${cardKnown === false ? "train-know-btn--chosen" : ""} ${
                    phase === "checked" && cardKnown !== false ? "train-know-btn--unchosen" : ""
                  }`}
                >
                  <X size={18} aria-hidden="true" className="train-know-btn-icon train-know-btn-icon--no" />
                  {t(lang, "cabinet.dictionary.train.play.stillLearning")}
                </button>
                <button
                  type="button"
                  disabled={phase === "checked"}
                  aria-pressed={cardKnown === true}
                  onClick={() => onCardAnswer(true)}
                  className={`train-know-btn train-know-btn--yes ${cardKnown === true ? "train-know-btn--chosen" : ""} ${
                    phase === "checked" && cardKnown !== true ? "train-know-btn--unchosen" : ""
                  }`}
                >
                  <Check size={18} aria-hidden="true" className="train-know-btn-icon train-know-btn-icon--yes" />
                  {t(lang, "cabinet.dictionary.train.play.know")}
                </button>
              </div>
            )}
          </div>
        )}

        {question.type === "choice" && (
          <div className="train-choice">
            <p className="train-choice-word">{question.word}</p>
            <div
              role="radiogroup"
              aria-label={t(lang, "cabinet.dictionary.train.setup.exercise.translationChoice.name")}
              className="train-options"
              onKeyDown={(e) =>
                handleTrainOptionsKeyDown(e, question.options, { phase, selected, setSelected, optionRefs, onCheck })
              }
            >
              {question.options.map((opt, i) => (
                <button
                  key={opt}
                  ref={(el) => {
                    if (el) optionRefs.current[i] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected === opt}
                  disabled={phase === "checked"}
                  onClick={() => phase === "answering" && setSelected(opt)}
                  className={optionClass(opt, selected, phase, question.correctAnswer)}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {question.type === "lettersMissing" && (
          <div className="train-unscramble">
            {question.translation ? (
              <p className="train-unscramble-hint">{question.translation}</p>
            ) : (
              fallbackContextHint && <p className="train-unscramble-hint train-unscramble-hint--context">{fallbackContextHint}</p>
            )}
            <div className="flex flex-wrap items-center justify-center letter-tile-row-gap">
              {question.prefix && (
                <span className="letter-tile-font letter-group-item whitespace-nowrap">
                  {question.prefix.toLowerCase()}
                </span>
              )}
              {Array.from(question.core).map((ch, i) => {
                const hiddenAt = question.hiddenIndices.indexOf(i);
                if (hiddenAt === -1) {
                  return (
                    <span key={i} className="letter-tile-font letter-group-item whitespace-nowrap">
                      {ch.toLowerCase()}
                    </span>
                  );
                }
                const isCorrect =
                  phase === "checked" &&
                  (letterAnswers[hiddenAt] ?? "").trim().toLowerCase() === ch.toLowerCase();
                const isLastCell = hiddenAt === question.hiddenIndices.length - 1;
                return (
                  <input
                    key={i}
                    maxLength={1}
                    value={(letterAnswers[hiddenAt] ?? "").toLowerCase()}
                    onChange={(e) => {
                      const next = [...letterAnswers];
                      next[hiddenAt] = e.target.value;
                      setLetterAnswers(next);
                    }}
                    disabled={phase === "checked"}
                    autoCapitalize="none"
                    autoCorrect="off"
                    autoComplete="off"
                    spellCheck={false}
                    inputMode="text"
                    enterKeyHint={isLastCell ? "done" : "next"}
                    className={`letter-tile-cell letter-tile-font letter-group-item border text-center shadow-[0_2px_8px_rgba(184,144,47,0.15)] dark:shadow-sm transition-colors ${
                      phase === "checked"
                        ? isCorrect
                          ? "border-green-500 bg-green-50 dark:border-[var(--field-correct-border)] dark:bg-[var(--field-correct-bg)] dark:text-[var(--field-correct-ink)]"
                          : "border-red-500 bg-red-50 dark:border-[var(--field-wrong-border)] dark:bg-[var(--field-wrong-bg)] dark:text-[var(--field-wrong-ink)]"
                        : "exercise-field glass-gap-shadow border-[rgba(217,183,101,0.55)] bg-white hover:bg-neutral-50"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {question.type === "reverseChoice" && (
          <div className="train-choice">
            <p className="train-choice-word">{question.translation}</p>
            <div
              role="radiogroup"
              aria-label={t(lang, "cabinet.dictionary.train.setup.exercise.reverseChoice.name")}
              className="train-options"
              onKeyDown={(e) =>
                handleTrainOptionsKeyDown(e, question.options, { phase, selected, setSelected, optionRefs, onCheck })
              }
            >
              {question.options.map((opt, i) => (
                <button
                  key={opt}
                  ref={(el) => {
                    if (el) optionRefs.current[i] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected === opt}
                  disabled={phase === "checked"}
                  onClick={() => phase === "answering" && setSelected(opt)}
                  className={optionClass(opt, selected, phase, question.correctAnswer)}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {question.type === "unscramble" && (
          <div className="train-unscramble">
            {question.translation ? (
              <p className="train-unscramble-hint">{question.translation}</p>
            ) : (
              fallbackContextHint && <p className="train-unscramble-hint train-unscramble-hint--context">{fallbackContextHint}</p>
            )}
            <div style={{ display: "flex", justifyContent: "center" }}>
              <SortableTileRow
                items={tiles}
                onChange={setTiles}
                locked={phase === "checked"}
                letterTile
                touchDrag
                gapClassName="letter-tile-row-gap"
                tileState={(i) => {
                  if (phase !== "checked") return undefined;
                  return tiles[i] === question.answer[i] ? "correct" : "incorrect";
                }}
              />
            </div>
          </div>
        )}

        {question.type === "gap" && (
          <div className="train-gap">
            <p className="train-gap-sentence">
              {question.sentenceBefore}
              <span className="train-gap-blank">{phase === "checked" ? (selected ?? "…") : "____"}</span>
              {question.sentenceAfter}
            </p>
            {question.contextUk && (
              <div className="dictionary-context-uk-wrap train-gap-toggle-wrap">
                <button
                  type="button"
                  aria-expanded={ukExpanded}
                  aria-controls="train-gap-context-uk"
                  onClick={() => setUkExpanded((v) => !v)}
                  className="dictionary-context-toggle"
                >
                  {ukExpanded ? (
                    <ChevronDown size={12} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={12} aria-hidden="true" />
                  )}
                  {t(lang, ukExpanded ? "cabinet.dictionary.context.hide" : "cabinet.dictionary.context.show")}
                </button>
                {ukExpanded && (
                  <p id="train-gap-context-uk" className="dictionary-context-uk train-gap-uk-text">
                    {question.contextUk}
                  </p>
                )}
              </div>
            )}
            <div
              role="radiogroup"
              aria-label={t(lang, "cabinet.dictionary.train.setup.exercise.sentenceGap.name")}
              className="train-options"
              onKeyDown={(e) =>
                handleTrainOptionsKeyDown(e, question.options, { phase, selected, setSelected, optionRefs, onCheck })
              }
            >
              {question.options.map((opt, i) => (
                <button
                  key={opt}
                  ref={(el) => {
                    if (el) optionRefs.current[i] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected === opt}
                  disabled={phase === "checked"}
                  onClick={() => phase === "answering" && setSelected(opt)}
                  className={optionClass(opt, selected, phase, question.correctAnswer)}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "checked" && question.type !== "cards" && (
          <p role="status" className={`train-feedback ${lastCorrect ? "train-feedback--correct" : "train-feedback--wrong"}`}>
            {lastCorrect
              ? t(lang, "cabinet.dictionary.train.play.correct")
              : t(lang, "cabinet.dictionary.train.play.correctAnswerWas", {
                  answer:
                    question.type === "unscramble"
                      ? question.answer
                      : question.type === "lettersMissing"
                        ? question.prefix + question.core
                        : question.correctAnswer,
                })}
          </p>
        )}
      </div>
    </>
  );
}
