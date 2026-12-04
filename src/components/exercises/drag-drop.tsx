"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Eye } from "lucide-react";
import type { DragDropPublic, DragDropDetail, DragDropAnswer, GradeResult } from "@/lib/exercises/types";
import { useExerciseCheck } from "./use-exercise-check";
import { usePracticeCheck } from "./use-practice-check";
import { useTilePlacement } from "./use-tile-placement";
import { slotClass } from "./tile-styles";
import { useWordPoolCarousel, poolCarouselLabel, WordPoolCarouselTrack, WordPoolProgress } from "./word-pool-carousel";
import { HintBulb, HintUsedBadge } from "./hint-bulb";
import { hintExplanationText } from "./hint-explanation";
import { DEFAULT_INSTRUCTIONS, DEFAULT_TRANSLATION_EN, taskTranslationLine } from "@/lib/exercises/default-instructions";
import { TaskPanelHeader } from "./task-panel-header";
import { BlockTabs } from "./block-navigation";
import { BUTTON_CHECK, BUTTON_REVEAL_ANSWER } from "@/lib/button-styles";
import { stillWrongIds, maxFailedAttempts, prunePracticeResults } from "@/lib/exercises/error-review";
import { normalizeGapBefore } from "@/lib/exercises/format-reveal-answer";
import { PracticeAttemptFooter } from "./practice-attempt-footer";
import { EXERCISE_STACK, EXERCISE_BODY_ITEMS_GAP } from "@/lib/spacing";
import { frenchNbsp } from "@/lib/text/french-typography";
import { TaskResult, RowPointsTab, TaskResultGapRows } from "./task-result";
import { unevenPointsFlags } from "@/lib/exercises/uneven-points";
import { headerPointsState } from "@/lib/exercises/header-points";
import { useCheckConfirm, CheckConfirmBar } from "./check-confirm";
import {
  dragPoolLabel,
  poolRemainingLabel,
  poolIntruderLabel,
  poolIntruderCount,
  dragDropSlotPlaceholder,
  dragDropSlotPlaceholderShort,
} from "@/lib/exercises/default-task-labels";
import { useT } from "@/lib/i18n/context";

// Плитки toggle-картки "Правильні відповіді" — одна плитка на РЕЧЕННЯ
// (config.sentences вже цю одиницю й дає, на відміну від fill_blank), з
// усіма словами-відповідями цього речення підсвіченими.
function buildDragDropGapRows(
  sentences: DragDropPublic["sentences"],
  sentenceSegments: string[][],
  detail: DragDropDetail
): { number: number; parts: (string | { word: string })[] }[] {
  return sentences.map((s, si) => {
    const segs = sentenceSegments[si];
    const blanks = detail.sentences.find((d) => d.id === s.id)?.blanks ?? [];
    const parts: (string | { word: string })[] = [];
    segs.forEach((seg, i) => {
      const isBeforeChip = i < segs.length - 1;
      const text = isBeforeChip ? normalizeGapBefore(seg) : seg;
      if (text) parts.push(text);
      if (isBeforeChip) parts.push({ word: blanks[i]?.correctAnswers[0] ?? "" });
    });
    return { number: si + 1, parts };
  });
}

