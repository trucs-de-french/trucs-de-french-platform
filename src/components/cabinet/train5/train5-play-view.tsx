"use client";

// Клієнтський плеєр "Тренування 5 хв" (задача-редизайн "10 words, each
// word gets ONE small question" — заміняє попередні kind:"word"|
// "mistake"-версії, 44a763e/3a99335/попередній train5-play-view.tsx):
// ОБИДВА джерела тепер дають однорідні Train5Word (train5-session.ts),
// і КОЖНЕ питання рендериться ТІЄЮ САМОЮ TrainWordQuestionCard, що
// train-play-view.tsx — жодного окремого "mistake"-шляху/task-компонента
// більше немає. Хром (заголовок назад/закрити, прогрес-бар, cta-bar) —
// той самий, що train-play-view.tsx. Сесія будується ОДИН раз на клієнті
// (useEffect+builtRef, той самий принцип) — жодного Math.random/Date.now
// під час серверного рендеру.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X, ArrowLeft } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import {
  buildTrain5SaveResults,
  buildTrain5Session,
  maskWordInSentence,
  type BuildTrain5SessionResult,
  type Train5MistakeWordCandidate,
  type Train5Question,
  type Train5Word,
} from "@/lib/cabinet/train5-session";
import type { QuestionType } from "@/lib/cabinet/word-training-session";
import { recordTrainingResults } from "@/app/cabinet/dictionary/train/actions";
import { TrainWordQuestionCard } from "@/components/cabinet/dictionary/train-question-block";
import { TrainExitDialog } from "@/components/cabinet/train-exit-dialog";
import { Train5ResultsPanel } from "./train5-finished-panel";

type SaveState = "idle" | "saving" | "error" | "saved";
type WordResult = { word: Train5Word; type: QuestionType; correct: boolean };

