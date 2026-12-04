"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Check, List, XCircle, Contrast, CheckCircle2 } from "lucide-react";
import { frenchNbsp } from "@/lib/text/french-typography";
import { BUTTON_CHECK } from "@/lib/button-styles";
import { TaskTypeIconBadge } from "@/lib/exercises/task-type-icon-badge";
import { useT } from "@/lib/i18n/context";
import { plural } from "@/lib/i18n/plural";
import { pluralizeExercisesNominative } from "@/lib/pluralize-exercises";
import {
  isWholePracticeTaskType,
  deriveMistakesChips,
  isAllChipActive,
  shouldRenderWrapperHeader,
} from "@/lib/exercises/error-review";
import type { ReviewMode, ErrorReviewStatus } from "@/lib/exercises/error-review";
import { useReportMistakesActiveExercise } from "@/lib/cabinet/mistakes-active-exercise";
import { GlassBlock } from "@/components/glass-block";
import { TaskMedia } from "@/components/task-media";
import { EXERCISE_STACK } from "@/lib/spacing";
import { TaskPanelHeader } from "./task-panel-header";
import { BlockTabs } from "./block-navigation";
import { DEFAULT_INSTRUCTIONS, DEFAULT_TRANSLATION_EN, taskTranslationLine } from "@/lib/exercises/default-instructions";
import type { TaskTypeKey } from "@/lib/exercises/default-task-labels";
import { MultipleChoiceExercise } from "./multiple-choice";
import { FillBlankExercise } from "./fill-blank";
import { TrueFalseExercise } from "./true-false";
import { WordChoiceExercise } from "./word-choice";
import { LetterGapsExercise } from "./letter-gaps";
import { LetterRearrangementExercise } from "./letter-rearrangement";
import { MatchingExercise } from "./matching";
import { TableFillExercise } from "./table-fill";
import { DragDropExercise } from "./drag-drop";
import { ImageMatchExercise } from "./image-match";
import { ListeningExercise } from "./listening";
import { ReorderExercise } from "./reorder";
import { ChronologicalOrderExercise } from "./chronological-order";
import { SortColumnsExercise } from "./sort-columns";
import { CheckboxGridExercise } from "./checkbox-grid";
import { OpenAnswerCheckExercise } from "./open-answer-check";
import type {
  MultipleChoicePublic,
  FillBlankPublic,
  TrueFalsePublic,
  WordChoicePublic,
  LetterGapsPublic,
  LetterRearrangementPublic,
  MatchingPublic,
  TableFillPublic,
  DragDropPublic,
  ImageMatchPublic,
  ListeningPublic,
  ReorderPublic,
  ChronologicalOrderPublic,
  SortColumnsPublic,
  CheckboxGridPublic,
  OpenAnswerPublic,
} from "@/lib/exercises/types";

// Три порожні стани (пілот, частина 2) — розрізняються за тим, чи студент
// уже щось здавав у сцені взагалі (attemptedGradableCount, page.tsx) і чи
// все здане без жодної помилки.
export type ErrorReviewEmptyState = "not_attempted" | "no_errors" | "all_perfect";

const EMPTY_STATE_TEXT: Record<ErrorReviewEmptyState, string> = {
  not_attempted: "Faites d'abord les exercices de cette scène.",
  no_errors: "Aucune erreur pour le moment.",
  all_perfect: "Aucune erreur, excellent travail !",
};

export type ErrorReviewEntryData = {
  taskId: string;
  title: string;
  // Назва картки — та сама, що на плашці типу над вправою (GlassBlock,
  // getTaskBarText): дефолтна французька назва типу або ручний cardTitle
  // вчительки, рахується на сервері з НЕсанітизованого config (cardTitle не
  // проходить sanitizeConfigForStudent), а не з entry.config нижче.
  displayTitle: string;
  taskType: string;
  mode: ReviewMode;
  status: ErrorReviewStatus;
  total: number;
  remainingItemIds: string[];
  failedAttempts: Record<string, number>;
  // whole-режим — короткий підсумок через summarizeMistake (React.ReactNode,
  // уже відрендерений на сервері); items-режим — null, короткий опис тут
  // береться з total/remainingItemIds, не з summarizeMistake (інакше
  // правильна відповідь просочилась би в опис ДО розкриття, summarize-
  // mistake.tsx для fill_blank/multiple_choice показує саме correctAnswers).
  summary: React.ReactNode;
  // Санітизований config (sanitizeConfigForStudent) — лише для mode==="items"
  // (multiple_choice/fill_blank), потрібен інлайн-практиці нижче.
  config: Record<string, unknown> | null;
  // task.audio_url (сирий, не з config — той самий окремий стовпець, що
  // сторінка сцени передає в TaskMedia поряд із вправою, задача "audio
  // player missing in error review"). null, якщо в задачі нема аудіо.
  // Картинка (task.image_url) сюди НЕ додана — лише аудіо-плеєр був
  // пропущений, задача просить не чіпати решту.
  audioUrl: string | null;
};

// uk: three-way mod10/mod100 (pluralizePoints-подібне правило); fr/en —
// one/other через Intl.PluralRules (plural() helper).
function pluralizeMistakes(lang: "uk" | "fr" | "en", n: number): string {
  if (lang === "uk") {
    const abs = Math.abs(n);
    const mod10 = abs % 10;
    const mod100 = abs % 100;
    if (mod10 === 1 && mod100 !== 11) return "помилка";
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "помилки";
    return "помилок";
  }
  return plural(lang, n, lang === "fr" ? { one: "erreur", other: "erreurs" } : { one: "error", other: "errors" });
}

// Чипи-перемикач вправ (редизайн навігації, мистейки-сторінка) — активний
// чип показує "N · назва", обрізану приблизно до 14 символів, щоб довга
// назва типу не розтягувала рядок чипів; повна назва лишається в
// title/aria-label чипа (never truncated there).
function truncateChipLabel(text: string, max = 14): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

// Задача "variant C: neutral pill with a colored icon" (owner report:
// старий суцільно-кольоровий пілюля-фон у темній темі зливався з рядком) —
// ОДНА нейтральна форма пілюлі для всіх трьох статусів (однаковий
// --status-pill-bg/--border/--text, globals.css), статус читається з
// ТЕКСТУ (уже каже статус) і З ФОРМИ іконки (X-у-колі/половина
// кола/галочка-в-колі) — колір іконки лише підсилює, ніколи не єдиний
// носій інформації (requirement 7). Lucide — та сама бібліотека, що Check/
// List вище: Contrast — єдина в наборі іконка, що вже саме цей вигляд
// "коло, розділене навпіл" (коло-рамка + внутрішня напів-дуга, обидві БЕЗ
// заливки — stroke style, не filled, те, що просив дизайн), найближчий
// наявний еквівалент "half-filled circle", жодної такої іконки з такою
// назвою в lucide немає.
const STATUS_PILL_ICON: Record<ErrorReviewStatus, typeof XCircle> = {
  not_started: XCircle,
  partial: Contrast,
  done: CheckCircle2,
};
const STATUS_PILL_ICON_CLASS: Record<ErrorReviewStatus, string> = {
  not_started: "error-review-status-pill-icon--wrong",
  partial: "error-review-status-pill-icon--partial",
  done: "error-review-status-pill-icon--done",
};
const STATUS_PILL_KEY: Record<ErrorReviewStatus, "errReview.notFixed" | "errReview.partiallyFixed" | "errReview.fixed"> = {
  not_started: "errReview.notFixed",
  partial: "errReview.partiallyFixed",
  done: "errReview.fixed",
};

