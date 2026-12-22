import type {
  FillBlankPublic,
  MultipleChoicePublic,
  WordChoicePublic,
  WordSearchPublic,
  TrueFalsePublic,
  MatchingPublic,
  ListeningPublic,
  ReorderPublic,
  DragDropPublic,
  SortColumnsPublic,
  OpenAnswerPublic,
  TableFillPublic,
  ImageMatchPublic,
  CheckboxGridPublic,
  ChronologicalOrderPublic,
  LetterGapsPublic,
  LetterRearrangementPublic,
  CrosswordPublic,
  KaraokePublic,
  GradeResult,
} from "@/lib/exercises/types";
import { isGradableTaskType } from "@/lib/exercises/gradable-types";
import type { ExplicationToggle } from "./explication-pill";
import type { RetryToggle } from "./retry-pill";
import { ExerciseErrorBoundary } from "./exercise-error-boundary";
import { FillBlankExercise } from "./fill-blank";
import { MultipleChoiceExercise } from "./multiple-choice";
import { WordChoiceExercise } from "./word-choice";
import { WordSearchExercise } from "./word-search";
import { CrosswordExercise } from "./crossword";
import { TrueFalseExercise } from "./true-false";
import { MatchingExercise } from "./matching";
import { ListeningExercise } from "./listening";
import { ReorderExercise } from "./reorder";
import { DragDropExercise } from "./drag-drop";
import { SortColumnsExercise } from "./sort-columns";
import { OpenAnswerCheckExercise } from "./open-answer-check";
import { TableFillExercise } from "./table-fill";
import { ImageMatchExercise } from "./image-match";
import { CheckboxGridExercise } from "./checkbox-grid";
import { ChronologicalOrderExercise } from "./chronological-order";
import { LetterGapsExercise } from "./letter-gaps";
import { LetterRearrangementExercise } from "./letter-rearrangement";
import { KaraokeExercise } from "./karaoke";

export const isExerciseType = isGradableTaskType;

