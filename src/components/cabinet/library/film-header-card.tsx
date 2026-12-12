import { Film } from "lucide-react";
import { t } from "@/lib/i18n/t";
import { tPlural } from "@/lib/i18n/plural";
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
//
// Задача-фікс "remove the progress bar, picture fills the card" —
// прогрес-бар (сам progressFraction) прибраний РАЗОМ з ним (пропс
// видалений — нічого іншого в цій картці його вже не читає); текст
// "{done} з {total} сцен" лишається, рахує unitsDone/unitsTotal напряму,
// не прогрес-бар. Картинка тепер росте (md:flex-1, не фіксована h-36) —
// займає ВСЮ вільну висоту колонки після тексту під нею (картка сама
// h-full, розтягнута до висоти FilmAboutBlock поруч, батьківський грід
// у page.tsx), текстовий блок навпаки більше НЕ flex-1 (інакше забрав би
// собі лишок висоти замість картинки — та сама "empty space left under
// the text" помилка, яку задача прямо просить усунути). На телефоні
// (одна колонка, немає з чим рівняти висоту) — фіксоване
// співвідношення сторін 16/9 замість flex-1 (aspect-ratio не
// конфліктує з flex-grow на desktop, бо md:aspect-auto вимикає її там).
export function FilmHeaderCard({
  lang,
  title,
  coverUrl,
  levels,
  unitsDone,
  unitsTotal,
}: {
  lang: UiLang;
  title: string;
  coverUrl: string | null;
  levels: string[];
  unitsDone: number;
  unitsTotal: number;
}) {
  return (
    <div className="cabinet-card flex h-full flex-col gap-3 p-4">
      <div className="relative w-full shrink-0 overflow-hidden rounded-2xl bg-black/5 aspect-[16/9] md:aspect-auto md:min-h-0 md:flex-1">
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

      <div className="flex min-w-0 shrink-0 flex-col gap-2">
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
          {tPlural(lang, "library.progress.scenes", unitsTotal, { done: unitsDone, total: unitsTotal })}
        </p>
      </div>
    </div>
  );
}
