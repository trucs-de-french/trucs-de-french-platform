"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X, ArrowLeft } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { PartOfSpeech } from "@/lib/vocab-categories";
import type { TrainingFilter, TrainingLimit } from "@/lib/cabinet/word-training";
import { TrainWordQuestionCard } from "./train-question-block";
import { TrainExitDialog } from "@/components/cabinet/train-exit-dialog";
import { ENCOURAGEMENT_KEY, TrainResultsBreakdown, TrainResultsReviewSection } from "./train-results-shared";
import {
  accuracyBand,
  buildSession,
  buildTypeBreakdown,
  selectWordsByIds,
  wrongSavedWordIds,
  type BuildSessionResult,
  type Question,
  type QuestionType,
  type SessionWord,
} from "@/lib/cabinet/word-training-session";
import { loadTrainingWords, recordTrainingResults, type TrainingWord } from "@/app/cabinet/dictionary/train/actions";
import type { TrainingPoolWord } from "@/lib/cabinet/word-training";

// Параметри, з якими відкрилась ЦЯ сесія (play/page.tsx) — той самий
// канонічний QuestionType-словник, що enabledTypes/buildSession (раніше
// тут був окремий TrainingExerciseType-словник setup-екрана — звідси й
// баг "перемикачі майже не впливають на сесію", виправлений об'єднанням
// словників в ОДИН): handleStart у train-setup-view.tsx сам кладе ці
// значення в query string, "Назад" нижче просто повертає їх назад.
export type TrainSetupParams = {
  filter: TrainingFilter;
  category: PartOfSpeech | "none" | "all";
  limit: TrainingLimit;
  types: QuestionType[];
  // Задача "train words saved from this scene" — той самий sceneId-
  // фільтр, що відкрив ЦЮ сесію (play/page.tsx), проноситься крізь "Ще
  // раунд"/"Назад"/exit-діалог, щоб жодна з цих дій не "забувала" про
  // сценовий скоуп.
  sourceId?: string;
};

type Phase = "answering" | "checked";
type Result = { savedWordId: string; type: QuestionType; correct: boolean };
type SaveState = "idle" | "saving" | "error" | "saved";
type RoundState = "playing" | "empty";