function StatusPill({ status }: { status: ErrorReviewStatus }) {
  const { t } = useT();
  const Icon = STATUS_PILL_ICON[status];
  return (
    <span className="error-review-status-pill shrink-0">
      {/* aria-hidden — текст нижче вже сам каже статус (requirement 7),
          іконка лише ілюстрація, колір ніколи не єдиний носій інформації
          (форма теж різна на кожен статус). */}
      <Icon size={15} strokeWidth={2} aria-hidden="true" className={STATUS_PILL_ICON_CLASS[status]} />
      {t(STATUS_PILL_KEY[status])}
    </span>
  );
}

// Три прапорці, що й картка (ErrorReviewCard), і сцена-вигляд відкритої
// задачі (ErrorReviewOpenedTask нижче) рахують ОДНАКОВО з entry — єдине
// місце цієї логіки, щоб обидва рендери не розійшлись.
function errorReviewFlags(entry: ErrorReviewEntryData) {
  const isItems = entry.mode === "items";
  const isWhole = entry.mode === "whole" && isWholePracticeTaskType(entry.taskType);
  const isInteractive = isItems || isWhole;
  const isDone = isInteractive && entry.status === "done";
  return { isItems, isWhole, isInteractive, isDone, remaining: entry.remainingItemIds.length };
}

// Типи, що в сцена-вигляді (openMode="scene") отримують справжні блоки
// (плашка+заголовок+BlockTabs+BlockNavigation, той самий поріг/chunk, що
// звичайна вправа сцени) — крок 4. Решта практико-підтримуваних типів тут
// НЕ зачіпаються (лишаються пласким списком, лише з плашкою/заголовком
// від кроку 3) — наступні кроки.
const SCENE_BLOCKABLE_TASK_TYPES = new Set([
  "letter_rearrangement",
  "letter_gaps",
  "matching",
  "table_fill",
]);

