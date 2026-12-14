import { Film } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { coverObjectPosition } from "@/lib/cover-focus";

// Задача-редизайн "picture fills the card, solid caption bar" — картинка
// тепер і Є карткою (абсолютне заповнення, object-cover), підпис —
// суцільна (не градієнт/блюр) планка, приклеєна до низу картинки,
// впритул до краю картки (flush, inset-x-0 bottom-0, без власного
// бокового відступу картки — лише внутрішній padding самої планки).
// .film-header-card/.film-header-caption (globals.css) — рамка картки й
// фон планки (колір/межа, що відрізняються від .cabinet-card поруч:
// золота рамка 1.5px світла/1px темна, НЕ --cabinet-line, і суцільний
// indigo/navy фон планки, НЕ --glass-panel-bg — той токен резолвиться
// лише всередині .glass-block-panel, тут його взагалі не було б).
// Жодних transform/filter/backdrop-filter на самій картці (задача прямо
// забороняє) — лише звичайні background-color/border/border-radius.
//
// Задача-фікс "remove the scene count line, no progress bar, no
// buttons" — ЛИШЕ чипи (ФІЛЬМ/рівень) і заголовок у планці; рядок
// "{done} з {total} сцен" (tPlural/library.progress.scenes) прибраний
// РАЗОМ із unitsDone/unitsTotal-пропсами ЛИШЕ тут — сам ключ і його
// plural-форми (library.progress.scenes.one/.few/.many/.other) лишаються
// в словниках і далі обслуговують library-view.tsx (картки на /cabinet/
// home), той самий tPlural там незмінний.
//
// Задача-фікс "remove the grey level chip from the caption bar" — рівень
// (сірий/напівпрозорий чип "B1") прибраний ЛИШЕ тут, разом із пропсом
// levels (більше нічого в цьому компоненті його не читає) — рівень і
// далі видимий студенту кольоровою пілюлею в FilmAboutBlock
// (MetaPill category="level", film-about-block.tsx, той самий масив
// levels, що передається туди з page.tsx), ЦЕЙ чип тут не був окремим
// спільним компонентом (звичайний <span> у цьому файлі), тож прибрати
// його тут безпечно — ніде інде не зламається.
export function FilmHeaderCard({
  lang,
  title,
  coverUrl,
  coverFocusX,
  coverFocusY,
}: {
  lang: UiLang;
  title: string;
  coverUrl: string | null;
  coverFocusX?: number | null;
  coverFocusY?: number | null;
}) {
  return (
    <div className="film-header-card relative h-full w-full overflow-hidden aspect-[4/3] md:aspect-auto">
      <div className="absolute inset-0">
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- зовнішній R2-URL, next/image вимагав би remotePatterns у next.config
          <img
            src={coverUrl}
            alt=""
            className="h-full w-full object-cover"
            style={{ objectPosition: coverObjectPosition(coverFocusX, coverFocusY) }}
          />
        ) : (
          // Спокійний плейсхолдер у тоні картки (задача "a calm flat
          // placeholder in the card tone") — той самий indigo-градієнт,
          // що був на старій маленькій картинці, планка лишається й тут.
          <div
            className="flex h-full w-full items-center justify-center"
            style={{ background: "linear-gradient(135deg, #2f2c6b, #4b46da)" }}
          >
            <Film size={40} className="text-white" aria-hidden="true" />
          </div>
        )}
      </div>

      {/* py-2 (не py-2.5) — трохи компактніше тепер, коли в чиповому
          рядку лишився лише один чип (ФІЛЬМ), планка не виглядає
          непропорційно високою проти свого вмісту. */}
      <div className="film-header-caption absolute inset-x-0 bottom-0 z-10 flex flex-col gap-1.5 px-4 py-2">
        <span
          className="w-fit rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--cabinet-on-gold)]"
          style={{ background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)" }}
        >
          {t(lang, "library.type.film")}
        </span>

        <h1 className="text-[20px] font-medium leading-tight text-white">{title}</h1>
      </div>
    </div>
  );
}
