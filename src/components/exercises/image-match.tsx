"use client";

import { useState, useEffect, useRef } from "react";
import type { ImageMatchPublic, ImageMatchDetail, ImageMatchAnswer, GradeResult } from "@/lib/exercises/types";
import { ImageOrPlaceholder } from "@/components/image-or-placeholder";
import { ImageLightbox } from "./image-lightbox";
import { useExerciseCheck } from "./use-exercise-check";
import { usePracticeCheck } from "./use-practice-check";
import { useTilePlacement } from "./use-tile-placement";
import { slotClass } from "./tile-styles";
import { useWordPoolCarousel, poolCarouselLabel, WordPoolCarouselTrack, WordPoolProgress } from "./word-pool-carousel";
import { DEFAULT_INSTRUCTIONS, DEFAULT_TRANSLATION_EN, taskTranslationLine } from "@/lib/exercises/default-instructions";
import { TaskPanelHeader } from "./task-panel-header";
import { BlockTabs } from "./block-navigation";
import { ANSWER_CHIP_BASE, ANSWER_CHIP_DEFAULT } from "./answer-card-style";
import { BUTTON_CHECK } from "@/lib/button-styles";
import { stillWrongIds, maxFailedAttempts, prunePracticeResults } from "@/lib/exercises/error-review";
import { PracticeAttemptFooter } from "./practice-attempt-footer";
import { EXERCISE_STACK } from "@/lib/spacing";
import { TaskResult, TaskResultImageWordRows } from "./task-result";
import { headerPointsState } from "@/lib/exercises/header-points";
import { useCheckConfirm, CheckConfirmBar } from "./check-confirm";
import { dragPoolLabel, poolRemainingLabel } from "@/lib/exercises/default-task-labels";
import { useT } from "@/lib/i18n/context";

// Плитки toggle-картки "Правильні відповіді" — мініатюра + номер +
// правильне слово (п.5 задачі "варіант 1").
function buildImageMatchRows(
  detail: ImageMatchDetail
): { number: number; imageUrl: string; word: string }[] {
  return detail.items.map((it, i) => ({ number: i + 1, imageUrl: it.imageUrl, word: it.correctName }));
}

// 6-крапковий "грип" зліва на чипі пулу (мокап "варіант 1") — суто
// декоративна підказка "можна тягнути", прибирається на мобільній липкій
// смужці (.image-match-chip-grip, display:none у @media max-width:767px,
// globals.css), бо спец мокапу "варіант 5" там її не передбачає.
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
// принцип, що DragDropPracticeProps: config тут УЖЕ звужений сервером
// (page.tsx: sanitizeImageMatchForPractice) до рівно items review.
// remainingItemIds і до назв банку, потрібних САМЕ цим картинкам.
export type ImageMatchPracticeProps = {
  onlyItemIds: string[];
  failedAttempts: Record<string, number>;
};