// Сама вправа режиму практики (перероблка лише неправильних елементів/
// цілого завдання, той самий компонент, що сцена) — єдине місце цього
// перемикача за типом, спільне для інлайн-розгортання картки
// (ErrorReviewCard) і сцена-вигляду відкритої задачі (ErrorReviewOpenedTask).
// plaqueText — лише сцена-вигляд передає (getTaskBarText-назва, та сама,
// що плашка на сторінці сцени): кожен з 15 компонентів нижче вже приймає
// цей пропс і сам малює BlockTabs/плашку як ПЕРШИЙ елемент свого дерева
// (той самий механізм, що ExerciseCard/сторінка сцени), тож інлайн-виклик
// (plaqueText не передано) лишається БЕЗ жодної плашки, як і раніше.
//
// snapshotIds — лише сцена-вигляд передає (ErrorReviewBlock, ЗАМОРОЖЕНИЙ
// знімок помилок на момент відкриття задачі, крок 4) — для 4 chunk-based
// типів (SCENE_BLOCKABLE_TASK_TYPES) замінює ЖИВИЙ entry.remainingItemIds
// на цей знімок (стабільне членство блоку на всю сесію) і додає `scene`
// (correctedItemIds — підмножина знімку, вже виправлена ПІСЛЯ нього,
// показується "вирішеною" в своєму блоці замість зникнення). Інші 11
// типів і далі отримують live entry.remainingItemIds без змін — наступні
// кроки.
function ErrorReviewPractice({
  entry,
  plaqueText,
  snapshotIds,
}: {
  entry: ErrorReviewEntryData;
  plaqueText?: string;
  snapshotIds?: string[];
}) {
  const { t, lang } = useT();
  if (!entry.config) return null;
  const isSceneBlockable = !!snapshotIds && SCENE_BLOCKABLE_TASK_TYPES.has(entry.taskType);
  const onlyItemIds = isSceneBlockable ? snapshotIds! : entry.remainingItemIds;
  // Задача "stay until next open" — "corrected-here" (елемент, виправлений
  // САМЕ цим компонентом/вікном) тепер визначає сам компонент типу зі
  // своїх ЛОКАЛЬНИХ practiceResults/practiceResultByLeft (ніколи з того,
  // що зникло з серверного remainingItemIds — це могло статись і в ІНШОМУ
  // вікні, requirement 3), тож тут більше не потрібно рахувати
  // "вирішене" заднім числом — лише дати компоненту ЖИВИЙ
  // remainingItemIds, окремо від onlyItemIds вище (для SCENE_BLOCKABLE
  // типів у сцена-вигляді onlyItemIds — заморожений повний знімок завдання
  // для чанкування блоків, НЕ live-набір; для решти (флет-режим чи 7
  // "живих" типів) обидва однакові).
  const liveRemainingItemIds = entry.remainingItemIds;
  // Рядок інструкції (FR-жирна/UK-сіра, слайш, роздільник — той самий
  // TaskPanelHeader, що сторінка сцени) — для типів, чия ВЛАСНА гілка тут
  // (switch нижче) НЕ рендерить TaskPanelHeader сама. ОКРЕМО від
  // isSceneBlockable вище (та стабільне членство блоку/scene-пропс,
  // лише для 4 chunk-based типів) — рішення "малювати ЧИ НІ" тепер іде
  // через shouldRenderWrapperHeader (error-review.ts, задача "duplicate
  // instruction header"): fill_blank/sort_columns/checkbox_grid/
  // chronological_order малюють свій заголовок завжди (ОДИН return на
  // весь компонент, TaskPanelHeader/.task-panel-header поза isPractice),
  // тож обгортка НІКОЛИ не додає свій цим чотирьом, у жодному flow —
  // раніше додавала, звідси й дубль рядка інструкції. Решта 4 (той самий
  // SCENE_BLOCKABLE_TASK_TYPES-набір) — лише у flat, 7 інших — завжди.
  const flow: "flat" | "scene" = snapshotIds ? "scene" : "flat";
  const showWrapperHeader = shouldRenderWrapperHeader(entry.taskType, flow);
  const renderExercise = () => {
  switch (entry.taskType) {
    case "multiple_choice":
      return (
        <MultipleChoiceExercise
          taskId={entry.taskId}
          config={entry.config as unknown as MultipleChoicePublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds: entry.remainingItemIds, failedAttempts: entry.failedAttempts }}
        />
      );
    case "fill_blank":
      return (
        <FillBlankExercise
          taskId={entry.taskId}
          config={entry.config as unknown as FillBlankPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds: entry.remainingItemIds, failedAttempts: entry.failedAttempts }}
        />
      );
    case "true_false":
      return (
        <TrueFalseExercise
          taskId={entry.taskId}
          config={entry.config as unknown as TrueFalsePublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds: entry.remainingItemIds, failedAttempts: entry.failedAttempts }}
        />
      );
    case "word_choice":
      return (
        <WordChoiceExercise
          taskId={entry.taskId}
          config={entry.config as unknown as WordChoicePublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds: entry.remainingItemIds, failedAttempts: entry.failedAttempts }}
        />
      );
    case "letter_gaps":
      return (
        <LetterGapsExercise
          taskId={entry.taskId}
          config={entry.config as unknown as LetterGapsPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds, failedAttempts: entry.failedAttempts, liveRemainingItemIds }}
        />
      );
    case "letter_rearrangement":
      return (
        <LetterRearrangementExercise
          taskId={entry.taskId}
          config={entry.config as unknown as LetterRearrangementPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds, failedAttempts: entry.failedAttempts, liveRemainingItemIds }}
        />
      );
    case "matching":
      return (
        <MatchingExercise
          taskId={entry.taskId}
          config={entry.config as unknown as MatchingPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds, failedAttempts: entry.failedAttempts, liveRemainingItemIds }}
        />
      );
    case "table_fill":
      return (
        <TableFillExercise
          taskId={entry.taskId}
          config={entry.config as unknown as TableFillPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds, failedAttempts: entry.failedAttempts, liveRemainingItemIds }}
        />
      );
    case "drag_drop":
      return (
        <DragDropExercise
          taskId={entry.taskId}
          config={entry.config as unknown as DragDropPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds: entry.remainingItemIds, failedAttempts: entry.failedAttempts }}
        />
      );
    case "image_match":
      return (
        <ImageMatchExercise
          taskId={entry.taskId}
          config={entry.config as unknown as ImageMatchPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds: entry.remainingItemIds, failedAttempts: entry.failedAttempts }}
        />
      );
    case "listening":
      return (
        <ListeningExercise
          taskId={entry.taskId}
          config={entry.config as unknown as ListeningPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds: entry.remainingItemIds, failedAttempts: entry.failedAttempts }}
        />
      );
    case "open_answer":
      return (
        <OpenAnswerCheckExercise
          taskId={entry.taskId}
          config={entry.config as unknown as OpenAnswerPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ onlyItemIds: entry.remainingItemIds, failedAttempts: entry.failedAttempts }}
        />
      );
    case "reorder":
      return (
        <ReorderExercise
          taskId={entry.taskId}
          config={entry.config as unknown as ReorderPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ whole: true, failedAttempts: entry.failedAttempts }}
        />
      );
    case "chronological_order":
      return (
        <ChronologicalOrderExercise
          taskId={entry.taskId}
          config={entry.config as unknown as ChronologicalOrderPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ whole: true, failedAttempts: entry.failedAttempts }}
        />
      );
    case "sort_columns":
      return (
        <SortColumnsExercise
          taskId={entry.taskId}
          config={entry.config as unknown as SortColumnsPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ whole: true, failedAttempts: entry.failedAttempts }}
        />
      );
    case "checkbox_grid":
      return (
        <CheckboxGridExercise
          taskId={entry.taskId}
          config={entry.config as unknown as CheckboxGridPublic}
          pointsVisible={false}
          hidePoints
          plaqueText={plaqueText}
          practice={{ whole: true, failedAttempts: entry.failedAttempts }}
        />
      );
    default:
      return null;
  }
  };

  const exerciseNode = renderExercise();
  // Задача "audio player missing in error review" — той самий компонент,
  // що сторінка сцени (task-media.tsx), і в тому самому місці відносно
  // вправи: ПЕРЕД вправою/її заголовком, а не всередині жодного з 15
  // компонентів (сторінка сцени теж рендерить TaskMedia як сиблінга ПЕРЕД
  // ExerciseCard, не всередині нього) — єдине місце цього рендеру для
  // обох режимів error review (інлайн-картка сцени і /cabinet/mistakes/
  // [sceneId]), бо обидва проходять через ErrorReviewPractice.
  // imageUrl завжди null тут — задача лише про аудіо-плеєр, картинку
  // error review ніколи не показував і це не змінюється.
  const mediaNode = entry.audioUrl ? <TaskMedia imageUrl={null} audioUrl={entry.audioUrl} /> : null;
  // Власний заголовок типу вже є (shouldRenderWrapperHeader, вище) —
  // не додаємо другий.
  if (!showWrapperHeader)
    return (
      <>
        {mediaNode}
        {exerciseNode}
      </>
    );

  const instructionDefaults = DEFAULT_INSTRUCTIONS[entry.taskType];
  const configForHeader = entry.config as {
    instructions?: string;
    subInstructions?: string;
    subInstructionsEn?: string;
  };
  // Обгортка EXERCISE_STACK (не голий Fragment) — задача "matching board
  // touches the header": TaskPanelHeader's margin-bottom:-8px (globals.css)
  // лише ГАСИТЬ частину gap БАТЬКІВСЬКОГО flex-контейнера (24px десктоп/
  // 16px мобільний), щоб лишити рівно ~16px — без спільного flex-батька з
  // exerciseNode (голий Fragment раніше) тут НІЯКОГО gap не було взагалі,
  // і -8px просто тягнув вправу ВГОРУ, під роздільник. exerciseNode і
  // далі має власний внутрішній EXERCISE_STACK (вкладений flex-контейнер,
  // не той самий) — цей зовнішній рівень зачіпає лише відстань заголовок↔
  // exerciseNode, внутрішня розкладка самої вправи незмінна.
  //
  // Задача "every opened exercise must show the plaque" — 7 типів
  // (multiple_choice/true_false/word_choice/drag_drop/image_match/
  // listening/reorder) не в жодному Set (error-review.ts), тож
  // showWrapperHeader тут ЗАВЖДИ true (в обох flow) — їхня ВЛАСНА
  // практична гілка (if (isPractice) return (...)) ніколи не малює
  // BlockTabs сама (на відміну від реальної вправи нижче, тим самим
  // компонентом), тож плашка була відсутня взагалі в "Робота над
  // помилками" для цих 7 типів. Додавати BlockTabs УСЕРЕДИНІ exerciseNode
  // (у самому компоненті вправи) НЕ підходить: .task-header-strip-anchor
  // (globals.css) рахує свій від'ємний margin відносно верхнього краю
  // .glass-block-panel і МУСИТЬ бути ПЕРШОЮ дитиною контенту панелі —
  // TaskPanelHeader нижче вже є попереднім сиблінгом exerciseNode у цій
  // самій обгортці, тож анкор усередині exerciseNode був би НЕ першим.
  // BlockTabs тут, ПЕРЕД TaskPanelHeader, — єдине місце, де плашка може
  // бути справжньою першою дитиною панелі для цих 7 типів. Безпечно для
  // решти (plaqueText undefined у флет-режимі, де ці 7 типів і так сюди
  // доходять, і для типів, чий showWrapperHeader false — вони взагалі не
  // доходять до return нижче): BlockTabs повертає null, коли нема що
  // показати (plaqueText falsy і немає вкладок) — жодної порожньої
  // плашки, жодного дубля для типів, що вже малюють власну (ті не
  // потрапляють у цю гілку взагалі).
  // Задача "cabinet phone: bring back pool drag hints" — ЛИШЕ drag_drop/
  // image_match із цих 7 типів мають пул узагалі (решта: multiple_choice/
  // true_false/word_choice/listening/reorder — без пулу, без підказки).
  // На відміну від fill_blank/sort_columns (вище, малюють TaskPanelHeader
  // САМІ, з живим pool.length/remaining у своєму ж рендері), цей
  // TaskPanelHeader — СИБЛІНГ exerciseNode, не предок/нащадок: тут немає
  // доступу до ЖИВОГО client-side стану "скільки слів іще в пулі"
  // (placed/usedBankIndices — лише усередині DragDropExercise/
  // ImageMatchExercise). Текст тут тому СТАЛИЙ (завжди видимий у
  // кабінетному заголовку на телефоні, не зникає, коли студент розставив
  // усі слова) — той самий компроміс репортується в summary задачі,
  // повне "живе" вимкнення вимагало б підняти стан пулу із самого
  // компонента вправи сюди (більший рефактор, тут не зроблений).
  const cabinetDragHint =
    entry.taskType === "drag_drop"
      ? { touch: t("pool.dragHintGap"), mouse: t("pool.dragHintGapMouse") }
      : entry.taskType === "image_match"
        ? { touch: t("pool.dragHintImage"), mouse: t("pool.dragHintImageMouse") }
        : null;
  return (
    <div className={EXERCISE_STACK}>
      {mediaNode}
      <BlockTabs plaqueText={plaqueText} />
      <TaskPanelHeader
        instructionText={configForHeader.instructions ?? instructionDefaults?.instruction}
        subInstructionText={taskTranslationLine(
          { uk: configForHeader.subInstructions, en: configForHeader.subInstructionsEn },
          lang,
          { uk: instructionDefaults?.subInstruction ?? "", en: DEFAULT_TRANSLATION_EN[entry.taskType as TaskTypeKey] }
        )}
        cabinetDragHintTouch={cabinetDragHint?.touch}
        cabinetDragHintMouse={cabinetDragHint?.mouse}
      />
      {exerciseNode}
    </div>
  );
}

