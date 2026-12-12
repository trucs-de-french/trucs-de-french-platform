import Link from "next/link";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { FilmSceneRow as FilmSceneRowData } from "@/lib/cabinet/film-page-data";
import { exerciseCountPhrase } from "@/lib/cabinet/exercise-count-phrase";
import { SceneThumbnailImage } from "@/components/cabinet/scene-thumbnail-image";

// Рядок сцени на сторінці фільму — НЕ .cabinet-card (той unlayered-клас
// дає border:1.5px var(--cabinet-line) ЖОРСТКО, Tailwind-утиліта нижчого
// рівня специфічності не може перебити його лише додаванням border-
// класу поруч, Tailwind v4 cascade layers, той самий принцип, що globals.css
// по всьому проєкту) — тож бордер/фон/тінь тут цілком свої Tailwind-
// утиліти, щоб варіант кожного статусу (акцентний/пунктирний) міг
// змінювати border звичайним className без боротьби з каскадом.
function rowShellClass(status: FilmSceneRowData["status"]): string {
  const base = "rounded-2xl bg-[var(--cabinet-card-bg)] shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)] dark:shadow-none";
  if (status === "in_progress") return `${base} border-2 border-[var(--cabinet-gold)]`;
  if (status === "coming_soon") return `${base} border border-dashed border-[var(--cabinet-line)] opacity-80`;
  return `${base} border border-[var(--cabinet-line)]`;
}

function statusText(lang: UiLang, row: FilmSceneRowData): string {
  switch (row.status) {
    case "completed":
      return t(lang, "library.film.scene.completed", { total: exerciseCountPhrase(lang, row.tasksTotal) });
    case "in_progress":
      return t(lang, "library.film.scene.inProgress", {
        done: row.tasksDone,
        total: exerciseCountPhrase(lang, row.tasksTotal),
      });
    case "not_started":
      return row.tasksTotal > 0
        ? t(lang, "library.film.scene.notStarted", { total: exerciseCountPhrase(lang, row.tasksTotal) })
        : t(lang, "library.film.scene.notStartedNoTasks");
    case "coming_soon":
      return t(lang, "library.film.scene.comingSoon");
  }
}

function actionLabel(lang: UiLang, status: FilmSceneRowData["status"]): string | null {
  if (status === "completed") return t(lang, "library.action.repeat");
  if (status === "in_progress") return t(lang, "library.action.continue");
  if (status === "not_started") return t(lang, "library.action.start");
  return null;
}

// Номер — ОКРЕМА колонка ФІКСОВАНОЇ ширини ПЕРЕД мініатюрою (задача-
// виправлення "clean thumbnails, number shown separately"), не бейдж на
// самій мініатюрі: фіксована (не мінімальна) ширина — щоб мініатюри всіх
// рядків лишались вирівняними по одній вертикалі незалежно від того, в
// якому рядку одна цифра, а в якому дві. --cabinet-primary (не
// --cabinet-gold) — задача явно просить "an existing accent token with
// enough contrast on the light cream row, not pale gold": --cabinet-gold
// (#d9b765) — та сама бляклива золота на білій картці світлої теми; той
// самий токен, що й кольору лінків/кнопок кабінету, уже сам по собі
// theme-aware (індиго у світлій, лавандовий у темній — обидва з
// достатнім контрастом на --cabinet-card-bg своєї теми).
function SceneNumber({ number }: { number: number }) {
  return (
    <div className="flex w-8 shrink-0 items-center justify-center font-heading text-[22px] font-bold leading-none tabular-nums text-[var(--cabinet-primary)] sm:w-[40px] sm:text-[28px]">
      {number}
    </div>
  );
}

function SceneThumbnail({ row }: { row: FilmSceneRowData }) {
  return (
    <div className="relative h-[45px] w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--cabinet-track)] sm:h-[63px] sm:w-28">
      {row.thumbnailUrl ? (
        <SceneThumbnailImage
          thumbnailUrl={row.thumbnailUrl}
          thumbnailFocusX={row.thumbnailFocusX}
          thumbnailFocusY={row.thumbnailFocusY}
        />
      ) : (
        // Порожня (без номера) декоративна заглушка — задача прямо
        // вимагає "rows without a thumbnail must not show the number
        // twice": SceneNumber (фіксована колонка ліворуч, завжди
        // рендериться незалежно від наявності мініатюри) УЖЕ показує
        // номер рівно один раз, тож дублювати його тут більше не можна.
        <div className="h-full w-full" aria-hidden="true" />
      )}
    </div>
  );
}

export function FilmSceneRow({ lang, row }: { lang: UiLang; row: FilmSceneRowData }) {
  const label = actionLabel(lang, row.status);

  return (
    // Задача-фікс "right padding smaller than left in the right grid
    // column" — px-4 (16px) замість p-3 (12px) горизонтально, ОДНАКОВО
    // зліва/справа незалежно від того, в якій колонці 2-колоночного
    // гріда (page.tsx, md:grid-cols-2) опинився рядок: px-* завжди
    // симетричний сам по собі, різниця була не в самому паддингу, а в
    // тому, що фіксовані елементи рядка (номер+мініатюра+кнопка) разом
    // ледь влазять у вузьку колонку — звідси й друга правка нижче.
    <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${rowShellClass(row.status)}`}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <SceneNumber number={row.number} />
        <SceneThumbnail row={row} />
        <div className="min-w-0 flex-1">
          {/* line-clamp-2 замість truncate (1 рядок) — задача-фікс
              "if the title and the button do not fit, let the title
              truncate with two lines max instead of pushing the button
              into the border": два рядки лишають кнопці більше шансів
              влізти без переповнення вузької правої колонки, ніж один
              примусово нерозривний рядок. */}
          <p className="line-clamp-2 break-words font-body text-sm font-semibold text-[var(--cabinet-ink)]">
            {row.title}
          </p>
          <p className="mt-0.5 text-xs text-[var(--cabinet-muted)]">{statusText(lang, row)}</p>
          {row.status === "in_progress" && (
            <div className="mt-1.5 h-1 w-full max-w-[160px] overflow-hidden rounded-full bg-[var(--cabinet-track)]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.round((row.tasksDone / Math.max(row.tasksTotal, 1)) * 100)}%`,
                  background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)",
                }}
              />
            </div>
          )}
        </div>
      </div>

      {row.href && label && (
        <Link
          href={row.href}
          // Фіксована ширина (≥640px) — однакова для "Почати"/"Продовжити"/
          // "Повторити" у всіх трьох мовах (задача "equal row buttons"):
          // 44 (uk) "Продовжити" — найдовший варіант, 160px із запасом під
          // будь-який шрифт/масштаб. На телефоні (<640px) лишається
          // w-full, як і було.
          className="flex min-h-11 w-full shrink-0 items-center justify-center whitespace-nowrap rounded-full px-5 text-sm cabinet-btn-primary sm:w-40"
        >
          {label}
        </Link>
      )}
    </div>
  );
}