export function ExerciseCard({
  taskId,
  type,
  config,
  plaqueText,
  pointsVisible,
  onResult,
  hidePoints,
  isDelf,
  compactHeader,
  compactPoints,
  compactPointsText,
  compactConfirm,
  stackedCard,
  stackedNumber,
  stackedCaptionHtml,
  stackedPointsText,
  stackedHideFooter,
  stackedCheckSignal,
  stackedOnAnswered,
  explicationToggle,
  retryToggle,
  onAnswerSubmit,
  initialResult,
}: {
  taskId: string;
  type: string;
  config: Record<string, unknown>;
  // Назва типу для плашки смужки над панеллю (BlockTabs, мокап
  // "варіант 4") — рахується викликачем із СИРОГО task.config
  // (getTaskBarText, task-bar-text.ts), не з цього `config` (той уже
  // пройшов sanitizeConfigForStudent, де cardTitle не входить у жоден
  // per-типовий whitelist).
  plaqueText?: string;
  // Пілот системи балів — поки має ефект лише для type === "true_false".
  pointsVisible?: boolean;
  // Опційний — для блоків (TaskGroupBlock), щоб рахувати живий підсумок
  // балів усіх задач блоку (режим "сума"). Прокидається без змін у кожен
  // з 13 gradable-компонентів нижче.
  onResult?: (result: GradeResult) => void;
  // Опційний — для блоків у режимі "фіксовано" (TaskGroupBlock), щоб
  // безумовно ховати індивідуальний бал задачі (і до, і після перевірки),
  // коли на рівні блоку показується лише один загальний підсумок.
  hidePoints?: boolean;
  // Задача належить DELF-тесту (визначається один раз — delf-test-tasks.tsx
  // — і прокидається сюди, а не перевіряється в кожному компоненті окремо):
  // (1) вимикає підказки в 6 типів, де вони є (word_search, crossword,
  // letter_gaps, letter_rearrangement, fill_blank, table_fill); (2) у 9
  // типів із пілюлею балів на елементі (RowPointsTab/rowPointsTab —
  // true_false, multiple_choice, listening, reorder, drag_drop, open_answer,
  // table_fill, checkbox_grid, chronological_order) дозволяє показувати цю
  // пілюлю — поза DELF вона лишається видимою лише на елементах із
  // нетиповими балами (unevenPointsFlags, uneven-points.ts), а загальний бал
  // задачі (PointsPill/TaskResult) показується завжди, незалежно від isDelf.
  isDelf?: boolean;
  // "refine the student DELF CE exercise block" — одна мала інструкція/
  // бали-рядок замість великого заголовка+пілюлі, лише для checkbox_grid/
  // multiple_choice/true_false (delf-ce-block.tsx); інші 16 типів цей проп
  // просто ніколи не отримують.
  compactHeader?: "shown" | "hidden";
  // "refine the CE exercise row, variant A 50/50" — per-item/рядкова
  // пілюля балів показує лише число (aria-label/title несуть повний
  // текст); лише checkbox_grid/multiple_choice/true_false, той самий
  // дефолт-false принцип, що compactHeader.
  compactPoints?: boolean;
  // "fix layout issues in the CE exercise rows", п.2 — вже готовий текст
  // пілюлі суми балів РЯДКА кластера (не цієї задачі) — лише для першої
  // задачі кожного рядка (delf-ce-block.tsx), рендериться на лінії
  // інструкції замість окремої лінії.
  compactPointsText?: string | null;
  // "fix appearance issues in the CE exercise card", п.3 — слім
  // CheckConfirmBar (.delf-ce-confirm-*) замість великої панелі; лише
  // checkbox_grid/multiple_choice/true_false, той самий дефолт-false
  // принцип, що compactHeader/compactPoints.
  compactConfirm?: boolean;
  // "ce question cards markup" — ОДИН раннім-return режим для
  // multiple_choice/true_false (не checkbox_grid), замінює compactHeader/
  // compactPoints/compactPointsText/compactConfirm і колишні
  // hideRowPointsTab/stackedOptionBadge (видалені разом із цим) ЦІЛКОМ
  // для "складеної" розкладки — delf-ce-block.tsx більше не передає ті
  // старі пропи цим двом типам, лише ці чотири нові.
  stackedCard?: boolean;
  stackedNumber?: number;
  stackedCaptionHtml?: string;
  stackedPointsText?: string | null;
  // "single verify block for the stacked DELF CE exercises" — лише
  // multiple_choice/true_false, той самий дефолт-undefined принцип, що
  // stackedCard: delf-ce-block.tsx передає ці три ЛИШЕ коли воно саме
  // рендерить ОДИН спільний блок "Vérifier" замість пер-картної кнопки.
  stackedHideFooter?: boolean;
  stackedCheckSignal?: number;
  stackedOnAnswered?: (answered: boolean) => void;
  // "add an Explication panel to the student CE exercise rows" — лише
  // checkbox_grid/multiple_choice/true_false, той самий дефолт-undefined
  // принцип, що compactHeader/compactPoints/compactConfirm.
  explicationToggle?: ExplicationToggle;
  // "add retry controls to the DELF CE test page" — ОДИН пер-рядковий
  // "Refaire" (RetryPill) поряд з Explication у тому самому рядку
  // пілюль; той самий дефолт-undefined принцип, що explicationToggle, і
  // ТІ САМІ 3 типи (checkbox_grid/multiple_choice/true_false) — лише
  // онклік, панель не торкається (delf-ce-block.tsx сам вирішує, що
  // саме скинути).
  retryToggle?: RetryToggle;
  // "store DELF exercise attempts" — лише checkbox_grid/multiple_choice/
  // true_false, той самий дефолт-undefined принцип, що retryToggle.
  onAnswerSubmit?: (answer: unknown) => void;
  // "restore the latest attempt of each unit" — лише checkbox_grid/
  // multiple_choice/true_false, той самий дефолт-undefined принцип.
  initialResult?: GradeResult;
}) {
  return (
    <ExerciseErrorBoundary>
      {renderExerciseByType({
        taskId,
        type,
        config,
        plaqueText,
        pointsVisible,
        onResult,
        hidePoints,
        isDelf,
        compactHeader,
        compactPoints,
        compactPointsText,
        compactConfirm,
        stackedCard,
        stackedNumber,
        stackedCaptionHtml,
        stackedPointsText,
        stackedHideFooter,
        stackedCheckSignal,
        stackedOnAnswered,
        explicationToggle,
        retryToggle,
        onAnswerSubmit,
        initialResult,
      })}
    </ExerciseErrorBoundary>
  );
}