export function TrainPlayView({
  lang,
  words,
  pool,
  enabledTypes,
  setupParams,
}: {
  lang: UiLang;
  words: TrainingWord[];
  // Окремий (зазвичай більший) пул дистракторів для choice/gap — УСІ
  // слова студента з перекладом, незалежно від filter/category/limit
  // цієї сесії (train/actions.ts, buildDistractorPool). contextFr/
  // contextUk тут не потрібні (пул лише дає переклади/форми слів для
  // варіантів, не контекст) — додаються нижче як null, щоб відповідати
  // SessionWord.
  pool: TrainingPoolWord[];
  enabledTypes: QuestionType[];
  setupParams: TrainSetupParams;
}) {
  const router = useRouter();

  // Сесія будується ЛИШЕ на клієнті, у ефекті після монтування (НЕ в
  // лінивому ініціалізаторі useState, як було раніше) — buildSession
  // усередині кличе Math.random (shuffleWith/scrambleWord) для порядку
  // слів/типів/варіантів/перемішаних літер; useState-ініціалізатор
  // виконується і під час SSR, і ПОВТОРНО під час першого клієнтського
  // рендеру гідрації — два НЕЗАЛЕЖНІ викличи Math.random дають РІЗНИЙ
  // результат, тож сервер і клієнт малювали різні слова/варіанти (саме
  // це й було "Hydration failed: ... потрібно ... каструля"). builtRef
  // — buildSession викликається РІВНО один раз: React Strict Mode в dev
  // монтує/демонтує/монтує ефекти заново, і без ref-застереження другий
  // виклик переписав би сесію ІНШОЮ випадковою, що виглядало б як
  // спалах різних питань одразу після першого рендеру.
  const [session, setSession] = useState<BuildSessionResult | null>(null);
  const builtRef = useRef(false);

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("answering");
  const [selected, setSelected] = useState<string | null>(null);
  const [tiles, setTiles] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [cardKnown, setCardKnown] = useState<boolean | null>(null);
  const [ukExpanded, setUkExpanded] = useState(false);
  // lettersMissing (train-question-block.tsx) — ЦЕЙ екран (enabledTypes
  // завжди ⊆ QUESTION_TYPES, word-training-session.ts) ніколи не
  // отримує питання цього типу, тож стан тут ніколи фактично не
  // використовується — лишається лише для структурної сумісності з
  // TrainWordQuestionCard (спільний компонент, той самий пропс для
  // обох викликачів).
  const [letterAnswers, setLetterAnswers] = useState<string[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const optionRefs = useRef<HTMLButtonElement[]>([]);
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);

  // "Ще раунд"/"Повторити помилки" будують НОВУ сесію з ІНШОГО набору
  // слів (перезавантажених через loadTrainingWords, чи звужених до
  // неправильних) — activeWords/activePool тримають слова/пул ПОТОЧНОГО
  // раунду (спершу — пропси сторінки), на відміну від words/pool пропсів,
  // які лишаються тими самими, з якими сторінка вперше відкрилась.
  const [activeWords, setActiveWords] = useState<TrainingWord[]>(words);
  const [activePool, setActivePool] = useState<TrainingPoolWord[]>(pool);
  const [roundState, setRoundState] = useState<RoundState>("playing");
  const [isRoundLoading, setIsRoundLoading] = useState(false);

  // Статистика (recordTrainingResults) — рівно ОДИН збережений виклик на
  // завершений раунд: savedRef.current=true ставиться синхронно перед
  // await (не лише після відповіді сервера), тож React Strict Mode
  // double-effect чи швидкий повторний рендер того самого "кінець
  // раунду" стану не запускає другий upsert. Помилка знімає флаг назад —
  // кнопка "Спробувати ще раз" викликає saveResults() заново.
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const savedRef = useRef(false);

  function toSessionWords(poolInput: TrainingPoolWord[]): SessionWord[] {
    return poolInput.map((w) => ({ ...w, contextFr: null, contextUk: null }));
  }

  useEffect(() => {
    if (builtRef.current) return;
    builtRef.current = true;
    setSession(buildSession(activeWords, enabledTypes, undefined, toSessionWords(activePool)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- лише початкова збірка (builtRef), activeWords/activePool ще дорівнюють words/pool пропсам тут
  }, [enabledTypes]);

  const questions = session?.questions ?? [];
  const skippedCount = session?.skippedCount ?? 0;
  const question = questions[index];
  const total = questions.length;
  const isLast = index === total - 1;

  async function saveResults() {
    if (savedRef.current) return;
    savedRef.current = true;
    setSaveState("saving");
    const res = await recordTrainingResults(results.map((r) => ({ savedWordId: r.savedWordId, correct: r.correct })));
    if (!res.ok) {
      savedRef.current = false;
      setSaveState("error");
      return;
    }
    setSaveState("saved");
  }

  // Фокус на заголовок екрана результатів щойно він з'являється (і після
  // кожного "Ще раунд"/"Повторити помилки" — новий session-об'єкт теж
  // спричиняє перехід question->undefined->визначено-новий, тож цей
  // ефект спрацьовує знову природно).
  useEffect(() => {
    if (session && !question) {
      resultsHeadingRef.current?.focus();
    }
  }, [session, question]);

  // Загальний рестарт раунду — "Ще раунд"/"Повторити помилки": нова
  // сесія, index/results/фаза збереження скидаються, lastQuestion-блок
  // нижче сам підхопить нове перше питання й скине робочий стан картки
  // (selected/tiles/flipped/...), бо воно відрізняється за REFERENCE від
  // попереднього.
  function startRound(roundWords: TrainingWord[], roundPool: TrainingPoolWord[]) {
    const newSession = buildSession(roundWords, enabledTypes, undefined, toSessionWords(roundPool));
    if (newSession.questions.length === 0) {
      setRoundState("empty");
      return;
    }
    setActiveWords(roundWords);
    setActivePool(roundPool);
    setSession(newSession);
    setIndex(0);
    setResults([]);
    setRoundState("playing");
    savedRef.current = false;
    setSaveState("idle");
  }

  async function handleAnotherRound() {
    if (isRoundLoading) return;
    setIsRoundLoading(true);
    const result = await loadTrainingWords({
      filter: setupParams.filter,
      category: setupParams.category,
      limit: setupParams.limit,
      sourceId: setupParams.sourceId,
    });
    setIsRoundLoading(false);
    if (!result.ok || result.words.length === 0) {
      setRoundState("empty");
      return;
    }
    startRound(result.words, result.pool);
  }

  function handleRetryMistakes() {
    const wrongIds = wrongSavedWordIds(results);
    startRound(selectWordsByIds(activeWords, wrongIds), activePool);
  }

  function handleToSetup() {
    router.push(`/cabinet/dictionary/train?${setupParamsQuery()}`);
  }

  // "Запам'ятати інформацію з попереднього рендеру" — офіційний React-
  // паттерн через useState, НЕ useRef (react-hooks/refs забороняє читати/
  // писати ref.current під час рендеру в цій версії лінтера) — той самий
  // принцип, що lastPage у flip-cards.tsx/lastHintText у task-panel-
  // header.tsx: щойно question (за REFERENCE, не лише index — так само
  // ловить "сесія щойно з'явилась") відрізняється від lastQuestion,
  // одноразово зкидаємо робочий стан картки під НЬОГО, НЕ в ефекті. Під
  // час SSR question завжди undefined (session завжди null — ефект вище
  // на сервері не виконується взагалі), тож ця гілка там ніколи не
  // виконується — спрацьовує лише після монтування на клієнті, коли
  // сесія вже реально готова.
  const [lastQuestion, setLastQuestion] = useState<Question | undefined>(undefined);
  if (question && lastQuestion !== question) {
    setLastQuestion(question);
    setSelected(null);
    setTiles(question.type === "unscramble" ? question.tiles : []);
    setFlipped(false);
    setCardKnown(null);
    setUkExpanded(false);
    setPhase("answering");
  }

  // TrainExitDialog (задача-фікс "Android, OK does nothing") — замінює
  // window.confirm: той самий React-стан, не блокуюча нативна модалка.
  // Призначення лишаються ТИМИ САМИМИ, що й раніше (X -> /cabinet/
  // dictionary, Назад -> setup із тими самими filter/category/limit/
  // types) — showExitDialog несе, ЯКА з двох кнопок відкрила діалог,
  // щоб confirmExit знав, куди саме йти.
  const [showExitDialog, setShowExitDialog] = useState<"close" | "back" | null>(null);
  const [exiting, setExiting] = useState(false);

  function handleClose() {
    setShowExitDialog("close");
  }

  // "Назад" на setup — ТІ САМІ filter/category/limit/types, з якими
  // відкрилась ця сесія (setupParams, play/page.tsx), у query string, щоб
  // setup відкрився з тим самим вибором. Підтвердження лише якщо бодай
  // одне питання вже має відповідь (results.length>0) — порожня сесія
  // (нічого не відповідали) повертається без запитання, нічого й не
  // втрачається.
  function setupParamsQuery(): string {
    const params = new URLSearchParams();
    params.set("filter", setupParams.filter);
    params.set("category", setupParams.category);
    params.set("limit", String(setupParams.limit));
    params.set("types", setupParams.types.join(","));
    if (setupParams.sourceId) params.set("sourceId", setupParams.sourceId);
    return params.toString();
  }

  function handleBack() {
    if (results.length === 0) {
      router.push(`/cabinet/dictionary/train?${setupParamsQuery()}`);
      return;
    }
    setShowExitDialog("back");
  }

  function cancelExit() {
    setShowExitDialog(null);
  }

  function confirmExit() {
    setExiting(true);
    if (showExitDialog === "back") {
      router.push(`/cabinet/dictionary/train?${setupParamsQuery()}`);
    } else {
      router.push("/cabinet/dictionary");
    }
  }

  function recordResult(correct: boolean) {
    setResults((prev) => [...prev, { savedWordId: question.savedWordId, type: question.type, correct }]);
  }

  function handleCheck() {
    if (!question || phase !== "answering") return;
    let correct = false;
    if (question.type === "choice" || question.type === "gap") {
      if (selected === null) return;
      correct = selected === question.correctAnswer;
    } else if (question.type === "unscramble") {
      correct = tiles.join("") === question.answer;
    }
    recordResult(correct);
    setPhase("checked");
  }

  function handleCardAnswer(known: boolean) {
    if (phase !== "answering" || !flipped) return;
    setCardKnown(known);
    recordResult(known);
    setPhase("checked");
  }

  // Робочий стан під нове питання (tiles/selected/phase тощо) скидає
  // render-time блок вище (lastQuestionRef) сам, щойно question (за
  // новим index) відрізняється від попереднього — тут лише просування
  // індексу, навіть за межі questions (рендер підсумку нижче тоді й
  // подбає). Збереження статистики — САМЕ ТУТ (клік "Завершити" на
  // останньому питанні), не в ефекті, що реагує на "question зник": лінт
  // (react-hooks/set-state-in-effect) справедливо забороняє синхронний
  // setState усередині ефекту — а тут це й логічно чистіше, бо це пряма
  // користувацька дія, не похідний стан, і results уже остаточний
  // (recordResult відбувся синхронно в handleCheck/handleCardAnswer, ДО
  // того, як кнопка "Завершити" взагалі стала клікабельною).
  function handleNext() {
    if (isLast) saveResults();
    setIndex((i) => i + 1);
  }

  // "Ще раунд" (чи порожня категорія/фільтр узагалі) не лишило жодного
  // придатного слова — дружній екран замість результатів, кнопка веде на
  // setup (той самий query string, що й "Назад"/"Змінити налаштування").
  if (roundState === "empty") {
    return (
      <div className="train-card train-play-summary">
        <p className="train-status-text">{t(lang, "cabinet.dictionary.train.results.noWordsLeftTitle")}</p>
        <button type="button" className="train-cta-secondary train-cta-button" onClick={handleToSetup}>
          {t(lang, "cabinet.dictionary.train.results.toSetup")}
        </button>
      </div>
    );
  }

  // Сесія ще не побудована (ефект щойно відпрацював на клієнті) —
  // нейтральний плейсхолдер, що рендериться ОДНАКОВО на сервері й
  // клієнті (жодної залежності від Math.random/самих слів): reuse
  // існуючого ключа "Завантаження…" (додано в кроці 2, ніким досі не
  // використовувався).
  if (!session) {
    return (
      <div className="train-card train-play-summary">
        <p className="train-status-text">{t(lang, "cabinet.dictionary.train.setup.loading")}</p>
      </div>
    );
  }

  // Кінець сесії — index вийшов за межі questions (handleNext вище).
  if (!question) {
    const correctCount = results.filter((r) => r.correct).length;
    const band = accuracyBand(correctCount, results.length);
    const breakdown = buildTypeBreakdown(results);
    const wrongIds = wrongSavedWordIds(results);
    const wrongWords = wrongIds
      .map((id) => {
        const w = activeWords.find((aw) => aw.id === id);
        return w ? { ...w, type: results.find((r) => r.savedWordId === id)!.type } : null;
      })
      .filter((v): v is TrainingWord & { type: QuestionType } => v !== null);

    return (
      <div
        className="train-card train-play-summary train-results"
        aria-live="polite"
        aria-label={t(lang, "cabinet.dictionary.train.results.heading")}
      >
        <h2 ref={resultsHeadingRef} tabIndex={-1} className="train-play-summary-score">
          {t(lang, "cabinet.dictionary.train.play.summaryScore", { correct: correctCount, total: results.length })}
        </h2>
        <p className="train-results-encouragement">{t(lang, ENCOURAGEMENT_KEY[band])}</p>

        <TrainResultsBreakdown lang={lang} breakdown={breakdown} />
        <TrainResultsReviewSection lang={lang} wrongWords={wrongWords} />

        {skippedCount > 0 && (
          <p className="train-status-text">{t(lang, "cabinet.dictionary.train.results.skipped", { count: skippedCount })}</p>
        )}

        {saveState === "error" && (
          <div className="train-results-save-error">
            <p className="train-status-text">{t(lang, "cabinet.dictionary.train.results.saveError")}</p>
            <button type="button" className="dictionary-context-toggle" onClick={saveResults}>
              {t(lang, "cabinet.dictionary.train.results.retrySave")}
            </button>
          </div>
        )}

        <div className="train-cta-bar">
          {wrongWords.length > 0 && (
            <button
              type="button"
              className="cabinet-btn-primary train-cta-button"
              disabled={saveState === "saving"}
              onClick={handleRetryMistakes}
            >
              {t(lang, "cabinet.dictionary.train.results.retryMistakes")}
            </button>
          )}
          <div className="train-results-secondary-row">
            <button
              type="button"
              className="train-cta-secondary train-cta-button"
              disabled={saveState === "saving" || isRoundLoading}
              onClick={handleAnotherRound}
            >
              {t(lang, "cabinet.dictionary.train.results.anotherRound")}
            </button>
            <button
              type="button"
              className="train-cta-secondary train-cta-button"
              onClick={() => router.push("/cabinet/dictionary")}
            >
              {t(lang, "cabinet.nav.dictionary")}
            </button>
          </div>
          <button type="button" className="dictionary-context-toggle train-results-settings-link" onClick={handleToSetup}>
            {t(lang, "cabinet.dictionary.train.results.changeSettings")}
          </button>
        </div>
      </div>
    );
  }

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
        question={question}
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
        lastCorrect={results[results.length - 1]?.correct}
        letterAnswers={letterAnswers}
        setLetterAnswers={setLetterAnswers}
      />

      <div className="train-cta-bar">
        {question.type !== "cards" && phase === "answering" && (
          <button
            type="button"
            className="cabinet-btn-primary train-cta-button"
            disabled={question.type === "unscramble" ? tiles.length === 0 : selected === null}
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