export function Train5PlayView({
  lang,
  savedCandidates,
  mistakeCandidates,
}: {
  lang: UiLang;
  savedCandidates: Train5Word[];
  mistakeCandidates: Train5MistakeWordCandidate[];
}) {
  const router = useRouter();

  const [session, setSession] = useState<BuildTrain5SessionResult | null>(null);
  const builtRef = useRef(false);

  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<WordResult[]>([]);

  // Робочий стан питання — той самий набір, що train-play-view.tsx,
  // плюс letterAnswers (lettersMissing, train-question-block.tsx):
  // "cards" у train5 ніколи не трапляється (TRAIN5_QUESTION_TYPES без
  // нього, train5-session.ts), cardKnown/onCardAnswer тут лишаються
  // лише тому, що TrainWordQuestionCard — СПІЛЬНИЙ компонент і вимагає
  // ці пропси структурно; на практиці та гілка в train5 ніколи не
  // рендериться.
  const [phase, setPhase] = useState<"answering" | "checked">("answering");
  const [selected, setSelected] = useState<string | null>(null);
  const [tiles, setTiles] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [cardKnown, setCardKnown] = useState<boolean | null>(null);
  const [ukExpanded, setUkExpanded] = useState(false);
  const [letterAnswers, setLetterAnswers] = useState<string[]>([]);
  const optionRefs = useRef<HTMLButtonElement[]>([]);

  const [saveState, setSaveState] = useState<SaveState>("idle");
  const savedRef = useRef(false);

  useEffect(() => {
    if (builtRef.current) return;
    builtRef.current = true;
    setSession(buildTrain5Session(savedCandidates, mistakeCandidates));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- лише початкова збірка (builtRef), той самий принцип, що train-play-view.tsx
  }, []);

  const questions = session?.questions ?? [];
  const total = questions.length;
  const question = questions[index];
  const isLast = index === total - 1;

  const [lastQuestion, setLastQuestion] = useState<Train5Question | undefined>(undefined);
  if (question && lastQuestion !== question) {
    setLastQuestion(question);
    setSelected(null);
    setTiles(question.question.type === "unscramble" ? question.question.tiles : []);
    setFlipped(false);
    setCardKnown(null);
    setUkExpanded(false);
    setLetterAnswers(
      question.question.type === "lettersMissing" ? new Array(question.question.hiddenIndices.length).fill("") : []
    );
    setPhase("answering");
  }

  function recordResult(correct: boolean) {
    if (!question) return;
    setResults((prev) => [...prev, { word: question.word, type: question.question.type, correct }]);
  }

  function handleCheck() {
    if (!question || phase !== "answering") return;
    const q = question.question;
    let correct = false;
    if (q.type === "choice" || q.type === "gap" || q.type === "reverseChoice") {
      if (selected === null) return;
      correct = selected === q.correctAnswer;
    } else if (q.type === "unscramble") {
      correct = tiles.join("") === q.answer;
    } else if (q.type === "lettersMissing") {
      correct = q.hiddenIndices.every(
        (hi, idx) => (letterAnswers[idx] ?? "").trim().toLowerCase() === q.core[hi].toLowerCase()
      );
    }
    recordResult(correct);
    setPhase("checked");
  }

  function handleCardAnswer(known: boolean) {
    if (!question || phase !== "answering" || !flipped) return;
    setCardKnown(known);
    recordResult(known);
    setPhase("checked");
  }

  async function saveWordOutcomes() {
    if (savedRef.current) return;
    savedRef.current = true;
    // buildTrain5SaveResults (train5-session.ts, задача-фікс "SAVE
    // FAILS") — лише слова з реальним savedWordId І без дублів за ним
    // (mistake-слова без збігу в словнику не мають, куди писати
    // статистику; дедуп — захист від того, що один і той самий
    // saved_word_id зіпсує весь upsert-батч на сервері).
    const wordResults = buildTrain5SaveResults(results);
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

  function handleNext() {
    if (isLast) saveWordOutcomes();
    setIndex((i) => i + 1);
  }

  // "Ще раз" (задача, п.6) — нова сесія з ТИХ САМИХ пропсів (без
  // серверного рефетчу — крок 4 може замінити на справжній перезапит),
  // але mistake-слова, що студент ЩОЙНО відповів правильно цього раунду,
  // виключаються з кандидатів нового раунду (не "щойно виправлений
  // mistake знову"). buildTrain5Session сам (Math.random) дає й інше
  // призначення типів питань.
  function handleAgain() {
    const justCorrectedMistakeKeys = new Set(
      results.filter((r) => r.correct && r.word.source === "mistake").map((r) => r.word.key)
    );
    const freshMistakes = mistakeCandidates.filter((c) => !justCorrectedMistakeKeys.has(c.key));
    setSession(buildTrain5Session(savedCandidates, freshMistakes));
    setIndex(0);
    setResults([]);
    savedRef.current = false;
    setSaveState("idle");
  }

  // TrainExitDialog (задача-фікс "Android, OK does nothing") — замінює
  // window.confirm: той самий React-стан, що й решта екрана, не
  // блокуюча нативна модалка. "Назад" у train5 веде ТУДИ Ж, що й X
  // (/cabinet) — той самий запит, що й раніше (window.confirm з ТИМ
  // САМИМ exitConfirm-текстом для обох кнопок), лише тепер єдиний
  // стан-прапор (не два окремі window.confirm-викличи) — повторний тап
  // по X/Назад, поки діалог уже відкритий, НЕ відкриває другий діалог
  // (setShowExitDialog(true) на вже true — без ефекту), а не "знову
  // запитує" чи "нічого не робить", як було з нативним confirm().
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [exiting, setExiting] = useState(false);

  function handleClose() {
    setShowExitDialog(true);
  }

  function handleBack() {
    if (results.length === 0) {
      router.push("/cabinet");
      return;
    }
    setShowExitDialog(true);
  }

  function cancelExit() {
    setShowExitDialog(false);
  }

  function confirmExit() {
    // exiting — блокує обидві кнопки діалогу відразу (задача-фікс, п.2):
    // router.push лишається ЄДИНИМ способом покинути сесію (ніколи
    // router.back() — немає гарантії, що історія має запис ДО цієї
    // сторінки, якщо студент відкрив /cabinet/train5 прямим посиланням).
    setExiting(true);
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
      <Train5ResultsPanel
        lang={lang}
        results={results}
        saveState={saveState}
        onRetrySave={saveWordOutcomes}
        onAgain={handleAgain}
      />
    );
  }

  const lastCorrect = results[results.length - 1]?.correct;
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
        lastCorrect={lastCorrect}
        letterAnswers={letterAnswers}
        setLetterAnswers={setLetterAnswers}
        fallbackContextHint={
          // Задача "train5: missing translation hint fallback" —
          // замасковане французьке речення ЛИШЕ коли сам переклад
          // порожній (TrainWordQuestionCard сам вирішує, яку з двох
          // підказок показати, і лише для unscramble/lettersMissing);
          // передавати для choice/reverseChoice/gap безпечно (проп там
          // просто не читається), тож умова тут лише економить непотрібний
          // виклик maskWordInSentence.
          (question.question.type === "unscramble" || question.question.type === "lettersMissing") &&
          !question.question.translation &&
          question.word.contextFr
            ? maskWordInSentence(question.word.contextFr, question.word.fr)
            : null
        }
      />

      <div className="train-cta-bar">
        {question.question.type !== "cards" && phase === "answering" && (
          <button
            type="button"
            className="cabinet-btn-primary train-cta-button"
            disabled={
              question.question.type === "unscramble"
                ? tiles.length === 0
                : question.question.type === "lettersMissing"
                  ? letterAnswers.some((a) => !a)
                  : selected === null
            }
            onClick={handleCheck}
          >
            {t(lang, "cabinet.dictionary.train.play.check")}
          </button>
        )}
        {phase === "checked" && (
          <button type="button" className="cabinet-btn-primary train-cta-button" onClick={handleNext}>
            {t(lang, isLast ? "cabinet.dictionary.train.play.finish" : "cabinet.dictionary.train.play.next")}
          </button>
        )}
      </div>

      {showExitDialog && <TrainExitDialog lang={lang} pending={exiting} onCancel={cancelExit} onConfirm={confirmExit} />}
    </div>
  );
}