function renderExerciseByType({
  taskId,
  type,
  config,
  plaqueText,
  pointsVisible,
  onResult,
  hidePoints,
  isDelf,
  compactHeader,
  compactPoints,
  compactPointsText,
  compactConfirm,
  stackedCard,
  stackedNumber,
  stackedCaptionHtml,
  stackedPointsText,
  stackedHideFooter,
  stackedCheckSignal,
  stackedOnAnswered,
  explicationToggle,
  retryToggle,
  onAnswerSubmit,
  initialResult,
}: {
  taskId: string;
  type: string;
  config: Record<string, unknown>;
  plaqueText?: string;
  pointsVisible?: boolean;
  onResult?: (result: GradeResult) => void;
  hidePoints?: boolean;
  isDelf?: boolean;
  compactHeader?: "shown" | "hidden";
  compactPoints?: boolean;
  compactPointsText?: string | null;
  compactConfirm?: boolean;
  stackedCard?: boolean;
  stackedNumber?: number;
  stackedCaptionHtml?: string;
  stackedPointsText?: string | null;
  stackedHideFooter?: boolean;
  stackedCheckSignal?: number;
  stackedOnAnswered?: (answered: boolean) => void;
  explicationToggle?: ExplicationToggle;
  retryToggle?: RetryToggle;
  onAnswerSubmit?: (answer: unknown) => void;
  initialResult?: GradeResult;
}) {
  switch (type) {
    case "fill_blank":
      return (
        <FillBlankExercise
          taskId={taskId}
          config={config as unknown as FillBlankPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "letter_gaps":
      return (
        <LetterGapsExercise
          taskId={taskId}
          config={config as unknown as LetterGapsPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "letter_rearrangement":
      return (
        <LetterRearrangementExercise
          taskId={taskId}
          config={config as unknown as LetterRearrangementPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "multiple_choice":
      return (
        <MultipleChoiceExercise
          taskId={taskId}
          config={config as unknown as MultipleChoicePublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
          compactHeader={compactHeader}
          compactPoints={compactPoints}
          compactPointsText={compactPointsText}
          compactConfirm={compactConfirm}
          stackedCard={stackedCard}
          stackedNumber={stackedNumber}
          stackedCaptionHtml={stackedCaptionHtml}
          stackedPointsText={stackedPointsText}
          stackedHideFooter={stackedHideFooter}
          stackedCheckSignal={stackedCheckSignal}
          stackedOnAnswered={stackedOnAnswered}
          explicationToggle={explicationToggle}
          retryToggle={retryToggle}
          onAnswerSubmit={onAnswerSubmit}
          initialResult={initialResult}
        />
      );
    case "word_choice":
      return (
        <WordChoiceExercise
          taskId={taskId}
          config={config as unknown as WordChoicePublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
        />
      );
    case "word_search":
      return (
        <WordSearchExercise
          taskId={taskId}
          config={config as unknown as WordSearchPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "crossword":
      return (
        <CrosswordExercise
          taskId={taskId}
          config={config as unknown as CrosswordPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "true_false":
      return (
        <TrueFalseExercise
          taskId={taskId}
          config={config as unknown as TrueFalsePublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
          compactHeader={compactHeader}
          compactPoints={compactPoints}
          compactPointsText={compactPointsText}
          compactConfirm={compactConfirm}
          stackedCard={stackedCard}
          stackedNumber={stackedNumber}
          stackedCaptionHtml={stackedCaptionHtml}
          stackedPointsText={stackedPointsText}
          stackedHideFooter={stackedHideFooter}
          stackedCheckSignal={stackedCheckSignal}
          stackedOnAnswered={stackedOnAnswered}
          explicationToggle={explicationToggle}
          retryToggle={retryToggle}
          onAnswerSubmit={onAnswerSubmit}
          initialResult={initialResult}
        />
      );
    case "matching":
      return (
        <MatchingExercise
          taskId={taskId}
          config={config as unknown as MatchingPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
        />
      );
    case "listening":
      return (
        <ListeningExercise
          taskId={taskId}
          config={config as unknown as ListeningPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "reorder":
      return (
        <ReorderExercise
          taskId={taskId}
          config={config as unknown as ReorderPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "drag_drop":
      return (
        <DragDropExercise
          taskId={taskId}
          config={config as unknown as DragDropPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "sort_columns":
      return (
        <SortColumnsExercise
          taskId={taskId}
          config={config as unknown as SortColumnsPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "open_answer":
      return (
        <OpenAnswerCheckExercise
          taskId={taskId}
          config={config as unknown as OpenAnswerPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "table_fill":
      return (
        <TableFillExercise
          taskId={taskId}
          config={config as unknown as TableFillPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "image_match":
      return (
        <ImageMatchExercise
          taskId={taskId}
          config={config as unknown as ImageMatchPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
        />
      );
    case "checkbox_grid":
      return (
        <CheckboxGridExercise
          taskId={taskId}
          config={config as unknown as CheckboxGridPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
          compactHeader={compactHeader}
          compactPoints={compactPoints}
          compactPointsText={compactPointsText}
          compactConfirm={compactConfirm}
          explicationToggle={explicationToggle}
          retryToggle={retryToggle}
          onAnswerSubmit={onAnswerSubmit}
          initialResult={initialResult}
        />
      );
    case "chronological_order":
      return (
        <ChronologicalOrderExercise
          taskId={taskId}
          config={config as unknown as ChronologicalOrderPublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
          isDelf={isDelf}
        />
      );
    case "karaoke":
      return (
        <KaraokeExercise
          taskId={taskId}
          config={config as unknown as KaraokePublic}
          plaqueText={plaqueText}
          pointsVisible={pointsVisible ?? false}
          onResult={onResult}
          hidePoints={hidePoints}
        />
      );
    default:
      return null;
  }
}
