"use client";

import { toEmbedUrl, isGdriveUrl } from "@/lib/video";
import { VideoFrame } from "@/components/video-frame";
import { VideoPlayer, type VideoSubtitleTrack } from "@/components/video-player";
import { AudioPlayer } from "@/components/audio-player";
import { GdriveAudioPlayer } from "@/components/gdrive-audio-player";
import { useT } from "@/lib/i18n/context";
import { ExerciseBlock, type ExerciseTask } from "./exercise-block";
import { SHARED_CONTENT_PANEL } from "@/components/task-card-style";
import { GlassBlock } from "@/components/glass-block";
import { EmbedFrame } from "@/components/embed-frame";
import { EXERCISE_STACK } from "@/lib/spacing";
import type { ReactNode } from "react";
import { EXERCISE_BODY } from "@/lib/typography-styles";
import { sanitizeInstructionsHtml } from "@/lib/sanitize-instructions-html";
import { frenchNbspHtml } from "@/lib/text/french-typography";
import { isBlankHtml } from "@/lib/html-text";
import { contentBlockHasRenderableContent, taskHasRenderableContent } from "@/lib/exercises/task-visibility";
import { collectVideoVocab, type VocabItem } from "@/lib/vocab";
import { DelfCeBlock } from "./delf-ce-block";

export type TaskGroupData = {
  id: string;
  content_type: string;
  content_text: string | null;
  media_url: string | null;
  media_provider: string | null;
  // "file" (0056) — субтитри опційні, FR/UA WebVTT, лише для цього
  // провайдера, той самий принцип, що scene-content-block.tsx.
  subtitles?: VideoSubtitleTrack[] | null;
  points_mode: string;
  // Лише для points_mode === "flat" — один загальний бал за блок, зароблений
  // пропорційно середньому score% усіх задач блоку (узгоджене з учителем
  // рішення, Крок 5). Може бути null для блоків у режимі "сума".
  flat_points: number | null;
  // DELF CE (задача "reading text as its own field") — content_type="text"
  // групи з цією секцією рендерять DelfReadingText (тап-на-слово/виділення
  // -> "Додати в словник") замість звичайного rich-text блоку нижче. null/
  // інші секції — без змін, той самий dangerouslySetInnerHTML, що й завжди.
  delf_section?: string | null;
};

// "use client" — потрібен для useT() (контекст) і інтерактивних
// медіа-плеєрів нижче. group/tasks — прості серіалізовані пропи від
// сервера (жодних функцій), тож перехід у клієнтський компонент не
// порушує RSC-межу.
//
// Рендер одного блоку — спільний контент (текст/аудіо/відео/embed) зверху,
// потім усі задачі-члени як ОДНЕ ціле, БЕЗ окремих рамок навколо кожної
// (саме та вимога, яка відрізняє блок від звичайного списку задач), одна
// спільна рамка на весь <section>. Кожна задача-член рендериться тим самим
// ExerciseBlock, що й будь-яка звичайна задача (media, essay_check,
// callout, ExerciseCard за типом, game/link/embed) — border навколо
// кожної задачі й раніше додавав НЕ ExerciseBlock, а сторінка-викликач
// (<li className="rounded-md border p-3">), тож для членів блоку просто
// не додаємо цей border узагалі.
//
// title блоку — свідомо НЕ рендериться (адмінська мітка, "студент не
// бачить", task-group-fields.tsx) — сам контент і є тим, що ідентифікує
// блок студенту.
// task_groups не має власної колонки dialogue (на відміну від scenes/
// scene_content_blocks) — глосарій відео групи завжди з dialogue СЦЕНИ,
// якщо групу показано на сторінці сцени (сторінки материалів/DELF-тесту
// просто не передають sceneDialogue — відео там без клікабельних слів).
type SceneDialogueLine = { text: string; translationUk?: string | null; vocab?: VocabItem[] };

