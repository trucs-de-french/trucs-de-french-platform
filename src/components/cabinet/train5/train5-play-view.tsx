"use client";

// Клієнтський плеєр "Тренування 5 хв" (крок 3) — той самий хром, що
// train-play-view.tsx (заголовок назад/закрити, прогрес-бар, cta-bar),
// але кожне питання змішаної сесії (train5-session.ts, kind:"word"|
// "mistake") рендериться СВОЇМ способом: kind:"word" — спільний
// TrainWordQuestionCard (той самий компонент, що тепер і train-play-
// view.tsx, train-question-block.tsx), kind:"mistake" — та сама flat-
// практика "Робота над помилками" (MultipleChoice/FillBlank/TrueFalse/
// WordChoice, error-review-block.tsx: ErrorReviewPractice), звужена на
// РІВНО один itemId. Сесія будується ОДИН раз на клієнті (useEffect+
// builtRef, той самий принцип, що train-play-view.tsx) — жодного
// Math.random/Date.now під час серверного рендеру цього компонента.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X, ArrowLeft } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import {
  buildTrain5Session,
  summarizeTrain5Outcomes,
  type BuildTrain5SessionResult,
  type Train5MistakeCandidate,
  type Train5Outcome,
  type Train5Question,
} from "@/lib/cabinet/train5-session";
import type { SessionWord } from "@/lib/cabinet/word-training-session";
import { recordTrainingResults } from "@/app/cabinet/dictionary/train/actions";
import { TrainWordQuestionCard } from "@/components/cabinet/dictionary/train-question-block";
import { Train5FinishedPanel } from "./train5-finished-panel";
import { Train5MistakeQuestion } from "./train5-mistake-question";

type SaveState = "idle" | "saving" | "error" | "saved";