function ErrorReviewCard({
  entry,
  index,
  ordinal,
  expanded,
  onToggleExpanded,
}: {
  entry: ErrorReviewEntryData;
  index: number;
  // Порядковий номер картки серед карток ТОГО Ж taskType у цьому блоці —
  // null, якщо тип у блоці лише один (номер зайвий, не додається до назви).
  // Рахується в ErrorReviewBlock (там видно всі entries одразу), не тут.
  ordinal: number | null;
  expanded: boolean;
  onToggleExpanded: () => void;
}) {
  const { t, lang } = useT();
  const { isItems, isWhole, isInteractive, isDone, remaining } = errorReviewFlags(entry);
  const cardRef = useRef<HTMLDivElement>(null);

  // Задача "matching card opens below the fold" — інлайн-розгортання
  // картки (флет-шлях, openMode не задано) не мало жодного явного скролу:
  // сторінка все одно "їхала" вниз (ймовірно фокус на кнопці "Виправити"
  // у поєднанні з browser scroll anchoring на щойно змонтований великий
  // блок вправи — div вище з overflow-anchor:none гасить саме цей шлях),
  // і студент бачив середину/кінець вправи замість її верху. Тут —
  // детермінований скрол: коли картка розгортається, після того як
  // щойно змонтований вміст реально розкладеться (два requestAnimationFrame
  // — перший чекає layout-коміт React, другий чекає сам кадр малювання),
  // верх картки (scroll-mt-4 нижче, той самий відступ-конвенція, що
  // scene page's <li id="task-...">) ставимо під верх в'юпорта.
  // settleTimer — один додатковий прохід трохи пізніше: картинки
  // (image_match) чи шрифти можуть ще змінити висоту ПІСЛЯ першого
  // кадру; не нескінченне спостереження, лише один запасний виклик.
  useLayoutEffect(() => {
    if (!expanded) return;
    let cancelled = false;
    function scrollCardIntoView() {
      if (cancelled) return;
      cardRef.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(scrollCardIntoView);
    });
    const settleTimer = setTimeout(scrollCardIntoView, 350);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      clearTimeout(settleTimer);
    };
  }, [expanded]);

  return (
    <div
      ref={cardRef}
      className="scroll-mt-4 rounded-lg border-[1.5px] dark:border-[1.5px] glass-gold-edge bg-white glass-card-shadow error-review-card-shadow dark:border-[var(--card-border)] dark:bg-[var(--error-review-card-bg)]"
    >
      {/* Задача "fixed state must not look dimmed" (owner report) — раніше
          isDone додавав opacity-60 на ВЕСЬ рядок (номер/іконка/назва/
          підзаголовок/пілюля разом): виправлена вправа зникає на НАСТУПНОМУ
          монтуванні (задача "less clutter") і так, тож поки вона видима
          ЦЬОГО візиту, вона має виглядати так само "живо", як і решта —
          жодного opacity тут більше немає, isDone і далі керує лише
          текстом/кнопкою нижче (без зміни кольору/прозорості рядка). */}
      <div className="error-review-row flex flex-wrap items-center gap-3 p-3">
        <span className="item-number-badge" aria-hidden>
          {index + 1}
        </span>
        <TaskTypeIconBadge type={entry.taskType} size="sm" />
        <div className="error-review-text-col min-w-0 flex-1">
          <p
            className="error-review-title truncate font-heading font-medium"
            // title-атрибут (hover/truncated-текст) дзеркалить ВІДОБРАЖЕНУ
            // назву (ніколи сирий entry.title — студент не повинен бачити
            // автогенерований tasks.title з "хвостом" навіть на hover).
            title={`${entry.displayTitle}${ordinal !== null ? ` · ${ordinal}` : ""}`}
          >
            {entry.displayTitle}
            {ordinal !== null && ` · ${ordinal}`}
          </p>
          {!isInteractive && entry.summary && (
            <p className="error-review-subtitle truncate text-sm text-[var(--text-muted-caption)] dark:text-[var(--card-ink-2)]">{entry.summary}</p>
          )}
          {isInteractive && (
            <p className="error-review-subtitle text-sm text-[var(--text-muted-caption)] dark:text-[var(--card-ink-2)]">
              {entry.status === "partial"
                ? t("errReview.remainingOfTotal", { n: remaining, total: entry.total })
                : isDone
                  ? t("errReview.allFixed")
                  : `${entry.total} ${pluralizeMistakes(lang, entry.total)}`}
            </p>
          )}
        </div>
        <StatusPill status={isInteractive ? entry.status : "not_started"} />
      </div>

      {isItems && entry.status === "partial" && (
        <div className="px-3 pb-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-[var(--card-field-bg)] dark:shadow-[inset_0_0_0_1px_rgba(130,160,240,.28)]">
            <div
              className="h-full rounded-full bg-brand error-review-progress-fill"
              style={{ width: `${Math.round(((entry.total - remaining) / entry.total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* RISK 1 ("stay until next open", п.5) — раніше цей блок (і разом з
          ним кнопка розгортання) зникав ОДРАЗУ, щойно isDone ставав true
          (live, з entry.status) — картка миттєво замінювалась банером
          нижче, студент не встигав побачити щойно позеленілі елементи під
          нею. Поки картка ВІДКРИТА (expanded), кнопка лишається (як
          "Згорнути") незалежно від isDone — банер з'являється лише ПІСЛЯ
          згортання, на наступному відкритті вже як звичний "усе
          виправлено". */}
      {isInteractive && (!isDone || expanded) && (
        <div className="flex items-center gap-2 border-t border-[#e6e6f0] p-3 dark:border-[var(--card-border)]">
          <button
            type="button"
            onClick={onToggleExpanded}
            className={`${BUTTON_CHECK} min-h-11 error-review-fix-button`}
          >
            {expanded ? t("button.collapse") : isWhole ? t("button.retry") : t("button.fixCount", { n: remaining })}
          </button>
        </div>
      )}

      {isDone && !expanded && (
        <div className="flex items-center gap-2 border-t border-[#e6e6f0] p-3 text-sm text-green-600 dark:border-[var(--card-border)] dark:text-green-400">
          <Check size={16} aria-hidden />
          {t("errReview.allFixedBanner")}
        </div>
      )}

      {/* Задача "dark theme: inline error-review panel near-black
          background" (owner report) — корінь не лише в dark:bg-
          neutral-900/50 (Tailwind, видалено), а в тому, що цей div не
          мав ЖОДНОГО предка .glass-block/.scene-bar: усі --glass-*
          токени (globals.css: ".dark .glass-block, .dark .scene-bar")
          скоуплені лише на ці два класи — цей div тож мав undefined
          --glass-panel-bg (контейнер), --glass-item-bg/--glass-text
          (кожна .glass-item-card картка вправи всередині, той самий
          клас, що вживають true_false/multiple_choice/reorder/
          chronological_order і реальна вправа, і практика), на відміну
          від кабінету (/cabinet/mistakes/[sceneId]), де практика сидить
          прямо під GlassBlock (glass-block.tsx) — ЙОГО .glass-block-
          panel коректно дає всі --glass-* нащадкам. Клас glass-block
          нижче — ЛИШЕ scoping (сам по собі не має ані background, ані
          margin/padding/display у globals.css, перевірено — додає РІВНО
          ті самі кастомні властивості, що кабінетний GlassBlock, нічого
          в розкладці не зсуває) — тепер і контейнер (dark:bg-[var(--glass-
          panel-bg)] нижче), і кожна .glass-item-card картка вправи
          всередині резолвлять ТОЧНО ті самі токени (--glass-panel-bg/
          --glass-item-bg/--glass-text), що кабінет, замість одного
          точкового патчу на сам контейнер. */}
      {expanded && entry.config && (
        <div className="border-t border-[#e6e6f0] glass-inset-bg bg-neutral-50 p-3 glass-block dark:border-[var(--card-border)] dark:bg-[var(--glass-panel-bg)]">
          <ErrorReviewPractice entry={entry} />
        </div>
      )}
    </div>
  );
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Сцена-вигляд ВІДКРИТОЇ задачі (openMode="scene", ErrorReviewBlock нижче)
// — та сама вправа (ErrorReviewPractice), але з plaqueText (назва типу у
// плашці, як на сторінці сцени) і БЕЗ картки-списку навколо (викликач
// ховає список цілком, доки щось відкрито). Завдання "done" — лише банер
// (та сама розмітка, що в ErrorReviewCard), без плашки: вправа з
// onlyItemIds:[] (усе вже виправлено) не монтується взагалі, щоб не
// годувати 15 різних компонентів порожнім списком елементів.
function ErrorReviewOpenedTask({ entry, snapshotIds }: { entry: ErrorReviewEntryData; snapshotIds: string[] }) {
  const { t } = useT();
  const { isDone } = errorReviewFlags(entry);
  // RISK 1 ("stay until next open", п.5) — цей компонент ремонтується
  // при кожній зміні відкритої задачі (key={taskId} у ErrorReviewBlock),
  // тож useState-ініціалізатор тут і є "знімок на момент відкриття":
  // якщо задача відкрилась НЕ готовою (а відкрити готову неможливо —
  // чип/кнопка "Виправити" зникають, щойно isDone стає true), банер
  // показує лише НАСТУПНЕ відкриття (новий ремонт, свіжий isDone), а не
  // той самий кадр, де студент щойно виправив останній елемент.
  const [wasDoneAtOpen] = useState(isDone);

  if (wasDoneAtOpen) {
    return (
      <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
        <Check size={16} aria-hidden />
        {t("errReview.allFixedBanner")}
      </div>
    );
  }

  return <ErrorReviewPractice entry={entry} plaqueText={entry.displayTitle} snapshotIds={snapshotIds} />;
}

// Задача "less clutter" (сторінка сцени) — на відміну від мистейки-сторінки
// (hasRemaining, [sceneId]/page.tsx, СЕРВЕРНЕ рішення, бо та сторінка
// монтує ErrorReviewBlock лише за умови "лишилось щось") сторінка сцени
// (scenes/[sceneId]/page.tsx) завжди монтує навколо ErrorReviewBlock
// власну GlassBlock+BlockTabs+TaskMedia (поза цим файлом, батьківський
// серверний компонент) для задачі error_correction — щойно всі помилки
// сцени виправлені, уся ця панель (не лише список усередині
// ErrorReviewBlock) має зникнути БЕЗ спалаху порожньої панелі. Рішення
// МАЄ бути заморожене на клієнті (той самий принцип, що hiddenAtMountTaskIds
// нижче), а не на сервері: якщо сервер сам відмовлявся би рендерити цю
// панель, щойно entries.every(done), то router.refresh() ПІСЛЯ збереження
// ОСТАННЬОЇ вправи розмонтував би її ПОСЕРЕДИНІ візиту — студент не
// побачив би щойно позеленілий результат (та сама вимога, що "не
// router.refresh()" для hiddenAtMountTaskIds). taskType — узагальнено (не
// хардкод "error_correction" тут), бо батьківський page.tsx використовує
// ОДНУ спільну GlassBlock-розмітку для кількох task.type одразу — для
// будь-якого ІНШОГО типу hideAll завжди false (pass-through, жодної зміни
// поведінки для 15+ інших типів, що йдуть крізь ту саму розмітку).
export function ErrorReviewRowGate({
  taskType,
  entries,
  children,
}: {
  taskType: string;
  entries: ErrorReviewEntryData[];
  children: React.ReactNode;
}) {
  const [hideAll] = useState(
    () => taskType === "error_correction" && entries.length > 0 && entries.every((e) => e.status === "done")
  );
  if (hideAll) return null;
  return <>{children}</>;
}

// Блок "Робота над помилками" (пілот, частина 2) — заголовок+список карток
// за узгодженим мокапом. Клієнтський компонент (не серверний JSX, як
// раніше): inline-практика під карткою — локальний expanded-стан (Set
// taskId), сервер (page.tsx) лише постачає серіалізовану модель
// (entries), router.refresh() усередині MultipleChoiceExercise/
// FillBlankExercise (usePracticeCheck) оновлює ці самі пропси без
// перемонтування цього компонента — expanded-стан переживає кожен
// "Перевірити" всередині практики.
export function ErrorReviewBlock({
  entries,
  emptyState,
  initialExpandedTaskId,
  openMode,
}: {
  entries: ErrorReviewEntryData[];
  emptyState: ErrorReviewEmptyState;
  // Прийшли з /cabinet/mistakes ("Виправити") через ?fix=<taskId> — картка
  // цього taskId розгортається вже на першому рендері, без додаткового
  // кліку. null/undefined/taskId, якого немає серед entries, — звичайна
  // поведінка (нічого не розгорнуто).
  initialExpandedTaskId?: string | null;
  // "scene" — мистейки-сторінка (/cabinet/mistakes/[sceneId]): коли
  // якась задача відкрита (expandedTaskId), список ховається ЦІЛКОМ і
  // замінюється сцена-виглядом ЦІЄЇ задачі (плашка типу + біла панель,
  // ErrorReviewOpenedTask) із бек-лінком над панеллю — замість інлайн-
  // розгортання картки (яке лишається для undefined/дефолту нижче). Сама
  // панель (GlassBlock+EXERCISE_STACK) тепер рендериться ЦИМ компонентом
  // (а не викликачем) для ОБОХ станів ("scene"), щоб список і відкрита
  // задача мали рівно ОДНУ панель, без вкладеності. undefined (сценова
  // сторінка, error_correction-задача) — жодних змін, той самий інлайн-
  // вигляд і БЕЗ власної GlassBlock-обгортки (сценова сторінка обгортає
  // сама, scenes/[sceneId]/page.tsx).
  openMode?: "scene";
}) {
  const { t, lang } = useT();
  // Задача "less clutter" — вправи, вже виправлені (status "done") на
  // МОМЕНТ монтування цього компонента, зникають зі списку/чипів цього
  // монтування ЦІЛКОМ (не лише банер замість кнопки, як isDone+!expanded
  // раніше): useState-ініціалізатор (лише ОДИН раз, на монтуванні, той
  // самий принцип, що capturedTaskOrder/snapshot нижче) — router.refresh()
  // пізніше НЕ оновлює цей Set, тож вправа, виправлена ПІД ЧАС цього
  // візиту, не зникає (лишається видимою з "✓"/status "done" живцем) —
  // зникає лише на НАСТУПНОМУ монтуванні (нова навігація/reload/назад).
  const [hiddenAtMountTaskIds] = useState<Set<string>>(
    () => new Set(entries.filter((e) => e.status === "done").map((e) => e.taskId))
  );
  // Видимий для ЦЬОГО монтування набір — скрізь нижче замінює сирий
  // entries (нумерація/чипи/лічильник рахуються з НЬОГО, не з повного
  // списку), крім РІВНО одного місця (snapshot/prevExpandedTaskId нижче
  // використовує live entries.find для СВІЖОГО remainingItemIds, те саме,
  // що й завжди, бо taskId там ніколи не з hiddenAtMountTaskIds).
  const visibleEntries = entries.filter((e) => !hiddenAtMountTaskIds.has(e.taskId));
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(() => {
    const requested = initialExpandedTaskId ?? null;
    // Дедлінк (?fix=/?task=) на задачу, вже виправлену до цього монтування
    // — вона прибрана з visibleEntries, відкривати її нема сенсу (її
    // практика б отримала onlyItemIds:[]). Фолбек: перша видима ще НЕ
    // виправлена вправа, якщо є; інакше список (null), як і без deep-link.
    if (requested && hiddenAtMountTaskIds.has(requested)) {
      return visibleEntries.find((e) => e.status !== "done")?.taskId ?? null;
    }
    return requested;
  });
  // Чипи-перемикач вправ (openMode="scene", мистейки-сторінка, редизайн
  // навігації) — ПОРЯДОК чипів захоплюється ОДИН раз на монтуванні (той
  // самий принцип, що snapshot нижче для remainingItemIds), тепер з
  // visibleEntries (не сирого entries) — вправи, вже виправлені до цього
  // монтування, не отримують чип узагалі (задача "less clutter"), решта
  // (виправлені ПІД ЧАС цього візиту) і далі не зсувають номер/позицію,
  // лише СТАТУС (deriveMistakesChips, error-review.ts, рахує зі свіжих
  // entries щоразу під час рендеру).
  const [capturedTaskOrder] = useState<string[]>(() => visibleEntries.map((e) => e.taskId));
  // Задача "mascots change per exercise" (owner report) — повідомляє
  // MistakesActiveExerciseProvider (mistakes-mascots.tsx, обгортає цей
  // блок ЛИШЕ на openMode="scene" сторінці) про щойно активний чип, щоб
  // коти/фрази змінювались при кожному перемиканні, не лише між сценами.
  // Поза провайдером (openMode не "scene") — NOOP, безпечно викликати
  // завжди (Rules of Hooks: хук має лишатись безумовним). capturedTaskOrder
  // — стабільне посилання (useState-ініціалізатор вище, не перераховується),
  // тож залежність нижче не викликає зайвих повторних викликів.
  const reportActiveExercise = useReportMistakesActiveExercise();
  useEffect(() => {
    if (openMode !== "scene") return;
    reportActiveExercise(expandedTaskId, capturedTaskOrder);
  }, [openMode, expandedTaskId, capturedTaskOrder, reportActiveExercise]);
  const activeChipRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    activeChipRef.current?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [expandedTaskId]);

  // Задача "hide scrollbar, fading edges" (owner report) — замінює
  // нативний скролбар рядка чипів на mask-image-затемнення країв
  // (globals.css, .mistakes-chip-row[data-chip-fade]): цей ефект сам
  // прочитує data-chip-fade напряму на DOM-елементі (не React-рендер
  // пропом), тож не триґерить ререндер компонента на кожен скрол-піксель —
  // лише setAttribute/style. ResizeObserver — довжина/ширина чипів (а
  // отже scrollWidth) може змінитись без жодної події scroll (напр.
  // активний чип отримує довший текст, truncateChipLabel вище). Слухач на
  // window "resize" — зайвий тут (ResizeObserver на самому контейнері вже
  // ловить зміну його clientWidth при зміні вьюпорта), не додається.
  const chipRowRef = useRef<HTMLDivElement | null>(null);
  // Задача "chip row scrollbar, variant 3" (owner report) — капсула-
  // індикатор СИНХРОННА з тим самим рядком/скролом, що mask-фейди вище,
  // але окремий DOM-елемент ПОЗА замаскованим контейнером (mask-image на
  // .mistakes-chip-row зробив би нативний скролбар усередині нього теж
  // прозорим на краях і однаково непослідовним між браузерами — тому
  // custom-елемент сиблінгом, не псевдоелемент самого рядка).
  const chipScrollTrackRef = useRef<HTMLDivElement | null>(null);
  const chipScrollThumbRef = useRef<HTMLDivElement | null>(null);
  const MIN_CHIP_THUMB_WIDTH = 32;
  const CHIP_SCROLL_INSET = 1;
  const recomputeChipScroll = useCallback(() => {
    const row = chipRowRef.current;
    const track = chipScrollTrackRef.current;
    const thumb = chipScrollThumbRef.current;
    if (!row) return;
    const canScrollLeft = row.scrollLeft > 1;
    const canScrollRight = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
    row.dataset.chipFade = canScrollLeft && canScrollRight ? "both" : canScrollLeft ? "left" : canScrollRight ? "right" : "none";
    if (!track || !thumb) return;
    const scrollable = row.scrollWidth > row.clientWidth + 1;
    track.dataset.chipScrollbarVisible = scrollable ? "true" : "false";
    if (!scrollable) return;
    const available = Math.max(0, track.clientWidth - CHIP_SCROLL_INSET * 2);
    const visibleRatio = row.clientWidth / row.scrollWidth;
    const thumbWidth = Math.min(available, Math.max(MIN_CHIP_THUMB_WIDTH, available * visibleRatio));
    const maxTranslate = Math.max(0, available - thumbWidth);
    const scrollRatio = row.scrollLeft / (row.scrollWidth - row.clientWidth);
    thumb.style.width = `${thumbWidth}px`;
    thumb.style.transform = `translateX(${maxTranslate * scrollRatio}px)`;
  }, []);
  useEffect(() => {
    const el = chipRowRef.current;
    if (!el) return;
    recomputeChipScroll();
    el.addEventListener("scroll", recomputeChipScroll, { passive: true });
    const ro = new ResizeObserver(recomputeChipScroll);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", recomputeChipScroll);
      ro.disconnect();
    };
  }, [recomputeChipScroll]);
  // Склад/кількість чипів (і те, який саме "current", отже й довжина
  // його розгорнутого напису) може змінитись без ресайзу контейнера
  // самого — той самий ResizeObserver вище цього НЕ ловить (стежить лише
  // за власним boxSize елемента, не за вмістом), тож перерахунок ще й тут.
  useEffect(() => {
    recomputeChipScroll();
  }, [expandedTaskId, visibleEntries.length, recomputeChipScroll]);

  // Клік по доріжці — стрибок скролу до позиції кліку (пропорційно
  // координаті X у межах доріжки), ТІЛЬКИ коли клік не на самому
  // повзунку (той має власний drag-обробник нижче, stopPropagation там
  // не дає цьому обробнику також зреагувати на те саме натискання).
  function handleChipTrackPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    const row = chipRowRef.current;
    const track = chipScrollTrackRef.current;
    if (!row || !track || e.target !== track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    row.scrollTo({ left: ratio * (row.scrollWidth - row.clientWidth), behavior: "smooth" });
  }

  // Перетягування повзунка — конвертує зсув курсора (px доріжки) у зсув
  // scrollLeft (px рядка) через той самий коефіцієнт, що розмір повзунка
  // (available-thumbWidth відповідає scrollWidth-clientWidth); жодного
  // React-стану на кожен px руху — лише напряму row.scrollLeft (що сам
  // запускає "scroll", recomputeChipScroll вище оновлює повзунок/фейди).
  function handleChipThumbPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    const row = chipRowRef.current;
    const track = chipScrollTrackRef.current;
    const thumb = chipScrollThumbRef.current;
    if (!row || !track || !thumb) return;
    const available = Math.max(1, track.clientWidth - CHIP_SCROLL_INSET * 2 - thumb.offsetWidth);
    const scrollRange = Math.max(1, row.scrollWidth - row.clientWidth);
    const startX = e.clientX;
    const startScrollLeft = row.scrollLeft;
    thumb.setPointerCapture(e.pointerId);
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";
    function onMove(ev: PointerEvent) {
      const deltaX = ev.clientX - startX;
      const nextScrollLeft = startScrollLeft + (deltaX / available) * scrollRange;
      row!.scrollLeft = Math.min(row!.scrollWidth - row!.clientWidth, Math.max(0, nextScrollLeft));
    }
    function onUp() {
      document.body.style.userSelect = prevUserSelect;
      thumb!.releasePointerCapture(e.pointerId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // Знімок помилок "на момент відкриття задачі" (openMode="scene", крок 4
  // — стабільне членство блоку) — "запам'ятай інформацію з попереднього
  // рендеру" (React-паттерн, той самий, що lastHintText у task-panel-
  // header.tsx): prevExpandedTaskId ловить КОЖЕН перехід expandedTaskId
  // (null→A, A→null, A→null→A знову), а не лише "інший taskId" — інакше
  // повторне відкриття ТІЄЇ Ж задачі після повернення до списку не взяло
  // би новий знімок (вимога "reset при поверненні до списку і повторному
  // відкритті"). Залежить лише від entries/expandedTaskId у момент самого
  // переходу — router.refresh() (що й далі оновлює entries.remainingItemIds
  // живцем) НЕ перетирає вже взятий знімок, бо prevExpandedTaskId вже
  // дорівнює expandedTaskId й умова більше не спрацьовує.
  const [snapshot, setSnapshot] = useState<{ taskId: string; ids: string[] } | null>(null);
  const [prevExpandedTaskId, setPrevExpandedTaskId] = useState<string | null>(expandedTaskId);
  if (expandedTaskId !== prevExpandedTaskId) {
    setPrevExpandedTaskId(expandedTaskId);
    if (expandedTaskId) {
      // visibleEntries — expandedTaskId тут ніколи не з hiddenAtMountTaskIds
      // (гейт вище/перемикач чипів не дають його обрати), тож той самий
      // результат, що й entries.find, лише явно узгоджено з рештою функції.
      const freshEntry = visibleEntries.find((e) => e.taskId === expandedTaskId);
      setSnapshot({ taskId: expandedTaskId, ids: freshEntry ? [...freshEntry.remainingItemIds] : [] });
    }
  }

  const listContent = (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="font-heading text-lg font-semibold max-[640px]:leading-[1.3]">{frenchNbsp("Corrigez vos erreurs.")}</h3>
        <p className="text-sm text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">
          {t("errReview.reviewHint")}
        </p>
      </div>

      {visibleEntries.length === 0 ? (
        <p className="text-sm text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">
          {frenchNbsp(EMPTY_STATE_TEXT[emptyState])}
        </p>
      ) : (
        // overflow-anchor:none — задача "matching card opens below the
        // fold": вимикає стандартне браузерне scroll anchoring саме на
        // цьому списку карток, щоб воно не "компенсувало" скрол, поки
        // картка розгортається/згортається (щойно змонтований великий
        // блок вправи) і НЕ заважало детермінованому скролу нижче
        // (ErrorReviewCard, useLayoutEffect) — той сам вирішує, куди
        // скролити, без втручання браузерної евристики.
        <div className="flex flex-col gap-2" style={{ overflowAnchor: "none" }}>
          {(() => {
            // Кілька карток з ОДНАКОВОЮ фінальною назвою (entry.displayTitle —
            // та сама назва, що на плашці типу над вправою) у блоці —
            // додаємо порядковий номер, щоб картки лишались розрізнюваними.
            // Групуємо саме по назві, а не по taskType, бо кілька типів
            // можуть ділити одну FR-назву (наприклад обидва режими
            // word_choice — "Choix du mot") — вони МАЮТЬ ділити нумерацію,
            // бо на екрані показані під однаковим заголовком.
            const labelOf = (entry: ErrorReviewEntryData) => entry.displayTitle;
            const labelCounts = new Map<string, number>();
            for (const entry of visibleEntries) {
              const label = labelOf(entry);
              labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
            }
            const seenSoFar = new Map<string, number>();
            return visibleEntries.map((entry, i) => {
              const label = labelOf(entry);
              const seen = (seenSoFar.get(label) ?? 0) + 1;
              seenSoFar.set(label, seen);
              const ordinal = (labelCounts.get(label) ?? 0) > 1 ? seen : null;
              return (
                <ErrorReviewCard
                  key={entry.taskId}
                  entry={entry}
                  index={i}
                  ordinal={ordinal}
                  expanded={expandedTaskId === entry.taskId}
                  onToggleExpanded={() =>
                    setExpandedTaskId((prev) => (prev === entry.taskId ? null : entry.taskId))
                  }
                />
              );
            });
          })()}
        </div>
      )}
    </div>
  );

  if (openMode === "scene") {
    // visibleEntries — схована (виправлена до монтування) задача ніколи не
    // має бути "активною" (задача "less clutter"): її чип уже відсутній у
    // capturedTaskOrder, тож сюди вона теоретично й не мала би дійти, але
    // пошук тут теж звужено на visibleEntries, а не на сирий entries.
    const openEntry = expandedTaskId ? visibleEntries.find((e) => e.taskId === expandedTaskId) ?? null : null;

    // Редизайн навігації (мистейки-сторінка) — чипи-перемикач замінюють
    // старий круглий бек-лінк "До списку вправ". Перший чип ("Усі
    // вправи") повертає до списку — та сама дія, що старий бек-лінк
    // мав. Наступні чипи — по одному на capturedTaskOrder (стабільний
    // порядок, захоплений на монтуванні), статус deriveMistakesChips
    // зі свіжих entries. Клік на "unfixed" чип напряму перемикає
    // expandedTaskId на ІНШИЙ taskId (не через null) — та сама умова
    // "expandedTaskId !== prevExpandedTaskId" (нижче, вище в цьому
    // файлі) вже бере НОВИЙ знімок remainingItemIds для щойно обраної
    // задачі на цьому самому переході, без додаткового коду.
    //
    // Задача "chip row always visible" — рядок чипів і лічильник "Залишилось
    // N вправ" тепер рендеряться ОДНАКОВО в обох станах (список і відкрита
    // задача), а не лише коли щось відкрито: openEntry.taskId замінено на
    // openEntry?.taskId ?? null (null → жоден номерний чип не "current",
    // уже перевірена гілка deriveMistakesChips), і сам чип "Усі вправи"
    // отримує активний вигляд через isAllChipActive, symmetric до цього.
    function scrollToExerciseTop() {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    function handleSelectChip(taskId: string) {
      setExpandedTaskId(taskId);
      scrollToExerciseTop();
    }
    function handleBackToList() {
      setExpandedTaskId(null);
      scrollToExerciseTop();
    }
    const chips = deriveMistakesChips(capturedTaskOrder, visibleEntries, openEntry?.taskId ?? null);
    const entryByTaskId = new Map(visibleEntries.map((e) => [e.taskId, e]));
    const remainingCount = visibleEntries.filter((e) => e.status !== "done").length;
    const remainingWord =
      lang === "uk"
        ? pluralizeExercisesNominative(remainingCount)
        : plural(lang, remainingCount, lang === "fr" ? { one: "exercice", other: "exercices" } : { one: "exercise", other: "exercises" });
    const allChipActive = isAllChipActive(openEntry?.taskId ?? null);
    return (
      <>
        <p className="mistakes-chip-remaining">
          {t("cabinet.mistakes.scene.remainingExercises", { n: remainingCount, word: remainingWord })}
        </p>
        <div className="mistakes-chip-row-wrap">
          <div
            ref={chipRowRef}
            className="mistakes-chip-row"
            data-chip-fade="none"
            tabIndex={0}
            aria-label={t("cabinet.mistakes.scene.exerciseChipsRowAria")}
          >
            <button
              type="button"
              ref={allChipActive ? activeChipRef : undefined}
              onClick={handleBackToList}
              aria-current={allChipActive ? "true" : undefined}
              className={`mistakes-chip mistakes-chip--all ${allChipActive ? "mistakes-chip--current" : ""}`}
            >
              <List size={14} aria-hidden="true" />
              {t("cabinet.mistakes.scene.allExercises")}
            </button>
            {chips.map((chip) => {
              const chipEntry = entryByTaskId.get(chip.taskId);
              const fullName = chipEntry?.displayTitle ?? "";
              const ariaLabel = t("cabinet.mistakes.scene.exerciseChipLabel", { n: chip.index, name: fullName });
              if (chip.status === "fixed") {
                return (
                  <button
                    key={chip.taskId}
                    type="button"
                    aria-disabled="true"
                    title={fullName}
                    aria-label={ariaLabel}
                    className="mistakes-chip mistakes-chip--fixed"
                  >
                    <Check size={12} aria-hidden="true" />
                    {chip.index}
                  </button>
                );
              }
              const isCurrent = chip.status === "current";
              return (
                <button
                  key={chip.taskId}
                  ref={isCurrent ? activeChipRef : undefined}
                  type="button"
                  onClick={() => handleSelectChip(chip.taskId)}
                  title={fullName}
                  aria-label={ariaLabel}
                  aria-current={isCurrent ? "true" : undefined}
                  className={`mistakes-chip ${isCurrent ? "mistakes-chip--current" : "mistakes-chip--unfixed"}`}
                >
                  {isCurrent ? `${chip.index} · ${truncateChipLabel(fullName)}` : chip.index}
                </button>
              );
            })}
          </div>
          {/* Задача "chip row scrollbar, variant 3" — декоративний
              custom-індикатор скролу (капсула-доріжка+повзунок),
              ПОЗА .mistakes-chip-row (mask-image там фейдив би й цей
              елемент, requirement 5 задачі). aria-hidden — сам рядок
              вище лишається єдиним фокусованим/доступним елементом
              (tabIndex={0}, aria-label), ЦЕЙ елемент — лише візуальний
              і pointer-інтерактивний (клік/драг), не клавіатурний. */}
          <div
            ref={chipScrollTrackRef}
            className="mistakes-chip-scrollbar"
            data-chip-scrollbar-visible="false"
            aria-hidden="true"
            onPointerDown={handleChipTrackPointerDown}
          >
            <div ref={chipScrollThumbRef} className="mistakes-chip-scrollbar-thumb" onPointerDown={handleChipThumbPointerDown} />
          </div>
        </div>
        <div className="mistakes-scene-panel-gap">
          <GlassBlock>
            <div className={EXERCISE_STACK}>
              {openEntry ? (
                <ErrorReviewOpenedTask
                  // Задача "chronological_order picture task shows raw image URL
                  // as text after switching mistakes chips" — без key тут React
                  // лишає ОДИН і той самий instance дерева вправи між різними
                  // задачами (та сама позиція/тип компонента на кожному рендері),
                  // тож useState(()=>config.items)-подібний "заморожений на
                  // монтуванні" стан (initialItems, chronological-order.tsx;
                  // initialOrders, reorder.tsx) лишався від ПОПЕРЕДНЬОЇ відкритої
                  // задачі, поки config.mode (живий пропс) уже показував нову.
                  // key={taskId} примушує чистий remount при кожній зміні чипа —
                  // та сама поведінка, що й флет-картки сторінки сцени, де кожна
                  // задача вже має власний key (ErrorReviewCard вище, key={entry.taskId}).
                  key={openEntry.taskId}
                  entry={openEntry}
                  snapshotIds={snapshot?.taskId === openEntry.taskId ? snapshot.ids : openEntry.remainingItemIds}
                />
              ) : (
                listContent
              )}
            </div>
          </GlassBlock>
        </div>
      </>
    );
  }

  return listContent;
}
