import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { normalizeUiLang } from "@/lib/ui/product-lang";
import { t } from "@/lib/i18n/t";
import { LangProvider } from "@/lib/i18n/context";
import { loadSceneErrorReviewEntries } from "@/lib/cabinet/scene-error-review";
import { loadSceneMascotOrdinal } from "@/lib/cabinet/scene-mascot-ordinal";
import { sceneMascotBase } from "@/lib/cabinet/scene-mascot-base";
import { ErrorReviewBlock } from "@/components/exercises/error-review-block";
import { ExerciseErrorBoundary } from "@/components/exercises/exercise-error-boundary";
import { CabinetMobileHeader } from "@/components/cabinet/mobile-header";
import { MistakesMascotsLayer, MistakesHeroPhrase } from "@/components/cabinet/mistakes-mascots";
import { MistakesActiveExerciseProvider } from "@/lib/cabinet/mistakes-active-exercise";
import { computeActiveOrdinal } from "@/lib/cabinet/mistakes-active-ordinal";
import type { Profile } from "@/lib/supabase/profile";

// "Робота над помилками", крок 2 — та сама картка виправлення (ErrorReviewBlock),
// що на сторінці сцени, доступна тут НЕЗАЛЕЖНО від того, чи вчителька додала
// до сцени завдання типу error_correction (на сторінці сцени блок монтується
// лише за наявності такого завдання — для сцен без нього "Виправити" раніше
// вело в нікуди). Дані — loadSceneErrorReviewEntries (scene-error-review.ts),
// та сама модель, що сторінка сцени (buildErrorReviewEntry/RPC без змін).
export default async function CabinetMistakesScenePage({
  params,
  searchParams,
}: {
  params: Promise<{ sceneId: string }>;
  searchParams: Promise<{ task?: string }>;
}) {
  const { sceneId } = await params;
  const { task: fixTaskId } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null; // guarded by cabinet/layout.tsx — не повинно трапитись
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("ui_lang")
    .eq("id", user.id)
    .single<Pick<Profile, "ui_lang">>();
  const lang = normalizeUiLang(profile?.ui_lang);

  const { scene, courseTitle, entries, emptyState } = await loadSceneErrorReviewEntries(supabase, user.id, sceneId);

  // RLS (scenes_select) уже відфільтрувала недоступні/чужі сцени до null —
  // та сама поведінка, що сторінка сцени показує notFound() для такого
  // випадку.
  if (!scene) {
    notFound();
  }

  // remainingCount — той самий факт, що chip-лічильник "Залишилось N
  // вправ" усередині ErrorReviewBlock (openMode="scene") показує на
  // монтуванні: обчислено тут із ТОГО САМОГО entries. Це сама пропса МОЖЕ
  // змінитись пізніше без розмонтування (router.refresh() усередині
  // ErrorReviewBlock оновлює пропси серверного page.tsx без перемонтування
  // клієнтського дерева) — справжнє "заморожено на сесію" тепер робить
  // useState-ініціалізатор у MistakesMascotsLayer (mistakes-mascots.tsx),
  // не сам факт "ця сторінка не перерендериться".
  const remainingCount = entries.filter((e) => e.status !== "done").length;
  const hasRemaining = remainingCount > 0;
  // sceneBase (задача "real scene ordinal for mascot picking", owner
  // report) — loadSceneMascotOrdinal (scene-mascot-ordinal.ts): легка
  // версія loadOverview (/cabinet/mistakes/page.tsx) лише для позиції
  // ЦІЄЇ сцени в тому самому списку (той самий порядок: totalUnresolved
  // DESC, sceneOrderIndex ASC, sceneId як tiebreak), без важких частин
  // списку (без products, без N RPC-викликів get_mistake_correction_
  // state). sceneMascotBase (scene-mascot-base.ts) — та сама формула
  // sceneOrdinal*5 чи фолбек-хеш, якщо сцена не знайдена в списку
  // (усі її помилки вже виправлені абощо).
  const sceneOrdinal = await loadSceneMascotOrdinal(supabase, user.id, sceneId);
  const sceneBase = sceneMascotBase(sceneOrdinal, sceneId);
  // initialActiveOrdinal (задача "mascots ordinal mismatch on first
  // paint", owner report) — computeActiveOrdinal (mistakes-active-
  // ordinal.ts — чистий модуль, БЕЗ "use client", бо цей server-
  // компонент не може імпортувати нічого з клієнтського mistakes-active-
  // exercise.tsx), ТА САМА функція, що reportActive викличе клієнтським
  // ефектом одразу після монтування ErrorReviewBlock. chipTaskIds тут —
  // "status !== done" над сирим entries: той самий фільтр, що
  // ErrorReviewBlock будує hiddenAtMountTaskIds/capturedTaskOrder (з
  // ТОГО САМОГО entries одного запиту) — раніше тут був findIndex по
  // СИРОМУ entries (рахував і done-записи, тож deep-link на вже
  // виправлену задачу перед номерним чипом давав зсунутий ординал,
  // інший за той, що reportActive видасть після монтування — звідси й
  // видима "підміна" котів/фраз одразу після гідратації).
  const initialExpandedTaskId = fixTaskId ?? null;
  const chipTaskIds = entries.filter((e) => e.status !== "done").map((e) => e.taskId);
  const initialActiveOrdinal = computeActiveOrdinal(chipTaskIds, initialExpandedTaskId);

  return (
    <MistakesActiveExerciseProvider initialOrdinal={initialActiveOrdinal}>
      <div>
        <MistakesMascotsLayer sceneBase={sceneBase} remainingCount={remainingCount} allDone={!hasRemaining} />
        <CabinetMobileHeader />

        {/* Редизайн навігації (аудит: старий круглий бек-лінк жив у
            PageHeader, повношириннім <header> ПОЗА цією обгорткою — на
            широкому екрані .cabinet-panel (flex:1, без max-width) ширший за
            max-w-3xl, тож PageHeader лишався притиснутим до краю панелі,
            а цей центрований max-w-3xl-блок — відсунутим ВСЕРЕДИНУ; звідси
            й різні ліві краї title/pill проти плашки/панелі нижче і проти
            старої кнопки "До списку вправ" усередині ErrorReviewBlock,
            теж у ЦІЙ-таки обгортці). PageHeader (спільний компонент,
            page-header.tsx) тут більше НЕ використовується.
            Задача-аудит "redundant back links" — пілюля "← Робота над
            помилками" прибрана: /cabinet/mistakes/[sceneId] лежить під
            активним префіксом вкладки "Робота над помилками" (sidebar/
            мобільна панель), яка й так підсвічена й веде РІВНО на
            /cabinet/mistakes, той самий href, що мала ця пілюля — меню
            лишається доступним способом туди повернутись. mt-3 на h1-
            блоці нижче прибрано разом із пілюлею (більше нема нічого
            вище, що потребувало б цього відступу). */}
        <div className="mx-auto w-full max-w-3xl">
          <div className="mb-6">
            <h1 className="cabinet-page-title">{scene.title}</h1>
            {courseTitle && <p className="cabinet-page-subtitle">{courseTitle}</p>}
          </div>

          {hasRemaining ? (
            <LangProvider lang={lang}>
              <ExerciseErrorBoundary>
                <ErrorReviewBlock
                  entries={entries}
                  emptyState={emptyState}
                  initialExpandedTaskId={initialExpandedTaskId}
                  openMode="scene"
                />
              </ExerciseErrorBoundary>
            </LangProvider>
          ) : (
            <div className="mistakes-empty-card">
              <CheckCircle2 size={28} aria-hidden="true" className="mistakes-empty-icon" />
              <p className="mistakes-empty-title">{t(lang, "cabinet.mistakes.scene.emptyTitle")}</p>
              <p className="mistakes-empty-text">{t(lang, "cabinet.mistakes.scene.emptyText")}</p>
              <Link href="/cabinet/mistakes" className="mistakes-empty-btn">
                {t(lang, "cabinet.mistakes.scene.backToList")}
              </Link>
            </div>
          )}
          {!hasRemaining && <MistakesHeroPhrase sceneBase={sceneBase} />}
        </div>
      </div>
    </MistakesActiveExerciseProvider>
  );
}