export function Train5PlayView({
  lang,
  weakWords,
  mistakeItems,
  taskConfigs,
}: {
  lang: UiLang;
  weakWords: SessionWord[];
  mistakeItems: Train5MistakeCandidate[];
  taskConfigs: Record<string, Record<string, unknown>>;
}) {
  const router = useRouter();

  const [session, setSession] = useState<BuildTrain5SessionResult | null>(null);
  const builtRef = useRef(false);

  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<Train5Outcome[]>([]);

  // Робочий стан kind:"word" — той самий набір, що train-play-view.tsx.
  const [phase, setPhase] = useState<"answering" | "checked">("answering");
  const [selected, setSelected] = useState<string | null>(null);
  const [tiles, setTiles] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [cardKnown, setCardKnown] = useState<boolean | null>(null);
  const [ukExpanded, setUkExpanded] = useState(false);
  const optionRefs = useRef<HTMLButtonElement[]>([]);

  // Робочий стан kind:"mistake" — mistakeAnyChecked перемикає футер
  // "Далі" secondary→primary (задача, п.3); mistakeFirstTry фіксує ЛИШЕ
  // ПЕРШИЙ practice/check для correctFirstTry (повторні спроби того
  // самого елемента змінюють лише mistakeAnyChecked, не correctFirstTry
  // — той самий принцип, що назва поля в Train5MistakeOutcome).
  // "Перший" визначається ЧЕРЕЗ functional-updater setMistakeAnyChecked
  // нижче (handleMistakeItemChecked), не через ref — react-hooks/refs тут
  // забороняє читати/писати ref.current під час рендеру, а лишити це
  // ЛИШЕ в handleMistakeItemChecked (поза рендером) не підходить: той
  // самий render-time блок вище скидає mistakeAnyChecked на нове
  // питання, і функціональний updater гарантовано бачить АКТУАЛЬНЕ
  // React-значення "already", а не застале замикання.
  const [mistakeAnyChecked, setMistakeAnyChecked] = useState(false);
  const [mistakeFirstTry, setMistakeFirstTry] = useState<boolean | null>(null);

  const [saveState, setSaveState] = useState<SaveState>("idle");
  const savedRef = useRef(false);

  useEffect(() => {
    if (builtRef.current) return;
    builtRef.current = true;
    setSession(buildTrain5Session(weakWords, mistakeItems));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- лише початкова збірка (builtRef), той самий принцип, що train-play-view.tsx
  }, []);

  const questions = session?.questions ?? [];
  const total = questions.length;
  const question = questions[index];
  const isLast = index === total - 1;

  // "Запам'ятати попередній рендер" — той самий паттерн (useState, не
  // useRef), що train-play-view.tsx: щойно question (за REFERENCE)
  // відрізняється від lastQuestion, одноразово скидаємо робочий стан під
  // НЬОГО, не в ефекті.
  const [lastQuestion, setLastQuestion] = useState<Train5Question | undefined>(undefined);
  if (question && lastQuestion !== question) {
    setLastQuestion(question);
    if (question.kind === "word") {
      setSelected(null);
      setTiles(question.question.type === "unscramble" ? question.question.tiles : []);
      setFlipped(false);
      setCardKnown(null);
      setUkExpanded(false);
      setPhase("answering");
    }
    setMistakeAnyChecked(false);
    setMistakeFirstTry(null);
  }

  function recordWordOutcome(correct: boolean) {
    if (!question || question.kind !== "word") return;
    setOutcomes((prev) => [...prev, { kind: "word", wordId: question.question.savedWordId, correct }]);
  }

  function handleCheck() {
    if (!question || question.kind !== "word" || phase !== "answering") return;
    const q = question.question;
    let correct = false;
    if (q.type === "choice" || q.type === "gap") {
      if (selected === null) return;
      correct = selected === q.correctAnswer;
    } else if (q.type === "unscramble") {
      correct = tiles.join("") === q.answer;
    }
    recordWordOutcome(correct);
    setPhase("checked");
  }

  function handleCardAnswer(known: boolean) {
    if (!question || question.kind !== "word" || phase !== "answering" || !flipped) return;
    setCardKnown(known);
    recordWordOutcome(known);
    setPhase("checked");
  }

  function handleMistakeItemChecked(_itemId: string, correct: boolean) {
    setMistakeAnyChecked((already) => {
      if (!already) setMistakeFirstTry(correct);
      return true;
    });
  }

  async function saveWordOutcomes() {
    if (savedRef.current) return;
    savedRef.current = true;
    const wordResults = outcomes
      .filter((o): o is Train5Outcome & { kind: "word" } => o.kind === "word")
      .map((o) => ({ savedWordId: o.wordId, correct: o.correct }));
    if (wordResults.length === 0) {
      setSaveState("saved");
      return;
    }
    setSaveState("saving");
    const res = await recordTrainingResults(wordResults);
    if (!res.ok) {
      savedRef.current = false;
      setSaveState("error");
      return;
    }
    setSaveState("saved");
  }

  // Спільний advance — kind:"word" уже поклав свій outcome у handleCheck/
  // handleCardAnswer (ДО того, як "Далі" стало клікабельним); kind:
  // "mistake" кладе свій ТУТ, рівно один раз на питання, незалежно від
  // того, скільки practice/check-спроб було (чи жодної — пропуск,
  // correctFirstTry лишається null).
  function handleNext() {
    if (!question) return;
    if (question.kind === "mistake") {
      setOutcomes((prev) => [
        ...prev,
        { kind: "mistake", taskId: question.taskId, itemId: question.itemId, correctFirstTry: mistakeFirstTry },
      ]);
    }
    if (isLast) saveWordOutcomes();
    setIndex((i) => i + 1);
  }

  function handleAgain() {
    setSession(buildTrain5Session(weakWords, mistakeItems));
    setIndex(0);
    setOutcomes([]);
    savedRef.current = false;
    setSaveState("idle");
  }

  // Назад/закрити — нічого не збережено (mistake-відповіді вже збережені
  // сервером через practice/check незалежно від цього вікна, задача п.5;
  // слова — лише в кінці сесії, saveWordOutcomes вище), тож обидва ведуть
  // у кабінет: "закрити" завжди підтверджує (той самий принцип, що
  // train-play-view.tsx handleClose), "назад" — лише якщо є бодай один
  // outcome (той самий принцип, що handleBack там, без specific тексту
  // "до налаштувань" — у train5 немає setup-екрана).
  function handleClose() {
    if (window.confirm(t(lang, "cabinet.dictionary.train.play.exitConfirm"))) {
      router.push("/cabinet");
    }
  }

  function handleBack() {
    if (outcomes.length > 0 && !window.confirm(t(lang, "cabinet.dictionary.train.play.exitConfirm"))) return;
    router.push("/cabinet");
  }

  if (!session) {
    return (
      <div className="train-card train-play-summary">
        <p className="train-status-text">{t(lang, "cabinet.dictionary.train.setup.loading")}</p>
      </div>
    );
  }

  if (!question) {
    return (
      <Train5FinishedPanel
        lang={lang}
        summary={summarizeTrain5Outcomes(outcomes)}
        saveState={saveState}
        onRetrySave={saveWordOutcomes}
        onAgain={handleAgain}
      />
    );
  }

  const lastOutcome = outcomes[outcomes.length - 1];
  const lastWordCorrect = lastOutcome && lastOutcome.kind === "word" ? lastOutcome.correct : undefined;
  const progressPct = Math.round((index / total) * 100);

  return (
    <div className="train-play">
      <div className="train-play-header">
        <div className="train-play-header-row">
          <button type="button" onClick={handleBack} className="train-play-back">
            <ArrowLeft size={18} aria-hidden="true" />
            {t(lang, "cabinet.dictionary.train.play.back")}
          </button>
          <button
            type="button"
            aria-label={t(lang, "cabinet.dictionary.train.play.exitAria")}
            onClick={handleClose}
            className="train-play-close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="train-play-progress-wrap">
          <div className="train-play-progress-track">
            <div className="train-play-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <span className="train-play-progress-count">
            {index + 1} / {total}
          </span>
        </div>
      </div>

      {question.kind === "word" ? (
        <TrainWordQuestionCard
          lang={lang}
          question={question.question}
          phase={phase}
          selected={selected}
          setSelected={setSelected}
          tiles={tiles}
          setTiles={setTiles}
          flipped={flipped}
          setFlipped={setFlipped}
          cardKnown={cardKnown}
          onCardAnswer={handleCardAnswer}
          ukExpanded={ukExpanded}
          setUkExpanded={setUkExpanded}
          optionRefs={optionRefs}
          onCheck={handleCheck}
          onNext={handleNext}
          lastCorrect={lastWordCorrect}
        />
      ) : (
        <Train5MistakeQuestion
          lang={lang}
          candidate={question}
          config={taskConfigs[question.taskId]}
          onItemChecked={handleMistakeItemChecked}
        />
      )}

      <div className="train-cta-bar">
        {question.kind === "word" && question.question.type !== "cards" && phase === "answering" && (
          <button
            type="button"
            className="cabinet-btn-primary train-cta-button"
            disabled={question.question.type === "unscramble" ? tiles.length === 0 : selected === null}
            onClick={handleCheck}
          >
            {t(lang, "cabinet.dictionary.train.play.check")}
          </button>
        )}
        {question.kind === "word" && phase === "checked" && (
          <button type="button" className="cabinet-btn-primary train-cta-button" onClick={handleNext}>
            {t(lang, isLast ? "cabinet.dictionary.train.play.finish" : "cabinet.dictionary.train.play.next")}
          </button>
        )}
        {question.kind === "mistake" && (
          <button
            type="button"
            className={mistakeAnyChecked ? "cabinet-btn-primary train-cta-button" : "train-cta-secondary train-cta-button"}
            onClick={handleNext}
          >
            {t(lang, "button.next")}
          </button>
        )}
      </div>
    </div>
  );
}