export function ImageMatchExercise({
  taskId,
  config: configProp,
  plaqueText,
  onResult,
  hidePoints,
  practice,
}: {
  taskId: string;
  config: ImageMatchPublic;
  plaqueText?: string;
  pointsVisible: boolean;
  onResult?: (result: GradeResult) => void;
  hidePoints?: boolean;
  practice?: ImageMatchPracticeProps;
}) {
  // Задача "stay until next open" — той самий принцип, що drag-drop.tsx:
  // config.items/config.bank тут УЖЕ звужені СЕРВЕРОМ до review.
  // remainingItemIds на кожен рендер, тож заморожуємо на монтуванні, щоб
  // щойно виправлена картинка не випадала з config одразу на
  // router.refresh() (і щоб useTilePlacement(config.items.length, ...)
  // нижче, розрахований лише ОДИН раз на монтуванні, не розійшовся з
  // живим, що міг би коротшати, config.items.length).
  const [frozenPracticeConfig] = useState<ImageMatchPublic>(() => configProp);
  const config = practice ? frozenPracticeConfig : configProp;
  const { t, lang } = useT();
  const { submit, pending, result, error } = useExerciseCheck(taskId);
  const detail = result?.detail as ImageMatchDetail | undefined;
  const locked = !!result;
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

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
  } = useTilePlacement(config.items.length, locked);
  const checkConfirm = useCheckConfirm();
  const unplacedCount = placed.filter((p) => p === null).length;
  const remaining = config.bank.length - usedBankIndices.size;
  const poolTrackRef = useRef<HTMLDivElement>(null);
  const carousel = useWordPoolCarousel(poolTrackRef, remaining);
  const carouselLabel = poolCarouselLabel(t, carousel, remaining);
  function submitImageMatch() {
    submit(
      config.items.map((item, i) => ({
        itemId: item.id,
        name: placed[i] !== null ? config.bank[placed[i] as number] : "",
      }))
    );
  }

  // ==== Гілка практики (onlyItemIds) — незалежна від result/locked вище,
  // той самий принцип, що drag-drop.tsx: той самий useTilePlacement
  // (config.items.length уже звужений сервером до практики), без per-item
  // кольорів (practice/check повертає лише isCorrect на item, а не повний
  // detail) — той самий компроміс, що letter-rearrangement.tsx.
  const isPractice = !!practice;
  // Задача "cabinet image_match slot gap and placeholder" (owner report) —
  // plaqueText передає ЛИШЕ сцена-вигляд кабінету (error-review-block.tsx,
  // коментар там-таки), не власний інлайн-блок помилок сторінки сцени,
  // тож це єдиний надійний сигнал "це кабінет", без нового пропу. Звужує
  // фікс (gap картки + плейсхолдер у порожньому слоті) лише на кабінет —
  // інлайн-практика сторінки сцени лишається байтово тією ж, що й була.
  const isCabinetPractice = isPractice && !!plaqueText;
  const practiceCheck = usePracticeCheck(taskId);
  const [practiceItemResults, setPracticeItemResults] = useState<Record<string, boolean>>({});
  const [practiceFailedAttempts, setPracticeFailedAttempts] = useState<Record<string, number>>(
    practice?.failedAttempts ?? {}
  );
  const onlyItemIdsKey = practice?.onlyItemIds.join(",") ?? "";
  const [prevOnlyItemIdsKey, setPrevOnlyItemIdsKey] = useState(onlyItemIdsKey);
  if (isPractice && onlyItemIdsKey !== prevOnlyItemIdsKey) {
    setPrevOnlyItemIdsKey(onlyItemIdsKey);
    setPracticeItemResults((prev) =>
      prunePracticeResults(prev, practice!.onlyItemIds, config.items.map((item) => item.id))
    );
  }

  // Задача "stay until next open", п.4 — submit/кнопка стосуються лише
  // ще не "corrected-here" картинок.
  const practiceItemsToSubmit = config.items.filter((item) => practiceItemResults[item.id] !== true);

  async function submitPractice() {
    const itemIds = practiceItemsToSubmit.map((item) => item.id);
    const answer: ImageMatchAnswer = practiceItemsToSubmit.map((item) => {
      const i = config.items.findIndex((x) => x.id === item.id);
      return { itemId: item.id, name: placed[i] !== null ? config.bank[placed[i] as number] : "" };
    });
    const r = await practiceCheck.check(itemIds, answer);
    if (!r) return;
    setPracticeItemResults((prev) => {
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
        {/* Той самий .word-pool, що сценарна гілка нижче (мокап "варіант 1"/
            "варіант 5" на мобільному) — практика раніше малювала свій
            спрощений stickyPoolClass-трей без підпису/лічильника/каруселі/
            грипа/підказки (задача "pool parity practice/scene"), тепер
            лишилось рівно ОДНЕ місце розмітки пулу на весь компонент.
            remaining/carousel/carouselLabel рахуються вище (до цієї гілки)
            з того самого config.bank, що тут уже звужений сервером до
            практики, тож лічильник показує саме стан практики. */}
        {remaining > 0 ? (
          <div className="word-pool" {...bankDropProps()}>
            <div className="word-pool-label-row">
              <span className="word-pool-label">{dragPoolLabel(lang)}</span>
              <span className="word-pool-count" aria-label={carouselLabel ? poolRemainingLabel(lang, remaining) : undefined}>
                {carouselLabel ?? poolRemainingLabel(lang, remaining)}
              </span>
            </div>
            <WordPoolCarouselTrack trackRef={poolTrackRef} carousel={carousel}>
              {config.bank.map((name, bi) =>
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
                    {name}
                  </button>
                )
              )}
            </WordPoolCarouselTrack>
            <WordPoolProgress carousel={carousel} />
            <p className="word-pool-hint" aria-hidden="false">
              <span className="word-pool-hint-touch">{t("pool.dragHintImage")}</span>
              <span className="word-pool-hint-mouse">{t("pool.dragHintImageMouse")}</span>
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">{t("pool.allWordsPlacedBanner")}</p>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {config.items.map((item, i) => {
            const isCorrect = practiceItemResults[item.id];
            return (
              <div
                key={item.id}
                className={`flex flex-col items-center ${isCabinetPractice ? "gap-2" : "gap-1"} ${ANSWER_CHIP_BASE} ${ANSWER_CHIP_DEFAULT}`}
              >
                <button
                  type="button"
                  onClick={() => setLightboxSrc(item.imageUrl)}
                  aria-label={t("button.showFullImageAria")}
                  className="w-full cursor-zoom-in"
                >
                  <ImageOrPlaceholder src={item.imageUrl} alt="" className="h-24 w-full rounded-md object-cover" useFocus />
                </button>
                <button
                  type="button"
                  onClick={() => clickSlot(i)}
                  {...slotDragProps(i)}
                  {...slotDropProps(i)}
                  aria-pressed={selected !== null && placed[i] === selected}
                  className={`flex min-h-11 w-full select-none items-center justify-center break-words px-2 py-1.5 text-center text-base sm:min-h-12 ${slotClass(
                    hoveredSlot === i ? "hover" : placed[i] !== null ? "filled" : "empty",
                    { rounded: "lg", emptyBg: "subtle", selectableHint: selected !== null && placed[i] === null }
                  )} ${selected !== null && placed[i] === selected ? "ring-2 ring-black dark:ring-white" : ""}`}
                >
                  {placed[i] !== null ? (
                    config.bank[placed[i] as number]
                  ) : isCabinetPractice ? (
                    <span className="image-match-slot-placeholder">
                      <span className="image-match-slot-placeholder-full">{t("placeholder.dragWordFull")}</span>
                      <span className="image-match-slot-placeholder-short">{t("placeholder.dragWordShort")}</span>
                    </span>
                  ) : (
                    ""
                  )}
                </button>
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
          // власна пілюля "Відповідь" на кожну картинку замінюються ОДНИМ
          // спокійним футером (крапки спроб) + ОДНОЮ панеллю TaskResult/
          // TaskResultImageWordRows (той самий компонент/стиль, що звичайна
          // вправа, toggleTitle="panel.correctAnswers") — лише для
          // елементів, що й досі неправильні (stillWrongIds). imageUrl —
          // публічний config.items (студент і так уже бачить картинку),
          // лише назва береться з practiceCheck.revealed[id] (reveal API
          // для image_match повертає [item.name]). Зелений рядок
          // "Правильно" лишається на кожній картці (вище).
          const wrongIds = stillWrongIds(config.items.map((it) => it.id), practiceItemResults);
          if (wrongIds.length === 0) return null;
          const attempts = maxFailedAttempts(wrongIds, practiceFailedAttempts);
          function revealWrongItems() {
            for (const id of wrongIds) {
              if (!practiceCheck.revealed[id]) practiceCheck.reveal(id, true);
            }
          }
          const answersLoading = wrongIds.some((id) => practiceCheck.revealPending[id]);
          const itemById = new Map(config.items.map((it) => [it.id, it]));
          return (
            <>
              <PracticeAttemptFooter state="failed" failedAttempts={attempts} />
              <TaskResult
                correct={false}
                hideVerdictChip
                toggleTitle={t("panel.correctAnswers")}
                toggleCount={wrongIds.length}
                onOpenChange={(open) => {
                  if (open) revealWrongItems();
                }}
              >
                {answersLoading ? (
                  <p className="text-sm text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">
                    {t("panel.loadingAnswers")}
                  </p>
                ) : (
                  <TaskResultImageWordRows
                    rows={wrongIds.map((id, i) => ({
                      number: i + 1,
                      imageUrl: itemById.get(id)?.imageUrl ?? "",
                      word: (practiceCheck.revealed[id] ?? [])[0] ?? "",
                    }))}
                  />
                )}
              </TaskResult>
            </>
          );
        })()}

        {practiceItemsToSubmit.length > 0 && (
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

        {lightboxSrc && <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />}
      </div>
    );
  }

  const totalPoints = config.items.reduce((sum, item) => sum + item.points, 0);

  return (
    <div className={EXERCISE_STACK}>
      <BlockTabs plaqueText={plaqueText} />
      <TaskPanelHeader
        {...(hidePoints ? {} : headerPointsState(totalPoints, result ? result.pointsEarned : undefined, lang))}
        instructionText={config.instructions ?? DEFAULT_INSTRUCTIONS.image_match.instruction}
        subInstructionText={taskTranslationLine({ uk: config.subInstructions, en: config.subInstructionsEn }, lang, {
          uk: DEFAULT_INSTRUCTIONS.image_match.subInstruction,
          en: DEFAULT_TRANSLATION_EN.image_match,
        })}
      />

      {remaining > 0 ? (
        // .image-match-pool — ОДИН контейнер для трея (десктоп, мокап
        // "варіант 1") і липкої горизонтальної смужки (<768px, "варіант
        // 5") — різниця лише в CSS (@media max-width:767px, globals.css),
        // не в розмітці. Розкладені слова прибираються з пулу насправді
        // (filter за usedBankIndices), не лишаються притемненими.
        <div className="word-pool" {...bankDropProps()}>
          <div className="word-pool-label-row">
            <span className="word-pool-label">{dragPoolLabel(lang)}</span>
            <span className="word-pool-count" aria-label={carouselLabel ? poolRemainingLabel(lang, remaining) : undefined}>
              {carouselLabel ?? poolRemainingLabel(lang, remaining)}
            </span>
          </div>
          <WordPoolCarouselTrack trackRef={poolTrackRef} carousel={carousel}>
            {config.bank.map((name, bi) =>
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
                  {name}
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
            <span className="word-pool-hint-touch">{t("pool.dragHintImage")}</span>
            <span className="word-pool-hint-mouse">{t("pool.dragHintImageMouse")}</span>
          </p>
        </div>
      ) : (
        <p className="text-xs text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">{t("pool.allWordsPlacedBanner")}</p>
      )}

      <div className="image-match-cards">
        {config.items.map((item, i) => {
          const itemDetail = detail?.items[i];
          const slotState = itemDetail
            ? itemDetail.isCorrect
              ? "correct"
              : "incorrect"
            : hoveredSlot === i
              ? "dragover"
              : placed[i] !== null
                ? "filled"
                : "empty";
          const slotStateClass =
            slotState === "correct"
              ? "result-border-width border-green-500 bg-green-50 dark:border-[var(--correct-border-dark)] dark:bg-[var(--dark-surface-fill)]"
              : slotState === "incorrect"
                ? "result-border-width border-red-500 bg-red-50 dark:border-[var(--wrong-border-dark)] dark:bg-[var(--dark-surface-fill)]"
                : slotState === "dragover"
                  ? "image-match-slot--dragover"
                  : slotState === "filled"
                    ? "image-match-slot--filled"
                    : "image-match-slot--empty";
          return (
            <div key={item.id} className="image-match-card glass-item-card">
              <div className="image-match-card-image-wrap">
                <button
                  type="button"
                  onClick={() => setLightboxSrc(item.imageUrl)}
                  aria-label={t("button.showFullImageAria")}
                  className="block w-full cursor-zoom-in"
                >
                  <ImageOrPlaceholder
                    src={item.imageUrl}
                    alt=""
                    className="image-match-card-image"
                    useFocus
                  />
                </button>
                <span className="item-number-badge image-match-card-badge" aria-label={t("aria.card", { n: i + 1 })}>
                  {i + 1}
                </span>
              </div>
              <button
                type="button"
                disabled={locked}
                onClick={() => clickSlot(i)}
                {...slotDragProps(i)}
                {...slotDropProps(i)}
                aria-pressed={selected !== null && placed[i] === selected}
                className={`image-match-slot ${slotStateClass} ${
                  selected !== null && placed[i] === selected ? "ring-2 ring-black dark:ring-white" : ""
                }`}
              >
                {placed[i] !== null ? (
                  <span className="image-match-slot-word">{config.bank[placed[i] as number]}</span>
                ) : (
                  <span className="image-match-slot-placeholder">
                    <span className="image-match-slot-placeholder-full">{t("placeholder.dragWordFull")}</span>
                    <span className="image-match-slot-placeholder-short">{t("placeholder.dragWordShort")}</span>
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-3">
        {!result ? (
          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={() => checkConfirm.attemptCheck(unplacedCount, submitImageMatch)}
              disabled={pending}
              className={`self-start ${BUTTON_CHECK}`}
            >
              {pending ? t("button.checking") : t("button.check")}
            </button>
            {checkConfirm.confirming && (
              <CheckConfirmBar
                unansweredCount={unplacedCount}
                onConfirm={() => checkConfirm.confirmCheck(submitImageMatch)}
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
            toggleCount={detail ? detail.items.length : undefined}
          >
            {detail && <TaskResultImageWordRows rows={buildImageMatchRows(detail)} />}
          </TaskResult>
        )}
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>

      {lightboxSrc && <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />}
    </div>
  );
}
