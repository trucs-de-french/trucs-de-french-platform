import { Gamepad2 } from "lucide-react";
import { TaskMedia } from "@/components/task-media";
import { LinkCard } from "@/components/link-card";
import { resolveLinkTaskIcon, linkTaskDefaultSubtitle } from "@/lib/link-task-icon";
import { EssayCheckExercise } from "@/components/exercises/essay-check";
import { CalloutExercise } from "@/components/exercises/callout";
import { ExerciseCard, isExerciseType } from "@/components/exercises/exercise-card";
import { ExerciseErrorBoundary } from "@/components/exercises/exercise-error-boundary";
import { BlockTabs } from "@/components/exercises/block-navigation";
import { EmbedFrame } from "@/components/embed-frame";
import { sanitizeConfigForStudent } from "@/lib/exercises/sanitize";
import type { CalloutConfig, GradeResult } from "@/lib/exercises/types";
import { TASK_TYPES_WITH_VISIBLE_TITLE } from "@/lib/exercises/task-type-meta";
import { getTaskBarText } from "@/lib/exercises/task-bar-text";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { ExplicationToggle } from "@/components/exercises/explication-pill";
import type { RetryToggle } from "@/components/exercises/retry-pill";

export type ExerciseTask = {
  id: string;
  type: string;
  title: string;
  config: Record<string, unknown> | null;
  image_url: string | null;
  audio_url: string | null;
  points_visible?: boolean;
  games?: { embed_url: string | null; provider: string } | null;
};

type LinkEmbedConfig = {
  url?: string;
  height?: number;
  label?: string;
  platform?: string;
  download?: boolean;
  description?: string;
  icon?: string;
};

// Технічна назва типу (напр. "embed") — лише для game, де вона реально
// підказує студенту, із чим він має справу (зовнішня гра). Для embed
// прибрано: студент бачить заголовок вправи ("Jeu" тощо) і сам вміст,
// службова назва типу йому не потрібна. link сюди не входить — назва й
// іконка вже на самій LinkCard (див. нижче), окремий бейдж типу зайвий.
const TYPES_WITH_TYPE_BADGE = ["game"];

