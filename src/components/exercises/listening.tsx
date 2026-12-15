"use client";

import { useState, useEffect, useMemo } from "react";
import { Check } from "lucide-react";
import type { ListeningPublic, ListeningDetail, ListeningAnswer, GradeResult } from "@/lib/exercises/types";
import { isYouTubeUrl, isGdriveUrl, toEmbedUrl } from "@/lib/video";
import { VideoFrame } from "@/components/video-frame";
import { useExerciseCheck } from "./use-exercise-check";
import { usePracticeCheck } from "./use-practice-check";
import { DEFAULT_INSTRUCTIONS, DEFAULT_TRANSLATION_EN, taskTranslationLine } from "@/lib/exercises/default-instructions";
import { AudioPlayer } from "@/components/audio-player";
import { GdriveAudioPlayer } from "@/components/gdrive-audio-player";
import { TaskPanelHeader } from "./task-panel-header";
import { BlockTabs } from "./block-navigation";
import { ImageLightbox } from "./image-lightbox";
import { useCheckConfirm, CheckConfirmBar } from "./check-confirm";
import { ChoiceQuestionCard } from "./choice-question-card";
import { frenchNbsp } from "@/lib/text/french-typography";
import { BUTTON_CHECK } from "@/lib/button-styles";
import { EXERCISE_STACK, EXERCISE_BODY_ITEMS_GAP } from "@/lib/spacing";
import { TaskResult, RowPointsTab } from "./task-result";
import {
  practiceAttemptFooterState,
  shownPracticeItemIds,
  prunePracticeResults,
} from "@/lib/exercises/error-review";
import { practiceOptionDetail } from "@/lib/exercises/format-reveal-answer";
import { PracticeAttemptFooter } from "./practice-attempt-footer";
import { unevenPointsFlags } from "@/lib/exercises/uneven-points";
import { headerPointsState } from "@/lib/exercises/header-points";
import { useT } from "@/lib/i18n/context";

// Режим практики "Робота над помилками" (частина 6, хвиля 1) — той самий
// принцип, що TableFillPracticeProps: елемент тут question.id (стабільний,
// самодостатній — options власні, без спільного секретного пулу, як
// matching/drag_drop/image_match), тож компонент фільтрує повний
// санітизований config САМ (той самий принцип, що letter-rearrangement.tsx),
// без серверного ForPractice-звуження.
export type ListeningPracticeProps = {
  onlyItemIds: string[];
  failedAttempts: Record<string, number>;
};