export function TaskGroupBlock({
  group,
  tasks,
  extraSharedContent = null,
  isDelf = false,
  sceneDialogue,
  productId,
  allowAddWord = false,
}: {
  group: TaskGroupData;
  tasks: ExerciseTask[];
  sceneDialogue?: SceneDialogueLine[];
  // Задача-член блоку належить DELF-тесту — вимикає підказки в кожній
  // ExerciseBlock нижче. За замовчуванням false (звичайний блок сцени чи
  // матеріалу); delf-test-tasks.tsx передає true.
  isDelf?: boolean;
  // Вміст САМОГО scene_content_block (SceneContentBlockContent з
  // panelForText) — рендериться ПЕРЕД власним контентом групи, у межах
  // тієї самої спільної скляної картки, коли групу прикріплено до
  // content-блоку (сторінка сцени передає його сюди замість малювати
  // окрему зовнішню рамку — інакше картка розпадалась би на дві, саме
  // той баг, що виправляє ця задача).
  extraSharedContent?: ReactNode;
  // Потрібен лише для DELF CE (DelfReadingText -> SavedWordsProvider,
  // sourceId=group.id) — film-сцени/матеріали цей пропс просто не
  // передають, group.delf_section там завжди null, гілка нижче не
  // спрацьовує.
  productId?: string;
  // Задача B.3 — "the reading component takes a prop that switches adding
  // on or off": delf-test-tasks.tsx передає true лише в нетаймованому
  // режимі проходження; за замовчуванням false (нічого не вмикає самовільно
  // для викликачів, що про цю задачу не знають).
  allowAddWord?: boolean;
}) {
  const { lang, t } = useT();

  // Та сама перевірка, що й для порожніх обгорток-задач/content-блоків
  // (task-visibility.ts) — вирішує, чи є взагалі що показати (guard нижче).
  const visibleTasks = tasks.filter(taskHasRenderableContent);
  const hasOwnSharedContent = contentBlockHasRenderableContent(group);
  const hasSharedContent = hasOwnSharedContent || !!extraSharedContent;

  // Ні спільного контенту (ні свого, ні переданого зовні), ні жодної
  // задачі, що реально щось покаже — показувати голу рамку немає сенсу.
  // Коли групу прикріплено до content-блоку, викликач (сторінка сцени) і
  // так уже перевірив те саме перед викликом — цей guard тут безпечно
  // повторний.
  if (!hasSharedContent && visibleTasks.length === 0) return null;

  // DELF CE text-блок (задача "restyle the student DELF test page", п.6) —
  // окрема двоколонкова картка (delf-ce-block.tsx, маркери [[exercice]]/
  // [[consigne]]/[[titre]]/[[texte]]/[[notes]]) ЗАМІСТЬ звичайного
  // GlassBlock-макету нижче: мокап дає картці власну рамку/колір, тож
  // вкладати її ще й у glass-панель означало б подвійне обрамлення. Усі
  // інші випадки (CO/PE/PO, не-CE, аудіо/відео/embed) ідуть далі старим
  // шляхом без жодної зміни.
  if (group.content_type === "text" && group.delf_section === "CE" && productId) {
    return (
      <DelfCeBlock
        group={group}
        tasks={visibleTasks}
        productId={productId}
        allowAddWord={allowAddWord}
        isDelf={isDelf}
        lang={lang}
      />
    );
  }

  // Підкладка (SHARED_CONTENT_PANEL) — лише навколо ТЕКСТОВОГО контенту:
  // аудіо/відео/embed мають власний вигляд (плеєр/iframe із власним фоном),
  // смуга+сірий фон навколо них були б зайвим подвійним обрамленням. Якщо
  // прикріплений content-блок (extraSharedContent) теж текстовий — це вже
  // ЙОГО власна підкладка (SceneContentBlockContent, panelForText),
  // рендерена окремо ПЕРЕД цим — дві незалежні підкладки одна під одною,
  // не одна об'єднана, якщо в обох текст.
  const ownSharedContent = (
    <>
      {/* delf_section==="CE" перехоплено раніше (DelfCeBlock) — сюди
          доходить лише НЕ-CE текстовий контент. */}
      {group.content_type === "text" &&
        group.content_text?.trim() &&
        !isBlankHtml(group.content_text) && (
          <div className={SHARED_CONTENT_PANEL}>
            <div
              className={`rich-text ${EXERCISE_BODY}`}
              dangerouslySetInnerHTML={{ __html: frenchNbspHtml(sanitizeInstructionsHtml(group.content_text ?? "")) }}
            />
          </div>
        )}

      {group.content_type === "audio" &&
        group.media_url &&
        (() => {
          // media_provider — джерело правди, коли заповнене; isGdriveUrl —
          // fallback за виглядом URL для записів, збережених до того, як
          // селектор платформи з'явився для аудіо (media_provider лишився
          // null, хоча URL уже вказує на Google Drive) — інакше зіпсований
          // запис лишався б зламаним, поки вчитель вручну не перезбереже
          // блок.
          const provider =
            (group.media_provider as "youtube" | "gdrive" | null) ??
            (isGdriveUrl(group.media_url) ? "gdrive" : null);

          if (provider === "gdrive") {
            // Гібрид: пряме gdrive-посилання в наш AudioPlayer (кнопки
            // швидкості), iframe — лише резерв при провалі. Деталі й
            // залишковий ризик — коментар у самому GdriveAudioPlayer.
            return <GdriveAudioPlayer url={group.media_url} />;
          }

          if (provider === "youtube") {
            // YouTube не має аналогічного прямого-посилання трюку (і не
            // повинен мати) — лишається iframe, як і для відео.
            return (
              <div className="flex flex-col gap-1">
                <div className="overflow-hidden rounded-md border border-gray-200 dark:border-neutral-700" style={{ height: 140 }}>
                  <iframe
                    src={toEmbedUrl(group.media_url, "youtube") ?? group.media_url}
                    className="h-full w-full"
                    allow="autoplay"
                  />
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t("scene.audioFallbackNote")}{" "}
                  <a
                    href={group.media_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    {t("scene.followLink")}
                  </a>
                  .
                </p>
              </div>
            );
          }

          return <AudioPlayer src={group.media_url} />;
        })()}

      {group.content_type === "video" &&
        group.media_url &&
        (group.media_provider === "file" ? (
          <VideoPlayer
            src={group.media_url}
            subtitles={group.subtitles ?? undefined}
            vocab={collectVideoVocab(sceneDialogue ?? [])}
            dialogue={sceneDialogue ?? []}
            title={t("video.videoLabel")}
          />
        ) : (
          <VideoFrame
            src={toEmbedUrl(group.media_url, group.media_provider as "youtube" | "gdrive" | null) ?? group.media_url}
            title={t("video.videoLabel")}
            provider={(group.media_provider as "youtube" | "gdrive" | null) ?? "youtube"}
          />
        ))}

      {group.content_type === "embed" && group.media_url && (
        <EmbedFrame url={group.media_url} height={480} />
      )}
    </>
  );

  const body = (
    <>
      {extraSharedContent}
      {ownSharedContent}

      {/* Подвійний ритм (gap-8 md:gap-12) МІЖ задачами-членами — свідомо
          більший за звичайний EXERCISE_LIST_GAP: ці задачі йдуть БЕЗ власних
          рамок (одна спільна рамка на весь блок), тож потребують помітнішого
          проміжку, щоб не зливатись візуально одна з одною. Кожна задача —
          в ОКРЕМІЙ обгортці-EXERCISE_STACK (одинарний ритм УСЕРЕДИНІ неї:
          заголовок/медіа/тіло тієї Ж задачі), інакше фрагмент ExerciseBlock
          розсипав би title/media/тіло ОДНІЄЇ задачі як окремі елементи
          цього-таки списку — вони отримали б подвійний ритм МІЖ СОБОЮ,
          а не лише між різними задачами. Відступ від контенту вище до
          першої задачі — звичайний одинарний ритм EXERCISE_STACK зовнішньої
          секції (bare чи ні — усі ці частини прості сиблінги в одному
          flex-col). Жодної лінії-розділювача тут більше немає — підкладка
          спільного контенту сама відділяє його фоном. */}
      {visibleTasks.length > 0 && (
        <div className="flex flex-col gap-8 md:gap-12">
          {visibleTasks.map((task) => (
            // id/scroll-mt-4 — той самий якір, що на верхньорівневих задачах
            // (page.tsx, "task"-рядки sceneRows): блок помилок лінкує на
            // #task-<id> незалежно від того, чи задача в групі (клік із
            // картки помилки прокручує сюди так само, як до звичайної задачі).
            <div key={task.id} id={`task-${task.id}`} className={`scroll-mt-4 ${EXERCISE_STACK}`}>
              <ExerciseBlock
                task={task}
                lang={lang}
                // Режим "фіксовано" — індивідуальний бал на кожній задачі
                // безумовно ховається, бо сума окремих балів природно НЕ
                // дорівнює flat_points (формула тут — flat_points × середній %,
                // не сума) і виглядала б для вчителя як нестикування чисел.
                hidePoints={group.points_mode === "flat"}
                isDelf={isDelf}
                // Кілька задач в ОДНІЙ спільній панелі — плашка типу не
                // рендериться взагалі (ExerciseBlock, exercise-block.tsx):
                // escape-трюк плашки рахує відступ відносно верхнього краю
                // САМЕ цієї панелі, а не позиції задачі всередині неї,
                // тож для задач, що йдуть не першими (чи коли є спільний
                // контент групи вище), плашка попала б у довільне місце.
                // Вкладки блоків (коли задача сама має 2+ блоки) лишаються.
                showPlaque={false}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );

  return (
    <GlassBlock>
      <div className={EXERCISE_STACK}>{body}</div>
    </GlassBlock>
  );
}
