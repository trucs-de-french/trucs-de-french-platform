import { Film } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

// Той самий вигляд чипа "Фільм"/рівень, що LibraryCard (library-view.tsx)
// — gold-градієнт на типі, темна напівпрозора пілюля на рівні — лише
// тут рендериться КОЖЕН рівень окремо (задача, п. "level chip(s)" —
// множина), не лише levels[0], як на маленькій картці списку.
//
// Задача-редизайн "about the film" — компактна картка (без description:
// синопсис+description-фолбек тепер показує FilmAboutBlock поруч, "Do
// not show the old description anywhere else on this page") — ширину/
// пропорцію 2/5 задає БАТЬКІВСЬКИЙ контейнер (page.tsx), не ця картка.
//
// Задача-фікс "remove the Повторити/continue button from this card" —
// кнопка-дія (headerAction) прибрана ЛИШЕ тут: кожен рядок сцени
// (FilmSceneRow) має свою власну дію "Продовжити"/"Почати", та сама
// можливість продовжити фільм лишається доступною там, просто не
// дублюється тут великою кнопкою під прогрес-баром.
export function FilmHeaderCard({
  lang,
  title,
  coverUrl,
  levels,
  unitsDone,
  unitsTotal,
  progressFraction,
}: {
  lang: UiLang;
  title: string;
  coverUrl: string | null;
  levels: string[];
  unitsDone: number;
  unitsTotal: number;
  progressFraction: number;
}) {
  const progressPercent = Math.round(progressFraction * 100);

  return (
    <div className="cabinet-card flex h-full flex-col gap-3 p-4">
      <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-2xl bg-black/5">
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- зовнішній R2-URL, next/image вимагав би remotePatterns у next.config
          <img src={coverUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={{ background: "linear-gradient(135deg, #2f2c6b, #4b46da)" }}
          >
            <Film size={40} className="text-white" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--cabinet-on-gold)]"
            style={{ background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)" }}
          >
            {t(lang, "library.type.film")}
          </span>
          {levels.map((level) => (
            <span
              key={level}
              className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white dark:border dark:border-[var(--cabinet-line)] dark:bg-[var(--cabinet-track)] dark:text-[var(--cabinet-ink)]"
            >
              {level}
            </span>
          ))}
        </div>

        <h1 className="font-body text-lg font-semibold leading-tight text-[var(--cabinet-ink)]">{title}</h1>

        <p className="text-xs text-[var(--cabinet-muted)]">
          {t(lang, "library.progress.scenes", { done: unitsDone, total: unitsTotal })}
        </p>

        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--cabinet-track)]"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full"
            style={{ width: `${progressPercent}%`, background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)" }}
          />
        </div>
      </div>
    </div>
  );
}