export function ListeningExercise({
  taskId,
  config,
  plaqueText,
  pointsVisible,
  onResult,
  hidePoints,
  isDelf,
  practice,
}: {
  taskId: string;
  config: ListeningPublic;
  plaqueText?: string;
  pointsVisible: boolean;
  onResult?: (result: GradeResult) => void;
  hidePoints?: boolean;
  // Пілюля балів питання (RowPointsTab) — лише в DELF (showItemPoints);
  // поза DELF лишається видимою лише на питаннях, чиї бали відрізняються
  // від типових у цій вправі (unevenPointsFlags нижче).
  isDelf?: boolean;
  practice?: ListeningPracticeProps;
}) {
  const { t, lang } = useT();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const { submit, pending, result, error } = useExerciseCheck(taskId);
  const detail = result?.detail as ListeningDetail | undefined;
  const unevenFlags = useMemo(() => unevenPointsFlags(config.questions.map((q) => q.points)), [config.questions]);
  const unevenById = useMemo(() => {
    const m = new Map<string, boolean>();
    config.questions.forEach((q, i) => m.set(q.id, unevenFlags[i]));
    return m;
  }, [config.questions, unevenFlags]);
  const anyItemPointsShown = isDelf || unevenFlags.some(Boolean);
  const itemsGapClass = anyItemPointsShown ? "gap-[22px]" : EXERCISE_BODY_ITEMS_GAP;
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const checkConfirm = useCheckConfirm();

  useEffect(() => {
    if (result) onResult?.(result);
  }, [result, onResult]);

  // Колір рамки+фону плитки-варіанта — той самий принцип станів, що
  // chipClass() у multiple-choice.tsx (indigo до перевірки, зелений/
  // червоний після), з одним додатковим станом ЛИШЕ тут: правильний,
  // але НЕ обраний варіант після перевірки — пунктирна зелена рамка (щоб
  // було видно правильну відповідь, навіть коли студентка вибрала іншу).
  // Значення класів — ті самі рядки, що були тут до картки-плитки.
  function tileClass(questionId: string, optionId: string, qDetail?: ListeningDetail["questions"][number]) {
    if (!qDetail) {
      // .pool-tile-dark — той самий темно-наvy токен, що тепер і в
      // multiple-choice.tsx (chipClass/imageCardClass), щоб пул
      // ChoiceQuestionCard виглядав однаково в обох вправах.
      return answers[questionId] === optionId
        ? "border-indigo-500 bg-indigo-100 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-900/40 dark:text-indigo-300"
        : "glass-chip glass-chip-hover bg-white hover:bg-neutral-50 dark:border-[var(--card-border)] pool-tile-dark";
    }
    const od = qDetail.options.find((o) => o.id === optionId);
    if (!od) return "";
    if (od.correct && od.selected) return "border-green-500 bg-green-50 dark:bg-green-950/30";
    if (od.correct && !od.selected) return "border-green-500 border-dashed";
    if (!od.correct && od.selected) return "border-red-500 bg-red-50 dark:bg-red-950/30";
    return "opacity-60";
  }

  // Колір круглого індикатора зліва в плитці — та сама логіка станів, що
  // tileIndicatorClass() у multiple-choice.tsx (indigo/зелений/червоний),
  // заповнений (не лише рамка), бо тут це коло-радіо, не чекбокс-квадрат.
  function indicatorClass(questionId: string, optionId: string, qDetail?: ListeningDetail["questions"][number]) {
    if (!qDetail) {
      return answers[questionId] === optionId
        ? "border-indigo-500 bg-indigo-500"
        : "glass-gap-shadow border-[rgba(217,183,101,0.55)] bg-white dark:border-[var(--card-field-border)] dark:bg-[var(--card-field-bg)]";
    }
    const od = qDetail.options.find((o) => o.id === optionId);
    if (od?.correct) return "result-border-width-sm border-green-500 bg-green-500";
    if (od?.selected) return "result-border-width-sm border-red-500 bg-red-500";
    return "glass-gap-shadow border-[rgba(217,183,101,0.55)] bg-white opacity-60 dark:border-[var(--card-field-border)] dark:bg-[var(--card-field-bg)]";
  }

  const answeredCount = config.questions.filter((q) => answers[q.id]).length;
  function submitAnswers() {
    submit(config.questions.map((q) => ({ questionId: q.id, optionId: answers[q.id] })));
  }

  // ==== Гілка практики (onlyItemIds) — незалежна від result/allAnswered
  // вище: той самий принцип, що table-fill.tsx — плаский список лише
  // помилкових питань, один спільний "Перевірити" на всі показані.
  const isPractice = !!practice;
  // Задача "stay until next open" — знімок onlyItemIds, заморожений на
  // монтуванні (shownPracticeItemIds, error-review.ts).
  const [practiceSnapshotIds] = useState<string[]>(() => practice?.onlyItemIds ?? []);
  const practiceCheck = usePracticeCheck(taskId);
  const [practiceResults, setPracticeResults] = useState<Record<string, boolean>>({});
  const [practiceFailedAttempts, setPracticeFailedAttempts] = useState<Record<string, number>>(
    practice?.failedAttempts ?? {}
  );
  const practiceQuestions = isPractice
    ? config.questions.filter((q) =>
        shownPracticeItemIds(practiceSnapshotIds, practice!.onlyItemIds, practiceResults).includes(q.id)
      )
    : [];
  const onlyItemIdsKey = practice?.onlyItemIds.join(",") ?? "";
  const [prevOnlyItemIdsKey, setPrevOnlyItemIdsKey] = useState(onlyItemIdsKey);
  if (isPractice && onlyItemIdsKey !== prevOnlyItemIdsKey) {
    setPrevOnlyItemIdsKey(onlyItemIdsKey);
    setPracticeResults((prev) => prunePracticeResults(prev, practice!.onlyItemIds, practiceSnapshotIds));
  }
  // Задача "stay until next open", п.4 — submit/кнопка стосуються лише
  // ще не "corrected-here" питань.
  const practiceQuestionsToSubmit = practiceQuestions.filter((q) => practiceResults[q.id] !== true);
  async function submitPractice() {
    const itemIds = practiceQuestionsToSubmit.map((q) => q.id);
    const answer: ListeningAnswer = practiceQuestionsToSubmit.map((q) => ({ questionId: q.id, optionId: answers[q.id] }));
    const r = await practiceCheck.check(itemIds, answer);
    if (!r) return;
    setPracticeResults((prev) => {
      const next = { ...prev };
      for (const x of r.results) next[x.itemId] = x.correct;
      return next;
    });
    setPracticeFailedAttempts(r.failedAttempts);
    // Задача "unify attempt/reveal behaviour" — без автоматичного
    // розкриття (shouldAutoReveal, error-review.ts, завжди false), лише
    // кнопкою "Відповідь" (BUTTON_REVEAL_ANSWER, reveal(id, true)).
  }

  if (isPractice) {
    return (
      <div className={EXERCISE_STACK}>
        {isYouTubeUrl(config.audioUrl) ? (
          <VideoFrame src={toEmbedUrl(config.audioUrl, "youtube") ?? config.audioUrl} title={t("video.videoLabel")} provider="youtube" />
        ) : isGdriveUrl(config.audioUrl) ? (
          <GdriveAudioPlayer url={config.audioUrl} />
        ) : (
          <AudioPlayer src={config.audioUrl} />
        )}

        <div className={`flex flex-col ${EXERCISE_BODY_ITEMS_GAP}`}>
          {practiceQuestions.map((q) => {
            const isCorrect = practiceResults[q.id];
            const attempts = practiceFailedAttempts[q.id] ?? 0;
            const itemRevealed = practiceCheck.revealed[q.id];
            const questionId = `listening-q-${q.id}`;
            // Задача "highlight instead of text line" — та сама
            // ChoiceQuestionCard/tileClass/indicatorClass, що звичайна
            // вправа вище, лише qDetail будується з практики
            // (practiceOptionDetail, format-reveal-answer.ts) замість
            // gradeAnswer-detail: кнопки Oui/Non стають зеленими/
            // червоними напряму, без окремого тексту.
            const practiceOptions = practiceOptionDetail(q.options, answers[q.id] ? [answers[q.id]] : [], isCorrect, itemRevealed);
            const qDetail = practiceOptions
              ? ({ options: practiceOptions } as ListeningDetail["questions"][number])
              : undefined;
            return (
              <div key={q.id} className="min-w-0">
                <ChoiceQuestionCard
                  header={
                    <p id={questionId} className="break-words font-medium [overflow-wrap:anywhere]">
                      {frenchNbsp(q.question)}
                    </p>
                  }
                  role="radiogroup"
                  ariaLabelledBy={questionId}
                  options={q.options.map((o) => {
                    const chosen = answers[q.id] === o.id;
                    return {
                      id: o.id,
                      role: "radio" as const,
                      selected: chosen,
                      disabled: isCorrect === true,
                      onClick: () => setAnswers((prev) => ({ ...prev, [q.id]: o.id })),
                      tileClassName: tileClass(q.id, o.id, qDetail),
                      indicatorClassName: indicatorClass(q.id, o.id, qDetail),
                      indicatorContent: chosen ? <Check size={12} className="text-white" aria-hidden /> : null,
                      label: o.text,
                    };
                  })}
                />
                <PracticeAttemptFooter
                  state={practiceAttemptFooterState(isCorrect, itemRevealed)}
                  failedAttempts={attempts}
                  onReveal={() => practiceCheck.reveal(q.id, true)}
                  revealDisabled={!!practiceCheck.revealPending[q.id]}
                />
              </div>
            );
          })}
        </div>

        {practiceQuestionsToSubmit.length > 0 && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={submitPractice}
              disabled={practiceCheck.pending}
              className={`self-start ${BUTTON_CHECK}`}
            >
              {practiceCheck.pending ? t("button.checking") : t("button.check")}
            </button>
            {practiceCheck.error && <p className="text-sm text-red-600 dark:text-red-400">{practiceCheck.error}</p>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={EXERCISE_STACK}>
      <BlockTabs plaqueText={plaqueText} />
      <TaskPanelHeader
        {...(hidePoints
          ? {}
          : headerPointsState(
              result?.pointsPossible ?? config.questions.reduce((sum, q) => sum + q.points, 0),
              result?.pointsEarned,
              lang
            ))}
        instructionText={config.instructions ?? DEFAULT_INSTRUCTIONS.listening.instruction}
        subInstructionText={taskTranslationLine({ uk: config.subInstructions, en: config.subInstructionsEn }, lang, {
          uk: DEFAULT_INSTRUCTIONS.listening.subInstruction,
          en: DEFAULT_TRANSLATION_EN.listening,
        })}
      />

      {isYouTubeUrl(config.audioUrl) ? (
        <VideoFrame src={toEmbedUrl(config.audioUrl, "youtube") ?? config.audioUrl} title={t("video.videoLabel")} provider="youtube" />
      ) : isGdriveUrl(config.audioUrl) ? (
        <GdriveAudioPlayer url={config.audioUrl} />
      ) : (
        <AudioPlayer src={config.audioUrl} />
      )}

      <div className={`flex flex-col ${itemsGapClass} pt-3`}>
        {config.questions.map((q, index) => {
          const qDetail = detail?.questions.find((d) => d.id === q.id);
          const questionId = `listening-q-${q.id}`;
          const qCorrect = qDetail?.options.every((o) => o.correct === o.selected) ?? false;
          const showTab = !hidePoints && (isDelf || unevenById.get(q.id)) && (pointsVisible || !!qDetail);
          const header = (
            // pt умовний (showTab) — той самий принцип, що
            // .row-points-tab-wrap--has-tab у globals.css (table-fill/
            // drag-drop/chrono): рядок без вкладки балів не платить за
            // її +6px запас зверху (multiple-choice.tsx renderQuestionHeader
            // має той самий фікс).
            <div className={`flex items-start gap-2.5 ${showTab ? "pt-[18px]" : "pt-3"} px-3 pb-3`}>
              {config.questions.length > 1 && (
                <span className="item-number-badge" aria-label={t("aria.question", { n: index + 1 })}>
                  {index + 1}
                </span>
              )}
              <p id={questionId} className="min-w-0 flex-1 break-words font-medium [overflow-wrap:anywhere]">
                {frenchNbsp(q.question)}
              </p>
            </div>
          );
          return (
            <div key={q.id} className="row-points-tab-wrap">
              {showTab && (
                <RowPointsTab earned={qDetail ? (qCorrect ? q.points : 0) : undefined} possible={q.points} />
              )}
              <ChoiceQuestionCard
                header={header}
                role="radiogroup"
                ariaLabelledBy={questionId}
                options={q.options.map((o) => {
                  const od = qDetail?.options.find((x) => x.id === o.id);
                  const chosen = qDetail ? !!od?.selected || !!od?.correct : answers[q.id] === o.id;
                  return {
                    id: o.id,
                    role: "radio" as const,
                    selected: !!od?.selected || answers[q.id] === o.id,
                    disabled: !!result,
                    onClick: () => setAnswers((prev) => ({ ...prev, [q.id]: o.id })),
                    tileClassName: tileClass(q.id, o.id, qDetail),
                    indicatorClassName: indicatorClass(q.id, o.id, qDetail),
                    indicatorContent: chosen ? <Check size={12} className="text-white" aria-hidden /> : null,
                    imageUrl: o.imageUrl,
                    onZoomImage: o.imageUrl ? () => setLightboxSrc(o.imageUrl!) : undefined,
                    label: o.text,
                  };
                })}
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-3">
        {!result ? (
          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={() =>
                checkConfirm.attemptCheck(config.questions.length - answeredCount, submitAnswers)
              }
              disabled={pending}
              className={`self-start ${BUTTON_CHECK}`}
            >
              {pending ? t("button.checking") : t("button.check")}
            </button>
            {checkConfirm.confirming && (
              <CheckConfirmBar
                unansweredCount={config.questions.length - answeredCount}
                onConfirm={() => checkConfirm.confirmCheck(submitAnswers)}
                onCancel={checkConfirm.cancelCheck}
              />
            )}
          </div>
        ) : (
          <TaskResult
            correct={result.correct}
            pointsEarned={result.pointsEarned}
            pointsPossible={result.pointsPossible}
          />
        )}
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>

      {lightboxSrc && <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />}
    </div>
  );
}
