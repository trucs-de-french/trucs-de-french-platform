// Дві картки в кінці сцени ("Попередня сцена"/"Наступна сцена") — звичайний потік
// (НЕ fixed). На десктопі — мініатюра 16:9 з точкою кадрування (той самий
// object-position, що film-scene-row.tsx), чи номер сцени як фолбек; на
// телефоні мініатюра прибрана (sm:block нижче), картки лишаються в один
// ряд (flex-row, не flex-col) із truncate на довгому заголовку. Остання
// сцена — замість "Наступна" картка "До фільму".
//
// .scene-end-card (globals.css) — ЛИШЕ темна тема (задача "DARK theme
// only... Light theme stays exactly as it is"): перебиває border-[var(
// --cabinet-line)]/bg-[var(--cabinet-card-bg)] Tailwind-утиліти нижче
// (--cabinet-line у темній темі — буквально var(--border-blue)=#27338f,
// та сама синя рамка задачі "replace it") на --card-bg (той самий
// синюватий фон, що статкартки BILAN) ПОВЕРХ --glass-panel-bg (картки
// лежать прямо на фото фону сцени, --card-bg сам напівпрозорий) і золоту
// --gold-border-dark-50/--border-card (той самий токен-набір, що рамка
// панелі вправи, .glass-block-panel, globals.css) — світла тема тут
// узагалі не торкається, лише .dark/системна темна пара нижче.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { FilmSceneRow } from "@/lib/cabinet/film-page-data";
import { findAdjacentScenes } from "@/lib/cabinet/scene-adjacent";

function EndCardThumb({ scene }: { scene: FilmSceneRow }) {
  return (
    // scene-header-thumbnail (globals.css) — та сама тонка золота рамка
    // (1px, 0.5px на Retina, однакова в обох темах), що мініатюра в
    // шапці сцени (scene-header-card.tsx) — один клас, не копія кольору
    // (задача "Reuse that class or share its rule"). Клас лише на
    // border (border-radius/розмір тут і далі суто Tailwind-утиліти
    // нижче, незмінні), і на самій ЗОВНІШНІЙ обгортці — тож рамка
    // однаково обводить і img, і фолбек-номер нижче (один контейнер на
    // обидва випадки, другий клас на фолбеку не потрібен).
    <div className="scene-header-thumbnail hidden h-[72px] w-32 shrink-0 overflow-hidden rounded-lg bg-[var(--cabinet-track)] sm:block">
      {scene.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- зовнішній R2-URL, next/image вимагав би remotePatterns
        <img
          src={scene.thumbnailUrl}
          alt=""
          className="h-full w-full object-cover"
          style={{
            objectPosition:
              scene.thumbnailFocusX !== null && scene.thumbnailFocusY !== null
                ? `${scene.thumbnailFocusX}% ${scene.thumbnailFocusY}%`
                : "center",
          }}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-sm font-bold text-[var(--cabinet-muted)]">
          {scene.number}
        </div>
      )}
    </div>
  );
}

function EndCard({ href, label, title, scene }: { href: string; label: string; title: string; scene: FilmSceneRow | null }) {
  return (
    <Link
      href={href}
      className="scene-end-card flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-[var(--cabinet-line)] bg-[var(--cabinet-card-bg)] p-3 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)] dark:shadow-none"
    >
      {scene && <EndCardThumb scene={scene} />}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[var(--cabinet-muted)]">{label}</p>
        <p className="mt-0.5 truncate text-sm font-semibold text-[var(--cabinet-ink)]">{title}</p>
      </div>
    </Link>
  );
}

export function SceneEndNav({
  lang,
  productId,
  scenes,
  currentSceneId,
}: {
  lang: UiLang;
  productId: string;
  scenes: FilmSceneRow[];
  currentSceneId: string;
}) {
  const currentExists = scenes.some((s) => s.id === currentSceneId);
  if (!currentExists) return null;

  const { previous, next, isLast } = findAdjacentScenes(scenes, currentSceneId);

  return (
    <div className="scene-cabinet-surface mt-8 flex flex-row gap-3">
      {previous && (
        <EndCard href={previous.href!} label={t(lang, "scene.end.previousScene")} title={previous.title} scene={previous} />
      )}
      {isLast ? (
        <Link
          href={`/cabinet/library/${productId}`}
          className="scene-end-card flex min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl border border-[var(--cabinet-line)] bg-[var(--cabinet-card-bg)] p-3 text-sm font-semibold text-[var(--cabinet-ink)] shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)] dark:shadow-none"
        >
          {t(lang, "scene.end.backToFilm")}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      ) : (
        next && <EndCard href={next.href!} label={t(lang, "scene.end.nextScene")} title={next.title} scene={next} />
      )}
    </div>
  );
}
