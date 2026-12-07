import Link from "next/link";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { FilmSceneRow as FilmSceneRowData } from "@/lib/cabinet/film-page-data";
import { exerciseCountPhrase } from "@/lib/cabinet/exercise-count-phrase";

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

function SceneThumbnail({ row }: { row: FilmSceneRowData }) {
  return (
    <div className="relative h-[45px] w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--cabinet-track)] sm:h-[63px] sm:w-28">
      {row.thumbnailUrl ? (
        <>
          {/* Точка кадрування (thumbnail_focus_x/y, адмінка, SceneThumbnailField)
              — задача "apply the saved position... on desktop and phone.
              With no position, keep it centered": той самий object-cover
              на обох брейкпоінтах (лише розмір контейнера різниться вище),
              тож один style тут обслуговує і desktop, і телефон. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- зовнішній R2-URL, next/image вимагав би remotePatterns у next.config */}
          <img
            src={row.thumbnailUrl}
            alt=""
            className="h-full w-full object-cover"
            style={{
              objectPosition:
                row.thumbnailFocusX !== null && row.thumbnailFocusY !== null
                  ? `${row.thumbnailFocusX}% ${row.thumbnailFocusY}%`
                  : "center",
            }}
          />
          <span
            className="absolute bottom-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-[var(--cabinet-on-gold)]"
            style={{ background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)" }}
          >
            {row.number}
          </span>
        </>
      ) : (
        <div className="flex h-full w-full items-center justify-center text-sm font-bold text-[var(--cabinet-muted)]">
          {row.number}
        </div>
      )}
    </div>
  );
}

export function FilmSceneRow({ lang, row }: { lang: UiLang; row: FilmSceneRowData }) {
  const label = actionLabel(lang, row.status);

  return (
    <div className={`flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${rowShellClass(row.status)}`}>
      <div className="flex items-center gap-3">
        <SceneThumbnail row={row} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-body text-sm font-semibold text-[var(--cabinet-ink)]">{row.title}</p>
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