// 6-крапковий "грип" зліва на чипі пулу — той самий, що image-match.tsx
// (ChipGripIcon), продубльований тут же: чипи drag_drop (на відміну від
// fill_blank) лишаються драговані, тож грип їм потрібен, а спільного
// файлу з image-match.tsx компонентів немає (лише спільні CSS-класи
// .word-pool*, tile-styles.ts/globals.css).
function ChipGripIcon() {
  return (
    <svg className="word-pool-chip-grip" viewBox="0 0 10 14" aria-hidden="true">
      {[2, 7, 12].map((cy) =>
        [2.5, 7.5].map((cx) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.3" />)
      )}
    </svg>
  );
}

// Режим практики "Робота над помилками" (частина 6, хвиля 1) — той самий
// принцип, що MatchingPracticeProps: config тут УЖЕ звужений сервером
// (page.tsx: sanitizeDragDropForPractice) до рівно речень
// review.remainingItemIds і до слів банку, потрібних САМЕ цим реченням —
// компонент нижче НЕ фільтрує config сам (bank — спільний секретний пул,
// як right у matching, звужувати могла лише сторона, що знає повний
// config).
export type DragDropPracticeProps = {
  onlyItemIds: string[];
  failedAttempts: Record<string, number>;
};

export function DragDropExercise({
  taskId,
  config: configProp,
  plaqueText,
  pointsVisible,
  onResult,
  hidePoints,
  isDelf,
  practice,
}: {
  taskId: string;
  config: DragDropPublic;
  plaqueText?: string;
  pointsVisible: boolean;
  onResult?: (result: GradeResult) => void;
  hidePoints?: boolean;
  // Пілюля балів речення (RowPointsTab) — лише в DELF (showItemPoints);
  // поза DELF лишається видимою лише на реченнях, чиї бали відрізняються
  // від типових у цій вправі (unevenPointsFlags нижче).
  isDelf?: boolean;
  practice?: DragDropPracticeProps;
}) {
  // Задача "stay until next open" — config.sentences/config.bank тут УЖЕ
  // звужені СЕРВЕРОМ до review.remainingItemIds на КОЖЕН рендер (comment
  // на DragDropPracticeProps вище) — на відміну від multiple_choice/
  // fill_blank/true_false/word_choice (клієнт сам фільтрує ПОВНИЙ config
  // практики за onlyItemIds), тут немає ОКРЕМОГО повного config, з якого
  // можна локально відфільтрувати "видиме". Заморожуємо ввесь config на
  // монтуванні (той самий принцип, що matching.tsx/frozenSceneConfig) —
  // щойно виправлене речення БІЛЬШЕ не випадає із цього ЗАМОРОЖЕНОГО
  // config на router.refresh(), а не лише з onlyItemIds (useTilePlacement
  // нижче й так розраховує totalBlanks лише ОДИН раз, на монтуванні —
  // живий, що не заморожений, totalBlanks зсунув би offsets/placed-індекси
  // щойно речення випадало з конфіга, навіть без цієї задачі). Поза
  // практикою (practice falsy) — звичайний живий config, без змін.
  const [frozenPracticeConfig] = useState<DragDropPublic>(() => configProp);
  const config = practice ? frozenPracticeConfig : configProp;
  // Банк СПІЛЬНИЙ на всю вправу (не по реченню) — тож пропуски всіх речень
  // живуть в одному спільному "слот-просторі" одного useTilePlacement, а не
  // в окремому хуку на речення (інакше кожен виклик знав би про зайнятість
  // банку лише в межах свого речення, і те саме слово можна було б
  // поставити одразу в двох реченнях). sentenceSegments/offsets — мапінг
  // глобальний-індекс-пропуску ↔ (речення, локальна позиція).
  const { t, lang } = useT();
  const unevenFlags = useMemo(() => unevenPointsFlags(config.sentences.map((s) => s.points)), [config.sentences]);
  const unevenById = useMemo(() => {
    const m = new Map<string, boolean>();
    config.sentences.forEach((s, i) => m.set(s.id, unevenFlags[i]));
    return m;
  }, [config.sentences, unevenFlags]);
  const anyItemPointsShown = isDelf || unevenFlags.some(Boolean);
  const itemsGapClass = anyItemPointsShown ? "gap-[22px]" : EXERCISE_BODY_ITEMS_GAP;
  const sentenceSegments = config.sentences.map((s) => s.template.split("{{}}"));
  const blankCounts = sentenceSegments.map((segs) => segs.length - 1);
  const totalBlanks = blankCounts.reduce((a, b) => a + b, 0);
  const offsets: number[] = [];
  {
    let running = 0;
    for (const c of blankCounts) {
      offsets.push(running);
      running += c;
    }
  }

  const { submit, pending, result, error } = useExerciseCheck(taskId);
  const detail = result?.detail as DragDropDetail | undefined;
  const locked = !!result;

  useEffect(() => {
    if (result) onResult?.(result);
  }, [result, onResult]);

  const {
    placed,
    selected,
    hoveredSlot,
    usedBankIndices,
    clickBank,
    clickSlot,
    bankDragProps,
    slotDragProps,
    slotDropProps,
    bankDropProps,
  } = useTilePlacement(totalBlanks, locked);
  const checkConfirm = useCheckConfirm();
  const unfilledSlots = placed.filter((p) => p === null).length;
  // Зайві слова банку — ті, що лишаться непотрібними, навіть коли всі
  // пропуски заповнені: bank.length - totalBlanks, рахується з даних
  // (DragDropPublic не має окремого поля "intruders"). Піднято на рівень
  // компонента (раніше жило лише всередині IIFE рендера нижче), бо
  // useWordPoolCarousel (той самий хук, що image-match.tsx) потребує
  // remaining ДО рендера, для recompute() на зміну кількості чипів.
  const intruderCount = poolIntruderCount(config.bank.length, totalBlanks);
  const remaining = config.bank.length - usedBankIndices.size;
  const poolTrackRef = useRef<HTMLDivElement>(null);
  const carousel = useWordPoolCarousel(poolTrackRef, remaining);
  const carouselLabel = poolCarouselLabel(t, carousel, remaining);
  function submitDragDrop() {
    submit(
      config.sentences.map((s, si) => ({
        sentenceId: s.id,
        words: Array.from({ length: blankCounts[si] }, (_, i) => {
          const p = placed[offsets[si] + i];
          return p !== null ? config.bank[p] : "";
        }),
        hintedWords: Array.from({ length: blankCounts[si] }, (_, i) => i).filter((i) =>
          translationHints.has(offsets[si] + i)
        ),
      }))
    );
  }

  // Підказка-переклад — ГЛОБАЛЬНИЙ індекс пропуску (offset+i, той самий,
  // що вже використовує placed/selected вище), не локальний за реченням:
  // translationHints — монотонний (для балів, grade.ts, DragDropAnswer.
  // hintedWords — переводиться в локальний індекс лише в payload submit()),
  // visibleHints — перемикається кожним кліком лампочки (показати/сховати
  // переклад), окремо від translationHints.
  const [translationHints, setTranslationHints] = useState<Set<number>>(new Set());
  const [visibleHints, setVisibleHints] = useState<Set<number>>(new Set());

  function toggleTranslationHint(gi: number) {
    setTranslationHints((prev) => (prev.has(gi) ? prev : new Set(prev).add(gi)));
    setVisibleHints((prev) => {
      const next = new Set(prev);
      if (next.has(gi)) next.delete(gi);
      else next.add(gi);
      return next;
    });
  }

  // ==== Гілка практики (onlyItemIds) — незалежна від result/locked вище:
  // той самий useTilePlacement (totalBlanks рахується з config.sentences,
  // уже звуженого сервером до практики), без per-blank кольорів (practice/
  // check повертає лише isCorrect на РІВНІ РЕЧЕННЯ, не детейл по пропуску) —
  // той самий компроміс, що letter-rearrangement.tsx (detail: undefined у
  // практиці).
  const isPractice = !!practice;
  const practiceCheck = usePracticeCheck(taskId);
  // Задача "drag_drop reveal pill parity" — та сама пілюля "Відповідь"
  // (BUTTON_REVEAL_ANSWER), що fill_blank/table_fill/..., замість
  // лампочки-перекладу, ЛИШЕ в практиці. Елемент тут — РЕЧЕННЯ (sentence.id,
  // docs/error-review-types-audit.md: "drag_drop не підтримує блоки"), не
  // окремий пропуск, тож усі пропуски одного речення показують/ховають свою
  // пілюлю РАЗОМ і одне reveal(s.id, true) розкриває слова для УСІХ
  // пропусків речення одночасно (той самий масив revealed[s.id], що вже
  // читає панель "Правильні відповіді" нижче). practiceOnlyItemIds — ЖИВИЙ
  // (не заморожений) practice.onlyItemIds, той самий принцип, що
  // practiceSet у fill-blank.tsx: пілюля ховається сама, щойно сервер
  // підтвердив речення виправленим і прибрав його з onlyItemIds (після
  // router.refresh() усередині practiceCheck.check), без локального стану.
  const practiceOnlyItemIds = useMemo(() => new Set(practice?.onlyItemIds ?? []), [practice?.onlyItemIds]);
  const [practiceSentenceResults, setPracticeSentenceResults] = useState<Record<string, boolean>>({});
  const [practiceFailedAttempts, setPracticeFailedAttempts] = useState<Record<string, number>>(
    practice?.failedAttempts ?? {}
  );
  const onlyItemIdsKey = practice?.onlyItemIds.join(",") ?? "";
  const [prevOnlyItemIdsKey, setPrevOnlyItemIdsKey] = useState(onlyItemIdsKey);
  if (isPractice && onlyItemIdsKey !== prevOnlyItemIdsKey) {
    setPrevOnlyItemIdsKey(onlyItemIdsKey);
    // config (заморожений, вище) ніколи не коротшає — snapshotIds тут
    // просто ВЕСЬ config.sentences, той самий, що submitPractice/wrongIds
    // уже й так читають.
    setPracticeSentenceResults((prev) =>
      prunePracticeResults(prev, practice!.onlyItemIds, config.sentences.map((s) => s.id))
    );
  }

  // Задача "stay until next open", п.4 — submit/кнопка стосуються лише
  // ще не "corrected-here" речень.
  const practiceSentencesToSubmit = config.sentences.filter((s) => practiceSentenceResults[s.id] !== true);

  async function submitPractice() {
    const itemIds = practiceSentencesToSubmit.map((s) => s.id);
    const answer: DragDropAnswer = practiceSentencesToSubmit.map((s) => {
      const si = config.sentences.findIndex((x) => x.id === s.id);
      return {
        sentenceId: s.id,
        words: Array.from({ length: blankCounts[si] }, (_, i) => {
          const p = placed[offsets[si] + i];
          return p !== null ? config.bank[p] : "";
        }),
        hintedWords: Array.from({ length: blankCounts[si] }, (_, i) => i).filter((i) =>
          translationHints.has(offsets[si] + i)
        ),
      };
    });
    const r = await practiceCheck.check(itemIds, answer);
    if (!r) return;
    setPracticeSentenceResults((prev) => {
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
        {/* Той самий .word-pool, що сценарна гілка нижче — практика раніше
            малювала свій спрощений stickyPoolClass-трей без підпису/
            лічильника/каруселі/грипа/підказки (задача "pool parity
            practice/scene"), тепер лишилось рівно ОДНЕ місце розмітки пулу
            на весь компонент. remaining/intruderCount/carousel/carouselLabel
            рахуються вище (до цієї гілки) з того самого config.bank/
            config.sentences, уже звужених сервером до практики, тож
            лічильники показують саме стан практики. */}
        {remaining > 0 ? (
          <div className="word-pool" {...bankDropProps()}>
            <div className="word-pool-label-row">
              <span className="word-pool-label">{dragPoolLabel(lang)}</span>
              <span className="word-pool-count-group flex items-center gap-2">
                <span className="word-pool-count" aria-label={carouselLabel ? poolRemainingLabel(lang, remaining) : undefined}>
                  {carouselLabel ?? poolRemainingLabel(lang, remaining)}
                </span>
                {intruderCount > 0 && (
                  <span className="word-pool-count word-pool-count--intruder">
                    {poolIntruderLabel(lang, intruderCount)}
                  </span>
                )}
              </span>
            </div>
            <WordPoolCarouselTrack trackRef={poolTrackRef} carousel={carousel}>
              {config.bank.map((word, bi) =>
                usedBankIndices.has(bi) ? null : (
                  <button
                    key={bi}
                    type="button"
                    {...bankDragProps(bi)}
                    onClick={() => clickBank(bi)}
                    aria-pressed={selected === bi}
                    className={`word-pool-chip ${selected === bi ? "ring-2 ring-black dark:ring-white" : ""}`}
                  >
                    <ChipGripIcon />
                    {word}
                  </button>
                )
              )}
            </WordPoolCarouselTrack>
            <WordPoolProgress carousel={carousel} />
            <p className="word-pool-hint" aria-hidden="false">
              <span className="word-pool-hint-touch">{t("pool.dragHintGap")}</span>
              <span className="word-pool-hint-mouse">{t("pool.dragHintGapMouse")}</span>
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">{t("pool.allWordsPlacedBanner")}</p>
        )}

        <div className={`flex flex-col ${EXERCISE_BODY_ITEMS_GAP}`}>
          {config.sentences.map((s, si) => {
            const segments = sentenceSegments[si];
            const blankCount = blankCounts[si];
            const offset = offsets[si];
            const isCorrect = practiceSentenceResults[s.id];

            return (
              <div
                key={s.id}
                className="border-b border-[#e6e6f0] pb-3 last:border-0 last:pb-0 dark:border-neutral-800"
              >
                <p className="break-words leading-[2.6] [overflow-wrap:anywhere]">
                  {segments.map((seg, i) => {
                    const gi = offset + i;
                    const slotFilled = placed[gi] !== null;
                    // Задача "drag_drop reveal pill parity" — ЖОДНОЇ
                    // лампочки-перекладу в практиці (requirement 2):
                    // .practice-answer-group обгортає слот і пілюлю
                    // РАЗОМ (та сама група/клас, що fill-blank.tsx), щоб
                    // перенос рядка розривав групу ЦІЛОЮ, не саму пілюлю
                    // від слота.
                    const sentenceRevealed = practiceCheck.revealed[s.id];
                    return (
                      <span key={i}>
                        {frenchNbsp(seg)}
                        {i < blankCount && (
                          <span className="practice-answer-group">
                            <button
                              type="button"
                              onClick={() => clickSlot(gi)}
                              {...slotDragProps(gi)}
                              {...slotDropProps(gi)}
                              aria-pressed={selected !== null && placed[gi] === selected}
                              className={`mx-1 inline-flex min-h-11 min-w-[5.5rem] max-w-full select-none items-center justify-center whitespace-normal break-words px-3 py-1.5 align-middle text-base sm:min-w-[6.5rem] ${slotClass(
                                hoveredSlot === gi ? "hover" : slotFilled ? "filled" : "empty",
                                {
                                  rounded: "lg",
                                  emptyBg: "subtle",
                                  selectableHint: selected !== null && placed[gi] === null,
                                }
                              )} ${selected !== null && placed[gi] === selected ? "ring-2 ring-black dark:ring-white" : ""}`}
                            >
                              {slotFilled ? config.bank[placed[gi] as number] : ""}
                            </button>
                            {practiceOnlyItemIds.has(s.id) && !sentenceRevealed && (
                              <button
                                type="button"
                                onClick={() => practiceCheck.reveal(s.id, true)}
                                disabled={!!practiceCheck.revealPending[s.id]}
                                aria-label={t("button.showAnswer")}
                                title={t("button.showAnswer")}
                                className={`ml-1 ${BUTTON_REVEAL_ANSWER}`}
                              >
                                <Eye size={14} aria-hidden="true" />
                                {t("button.answerShort")}
                              </button>
                            )}
                          </span>
                        )}
                        {i < blankCount && sentenceRevealed && (
                          <span className="ml-1 text-xs text-amber-700 dark:text-amber-400">
                            {t("answer.correctInlineParen", { value: sentenceRevealed[i] ?? "" })}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </p>
                {isCorrect === true && (
                  <p className="text-xs font-medium text-green-600 dark:text-green-400">{t("status.correct")}</p>
                )}
              </div>
            );
          })}
        </div>

        {(() => {
          // Задача "replace red per-pair lines with collapsible answers
          // panel" — поширено з matching.tsx: окремий червоний рядок +
          // власна пілюля "Відповідь" на кожне речення замінюються ОДНИМ
          // спокійним футером (крапки спроб) + ОДНОЮ панеллю TaskResult/
          // TaskResultGapRows (той самий компонент/стиль, що звичайна
          // вправа, toggleTitle="panel.correctAnswers") під усім списком —
          // лише для речень, що й досі неправильні (stillWrongIds). Рядки
          // будуються з sentenceSegments (публічний шаблон, уже видимий
          // студенту) + practiceCheck.revealed[id] (по пропуску в порядку
          // шаблону, той самий порядок, що reveal API повертає для
          // drag_drop) — той самий принцип, що buildDragDropGapRows вище,
          // лише джерело значення пропуску — revealed, не detail (практика
          // detail не має). Зелений рядок "Правильно" лишається на кожній
          // картці (вище) — картка сама кольором не показує правильність.
          const wrongIds = stillWrongIds(config.sentences.map((s) => s.id), practiceSentenceResults);
          if (wrongIds.length === 0) return null;
          const attempts = maxFailedAttempts(wrongIds, practiceFailedAttempts);
          function revealWrongSentences() {
            for (const id of wrongIds) {
              if (!practiceCheck.revealed[id]) practiceCheck.reveal(id, true);
            }
          }
          const answersLoading = wrongIds.some((id) => practiceCheck.revealPending[id]);
          return (
            <>
              <PracticeAttemptFooter state="failed" failedAttempts={attempts} />
              <TaskResult
                correct={false}
                hideVerdictChip
                toggleTitle={t("panel.correctAnswers")}
                toggleCount={wrongIds.length}
                onOpenChange={(open) => {
                  if (open) revealWrongSentences();
                }}
              >
                {answersLoading ? (
                  <p className="text-sm text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">
                    {t("panel.loadingAnswers")}
                  </p>
                ) : (
                  <TaskResultGapRows
                    rows={wrongIds.map((id, i) => {
                      const si = config.sentences.findIndex((s) => s.id === id);
                      const segs = sentenceSegments[si] ?? [];
                      const revealedWords = practiceCheck.revealed[id] ?? [];
                      const parts: (string | { word: string })[] = [];
                      segs.forEach((seg, bi) => {
                        const isBeforeChip = bi < segs.length - 1;
                        const text = isBeforeChip ? normalizeGapBefore(seg) : seg;
                        if (text) parts.push(text);
                        if (isBeforeChip) parts.push({ word: revealedWords[bi] ?? "" });
                      });
                      return { number: i + 1, parts };
                    })}
                  />
                )}
              </TaskResult>
            </>
          );
        })()}

        {practiceSentencesToSubmit.length > 0 && (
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
              result?.pointsPossible ?? config.sentences.reduce((sum, s) => sum + s.points, 0),
              result?.pointsEarned,
              lang
            ))}
        instructionText={config.instructions ?? DEFAULT_INSTRUCTIONS.drag_drop.instruction}
        subInstructionText={taskTranslationLine({ uk: config.subInstructions, en: config.subInstructionsEn }, lang, {
          uk: DEFAULT_INSTRUCTIONS.drag_drop.subInstruction,
          en: DEFAULT_TRANSLATION_EN.drag_drop,
        })}
        // Задача "Hint legend: restore and keep the bulb explanation
        // visible above the task in all hint exercises" — лампочка-
        // переклад усередині слота (toggleTranslationHint) існувала в коді
        // й раніше, але TaskPanelHeader тут НІКОЛИ не отримував hintText —
        // легенда була відсутня взагалі, не "гасла після перевірки".
        // isPractice-гілка завжди завершується раніше (early return вище),
        // тож тут лишається лише isDelf і реальна наявність хоч одного
        // налаштованого hints[i] у реченнях (як і hintsReducePoints для
        // цього типу, hints.ts).
        hintText={
          isDelf || !config.sentences.some((s) => s.hints?.some((h) => !!h))
            ? null
            : config.hintLegend?.[lang]?.trim() || hintExplanationText("drag_drop", lang)
        }
      />

      {remaining > 0 ? (
        // Спільний липкий трей (.word-pool*, globals.css) — той самий, що
        // image_match (image-match.tsx) і fill_blank вище. На відміну від
        // fill_blank: чипи тут ДРАГОВАНІ (грип зліва), розставлене слово
        // прибирається з пулу (filter за usedBankIndices), як у image_match.
        // Карусель (стрілки/лічильник "A–B з N"/progress-бар, <=640px) —
        // той самий WordPoolCarouselTrack/useWordPoolCarousel, що
        // image-match.tsx (word-pool-carousel.tsx, спільний файл).
        <div className="word-pool" {...bankDropProps()}>
          <div className="word-pool-label-row">
            <span className="word-pool-label">{dragPoolLabel(lang)}</span>
            {/* Пілюлі згруповані своїм flex-рядком (gap 8px) — на мобільному
                (@media max-width:640px, globals.css) ця група переноситься
                під підпис ЦІЛИМ рядком (flex-wrap на .word-pool-label-row),
                якщо не влазить поряд із лічильником-діапазоном, а не
                стискає/виштовхує його — той самий gap 8px лишається і
                всередині групи для самих пілюль. */}
            <span className="word-pool-count-group flex items-center gap-2">
              <span className="word-pool-count" aria-label={carouselLabel ? poolRemainingLabel(lang, remaining) : undefined}>
                {carouselLabel ?? poolRemainingLabel(lang, remaining)}
              </span>
              {intruderCount > 0 && (
                <span className="word-pool-count word-pool-count--intruder">
                  {poolIntruderLabel(lang, intruderCount)}
                </span>
              )}
            </span>
          </div>
          <WordPoolCarouselTrack trackRef={poolTrackRef} carousel={carousel}>
            {config.bank.map((word, bi) =>
              usedBankIndices.has(bi) ? null : (
                <button
                  key={bi}
                  type="button"
                  {...bankDragProps(bi)}
                  onClick={() => clickBank(bi)}
                  disabled={locked}
                  aria-pressed={selected === bi}
                  className={`word-pool-chip ${selected === bi ? "ring-2 ring-black dark:ring-white" : ""}`}
                >
                  <ChipGripIcon />
                  {word}
                </button>
              )
            )}
          </WordPoolCarouselTrack>
          <WordPoolProgress carousel={carousel} />
          {/* Видима на всіх ширинах (globals.css) — як перетягувати пулу,
              поза скролящимся треком, тож не їде разом із чипами; текст
              дотику/миші перемикається лише CSS (.word-pool-hint-touch/
              -mouse), той самий прийом, що .scroll-hint-desktop/-mobile. */}
          <p className="word-pool-hint" aria-hidden="false">
            <span className="word-pool-hint-touch">{t("pool.dragHintGap")}</span>
            <span className="word-pool-hint-mouse">{t("pool.dragHintGapMouse")}</span>
          </p>
        </div>
      ) : (
        <p className="text-xs text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">{t("pool.allWordsPlacedBanner")}</p>
      )}

      <div className={`flex flex-col ${itemsGapClass} pt-3`}>
        {config.sentences.map((s, si) => {
          const segments = sentenceSegments[si];
          const blankCount = blankCounts[si];
          const offset = offsets[si];
          const sentDetail = detail?.sentences.find((d) => d.id === s.id);
          // До перевірки — лише якщо pointsVisible; після — завжди. Бали
          // речення зараховуються, лише якщо ВСІ його пропуски правильні
          // (не по окремому пропуску, як score) — 0/points, а не часткове.
          const sentenceCorrect = sentDetail?.blanks.every((b) => b.isCorrect) ?? false;

          const showTab = !hidePoints && (isDelf || unevenById.get(s.id)) && (pointsVisible || !!sentDetail);
          return (
            <div key={s.id} className={`row-points-tab-wrap ${showTab ? "row-points-tab-wrap--has-tab" : ""}`}>
              {showTab && (
                <RowPointsTab
                  earned={sentDetail ? (sentenceCorrect ? s.points : 0) : undefined}
                  possible={s.points}
                />
              )}
              <div className="drag-drop-row glass-item-card">
              <span className="item-number-badge drag-drop-row-number" aria-label={t("aria.sentence", { n: si + 1 })}>
                {si + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="drag-drop-row-text break-words [overflow-wrap:anywhere]">
                  {segments.map((seg, i) => {
                    const gi = offset + i;
                    const hint = s.hints?.[i];
                    const slotFilled = placed[gi] !== null;
                    const slotStateClass = sentDetail
                      ? sentDetail.blanks[i]?.isCorrect
                        ? "result-border-width border-green-500 bg-green-50 dark:border-[var(--correct-border-dark)] dark:bg-[var(--dark-surface-fill)]"
                        : "result-border-width border-red-500 bg-red-50 dark:border-[var(--wrong-border-dark)] dark:bg-[var(--dark-surface-fill)]"
                      : hoveredSlot === gi
                        ? "drag-drop-slot--dragover"
                        : slotFilled
                          ? "drag-drop-slot--filled"
                          : "drag-drop-slot--empty";
                    // Лампочка рендериться лише за цією самою умовою нижче
                    // (!locked && !slotFilled && hint) — ширший слот
                    // (.drag-drop-slot--has-lamp, globals.css) має
                    // з'являтись і зникати РАЗОМ із самою лампочкою, щоб
                    // текст ніколи не опинявся під коло.
                    const hasLamp = !locked && !slotFilled && !!hint;
                    return (
                      <span key={i}>
                        {frenchNbsp(seg)}
                        {i < blankCount && (
                          <span className="relative inline-block align-middle">
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => clickSlot(gi)}
                              {...slotDragProps(gi)}
                              {...slotDropProps(gi)}
                              aria-pressed={selected !== null && placed[gi] === selected}
                              title={!slotFilled && visibleHints.has(gi) ? hint ?? undefined : undefined}
                              className={`drag-drop-slot ${slotStateClass} ${hasLamp ? "drag-drop-slot--has-lamp" : ""} ${
                                usedBankIndices.size < config.bank.length ? "scroll-mt-16 sm:scroll-mt-[27vh]" : ""
                              } ${selected !== null && placed[gi] === selected ? "ring-2 ring-black dark:ring-white" : ""}`}
                            >
                              {slotFilled ? (
                                <span className="drag-drop-slot-word">{config.bank[placed[gi] as number]}</span>
                              ) : visibleHints.has(gi) && hint ? (
                                <span className="truncate text-[var(--text-muted-hint)] dark:text-[var(--text-muted-caption)]">{hint}</span>
                              ) : (
                                <span className="drag-drop-slot-placeholder">
                                  <span className="drag-drop-slot-placeholder-full">{dragDropSlotPlaceholder(lang)}</span>
                                  <span className="drag-drop-slot-placeholder-short">{dragDropSlotPlaceholderShort(lang)}</span>
                                </span>
                              )}
                            </button>
                            {/* Лампочка ВСЕРЕДИНІ слота (мокап "варіант 1") —
                                той самий принцип, що fill-blank.tsx/
                                table-fill.tsx: зникає повністю (не рендериться),
                                щойно слот заповнений — на відміну від старої
                                поведінки (лампочка лишалась видимою й після
                                розстановки слова). */}
                            {hasLamp && (
                              <HintBulb
                                state={translationHints.has(gi) ? "used" : "available"}
                                label={t("dragdrop.hintTranslation")}
                                onClick={() => toggleTranslationHint(gi)}
                                className="drag-drop-slot-lamp"
                              />
                            )}
                            {sentDetail?.blanks[i]?.hintUsed && <HintUsedBadge />}
                          </span>
                        )}
                        {i < blankCount && !locked && visibleHints.has(gi) && hint && slotFilled && (
                          <span className="text-xs italic text-[var(--text-muted-hint)] dark:text-[var(--text-muted-caption)]" title={hint}>
                            ({hint})
                          </span>
                        )}
                      </span>
                    );
                  })}
                </p>
              </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-3">
        {!result ? (
          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={() => checkConfirm.attemptCheck(unfilledSlots, submitDragDrop)}
              disabled={pending}
              className={`self-start ${BUTTON_CHECK}`}
            >
              {pending ? t("button.checking") : t("button.check")}
            </button>
            {checkConfirm.confirming && (
              <CheckConfirmBar
                unansweredCount={unfilledSlots}
                onConfirm={() => checkConfirm.confirmCheck(submitDragDrop)}
                onCancel={checkConfirm.cancelCheck}
              />
            )}
          </div>
        ) : (
          <TaskResult
            correct={result.correct}
            pointsEarned={result.pointsEarned}
            pointsPossible={result.pointsPossible}
            toggleTitle={t("panel.correctAnswers")}
            toggleCount={detail ? config.sentences.length : undefined}
            hintSummary={{
              hintCount: detail?.sentences.reduce((n, s) => n + s.blanks.filter((b) => b.hintUsed).length, 0) ?? 0,
              reducesPoints: config.hintsReducePoints,
            }}
          >
            {detail && (
              <TaskResultGapRows rows={buildDragDropGapRows(config.sentences, sentenceSegments, detail)} />
            )}
          </TaskResult>
        )}
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </div>
  );
}