// Рендер ОДНІЄЇ задачі — той самий набір компонентів і той самий
// sanitizeConfigForStudent (не пускати правильні відповіді на клієнт), що й
// у сценах фільмів (scenes/[sceneId]/page.tsx), звужений до типів,
// релевантних DELF-контенту (тестам і матеріалам): essay_check, callout,
// game/link/embed, і всі auto-graded типи через ExerciseCard.
// vocab_quiz/error_correction прив'язані до сцен фільмів (лексика/помилки
// саме тієї сцени) — свідомо не підтримуються тут.
// Спільний для delf-test-tasks.tsx і сторінки матеріалу — третє місце
// використання того самого блоку вже виправдовує винесення.
export function ExerciseBlock({
  task,
  onResult,
  hidePoints,
  isDelf = false,
  suppressTitle = false,
  showPlaque = true,
  // Сервер-компонент (без useT()) — викликачі, що вже знають ui_lang
  // продукту (materials/[materialId]/page.tsx, delf-test-tasks.tsx) чи
  // мають його з useT() (task-group-block.tsx), передають явно; типово
  // "uk" для старих виклик-сайтів, яких ще не торкнулись.
  lang = "uk",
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
  task: ExerciseTask;
  // Опційний — для блоків (TaskGroupBlock), щоб рахувати живий підсумок
  // балів усіх задач блоку (режим "сума"). Прокидається без змін в
  // ExerciseCard, звідти — у відповідний gradable-компонент.
  onResult?: (result: GradeResult) => void;
  // Опційний — для блоків у режимі "фіксовано", щоб безумовно ховати
  // індивідуальний бал задачі. Прокидається без змін в ExerciseCard.
  hidePoints?: boolean;
  // Задача належить DELF-тесту — вимикає підказки (ExerciseCard, 6 типів,
  // де вони є). За замовчуванням false: сцени фільмів і матеріали
  // структурно ніколи не є DELF-тестом (delf_test_number там завжди null,
  // 0018_delf_tracks.sql) — лише delf-test-tasks.tsx передає тут true.
  isDelf?: boolean;
  // true — ЦЯ задача вже позначена в GlassBlock-барі групи (TaskGroupBlock,
  // єдина задача в групі без власної назви) — власний інлайн-заголовок
  // (нижче, лише для link/game/embed) пригнічується, щоб назва не
  // показувалась двічі.
  suppressTitle?: boolean;
  // false — лише TaskGroupBlock, коли кілька задач сидять в ОДНІЙ
  // спільній панелі: escape-трюк плашки/смужки (.task-header-strip-anchor,
  // globals.css) рахує відступ відносно верхнього краю .glass-block-panel
  // і ламається, якщо ПЕРЕД ним у тій самій панелі вже є інший контент
  // (спільний текст групи, попередні задачі-члени) — тож у групі плашка
  // не рендериться взагалі. Вкладки блоків (коли в задачі 2+ блоки)
  // лишаються НЕзалежно від цього пропса (BlockTabs рендерить їх навіть
  // без plaqueText) — лише сама плашка типу гаситься.
  showPlaque?: boolean;
  lang?: UiLang;
  // "refine the student DELF CE exercise block" (delf-ce-block.tsx) — без
  // змін для всіх інших виклик-сайтів (ExerciseCard/TaskPanelHeader, той
  // самий дефолт поведінки, коли проп не переданий взагалі).
  compactHeader?: "shown" | "hidden";
  // "refine the CE exercise row, variant A 50/50", п.6 — per-item/per-row
  // пілюля балів (RowPointsTab/checkbox-grid rowPointsTab) показує лише
  // число, повний текст йде в aria-label/title. Той самий дефолт-false
  // принцип, що compactHeader — інші виклик-сайти не передають, нічого не
  // міняється.
  compactPoints?: boolean;
  // "fix layout issues in the CE exercise rows", п.2 — готовий текст
  // пілюлі суми балів РЯДКА (delf-ce-block.tsx передає його лише для
  // першої задачі кожного рядка кластера).
  compactPointsText?: string | null;
  // "fix appearance issues in the CE exercise card", п.3 — слім
  // CheckConfirmBar (.delf-ce-confirm-*) замість великої панелі.
  compactConfirm?: boolean;
  // "ce question cards markup" — лише multiple_choice/true_false у
  // "складеній" розкладці (delf-ce-block.tsx); undefined для всіх
  // інших виклик-сайтів/типів, нічого не міняється. Замінює колишні
  // compactHeader/compactPoints/compactPointsText/compactConfirm і
  // hideRowPointsTab/stackedOptionBadge ПОВНІСТЮ для цього випадку —
  // ті старі пропи тепер передаються лише для 50/50-розкладки.
  stackedCard?: boolean;
  stackedNumber?: number;
  stackedCaptionHtml?: string;
  stackedPointsText?: string | null;
  // "single verify block for the stacked DELF CE exercises" — ті самі
  // три пропи, що ExerciseCard (той самий коментар там).
  stackedHideFooter?: boolean;
  stackedCheckSignal?: number;
  stackedOnAnswered?: (answered: boolean) => void;
  // "add an Explication panel to the student CE exercise rows" —
  // delf-ce-block.tsx передає це ЛИШЕ на ОСТАННЮ задачу рядка, і лише
  // коли режим Entraînement, у групи є [[explication]], і УСІ задачі
  // рядка вже перевірені; undefined -> пілюля (explication-pill.tsx)
  // узагалі не монтується (не лише схована CSS).
  explicationToggle?: ExplicationToggle;
  // "add retry controls to the DELF CE test page" — ті самі лише
  // checkbox_grid/multiple_choice/true_false, той самий дефолт-undefined
  // принцип, що explicationToggle (той самий коментар — ExerciseCard).
  retryToggle?: RetryToggle;
  // "store DELF exercise attempts" — той самий дефолт-undefined принцип.
  onAnswerSubmit?: (answer: unknown) => void;
  // "restore the latest attempt of each unit" — той самий дефолт-undefined.
  initialResult?: GradeResult;
}) {
  const config = (task.config ?? {}) as LinkEmbedConfig;
  // Плашка типу (мокап "варіант 4") — рахується з СИРОГО task.config
  // (не з sanitizeConfigForStudent нижче, де cardTitle не входить у
  // whitelist жодного типу): callout/link/game взагалі не доходять до
  // GlassBlock-обгортки (викликачі цього компонента самі їх виключають,
  // page.tsx/task-group-block.tsx), тож плашка потрібна лише
  // essay_check/embed тут напряму й усім gradable-типам через
  // ExerciseCard нижче.
  const plaqueText = showPlaque ? getTaskBarText(task) : undefined;

  return (
    <>
      {/* BlockTabs/плашка — ОБОВ'ЯЗКОВО перший елемент тут: escape-трюк
          негативних margin (.task-header-strip-anchor, globals.css)
          рахує відступ відносно верхнього краю .glass-block-panel, тож
          анкер мусить бути ПЕРШОЮ дитиною контенту панелі, інакше margin
          зіллється з попереднім сиблінгом, а не з рамкою панелі. */}
      {(task.type === "essay_check" || task.type === "embed") && <BlockTabs plaqueText={plaqueText} />}

      {TASK_TYPES_WITH_VISIBLE_TITLE.includes(task.type) && task.type !== "link" && !suppressTitle && (
        <>
          {TYPES_WITH_TYPE_BADGE.includes(task.type) && (
            <span className="text-xs uppercase text-neutral-500 dark:text-neutral-400">
              {task.type}
            </span>
          )}
          <p className="font-medium">{task.title}</p>
        </>
      )}

      <TaskMedia imageUrl={task.image_url} audioUrl={task.audio_url} />

      {task.type === "essay_check" && (
        <ExerciseErrorBoundary>
          <EssayCheckExercise
            taskId={task.id}
            prompt={(task.config as { prompt?: string } | null)?.prompt}
            config={(task.config ?? {}) as Record<string, unknown>}
          />
        </ExerciseErrorBoundary>
      )}

      {task.type === "callout" && (
        <ExerciseErrorBoundary>
          <CalloutExercise config={task.config as unknown as CalloutConfig} />
        </ExerciseErrorBoundary>
      )}

      {isExerciseType(task.type) && (
        <ExerciseCard
          taskId={task.id}
          type={task.type}
          config={sanitizeConfigForStudent(task.type, task.config ?? {}, task.id)}
          plaqueText={plaqueText}
          pointsVisible={task.points_visible}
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
      )}

      {task.type === "game" && task.games?.embed_url && (
        <div className="link-card-grid">
          <LinkCard
            href={task.games.embed_url}
            icon={<Gamepad2 size={22} strokeWidth={2} />}
            title={t(lang, "scene.openGame")}
            subtitle={task.games.provider}
          />
        </div>
      )}

      {task.type === "link" &&
        config.url &&
        (() => {
          const meta = resolveLinkTaskIcon(config);
          const Icon = meta.icon;
          const description = config.description?.trim();
          return (
            <div className="link-card-grid">
              <LinkCard
                href={config.url!}
                download={config.download}
                icon={<Icon size={22} strokeWidth={2} />}
                title={task.title}
                subtitle={description || linkTaskDefaultSubtitle(config, lang)}
              />
            </div>
          );
        })()}

      {task.type === "embed" && config.url && (
        <EmbedFrame url={config.url} height={config.height ?? 480} />
      )}
    </>
  );
}
