"use client";

import { useState } from "react";
import { BarChart3, Users, Calendar, Tag, Sparkles, type LucideIcon } from "lucide-react";
import { t, type MessageKey } from "@/lib/i18n/t";
import { tPlural } from "@/lib/i18n/plural";
import type { UiLang } from "@/lib/ui/product-lang";
import { filmSpecialTagCategory, type FilmPillCategory } from "@/lib/film-metadata";

// Пілюлі метаданих — колір рамки/тексту й іконка за категорією (задача-
// редизайн "approved design"), .film-pill (globals.css) задає лише форму
// (border-style/width/radius/padding/font-size,+ волосяна рамка на
// Retina) — колір/фон/іконка повністю тут, звичайними Tailwind-
// утилітами (border-[#хекс]/text-[#хекс]/bg-[#хекс], dark: поруч) —
// жодного конфлікту з .film-pill (різні властивості, той самий принцип
// "unlayered задає форму, Tailwind задає колір", що вже є по проєкту).
// Темний фон кожної категорії — ~12% тінт того самого кольору рамки
// (задача "fill ~12% tint of the border color, no solid white fill"),
// порахований вручну (rgba від border-кольору, alpha 0.12).
const PILL_CATEGORY_STYLE: Record<FilmPillCategory, { icon: LucideIcon; className: string }> = {
  level: {
    icon: BarChart3,
    className:
      "border-[#4540C8] text-[#2E2A9A] bg-white dark:border-[#8C88F0] dark:text-[#CFCDFB] dark:bg-[rgba(140,136,240,0.12)]",
  },
  audience: {
    icon: Users,
    className:
      "border-[#1F8F72] text-[#0F5B47] bg-white dark:border-[#4FC3A1] dark:text-[#B5EBD9] dark:bg-[rgba(79,195,161,0.12)]",
  },
  season: {
    icon: Calendar,
    className:
      "border-[#D4623F] text-[#8A3A20] bg-white dark:border-[#E8896A] dark:text-[#F5C4B3] dark:bg-[rgba(232,137,106,0.12)]",
  },
  theme: {
    icon: Tag,
    className:
      "border-[#8E3F94] text-[#6B2A7A] bg-white dark:border-[#C27BC9] dark:text-[#EBC8EF] dark:bg-[rgba(194,123,201,0.12)]",
  },
  // Позначки ("Новинка"/"Наш вибір"/"Для всієї родини") — ЄДИНА категорія
  // з золотим тінтованим фоном навіть у світлій темі (задача "gold-
  // tinted fill", решта категорій — білий фон у світлій темі).
  mark: {
    icon: Sparkles,
    className:
      "border-[#C9A24A] text-[#6B4A00] bg-[#FBF3D9] dark:border-[rgba(243,217,139,0.7)] dark:text-[#F3D98B] dark:bg-[rgba(243,217,139,0.12)]",
  },
};

function MetaPill({ category, label }: { category: FilmPillCategory; label: string }) {
  const { icon: Icon, className } = PILL_CATEGORY_STYLE[category];
  return (
    <span className={`film-pill ${className}`}>
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}

// Довжина синопсису (символів), з якої показуємо clamp+"Читати далі" —
// задача "Apply the clamp... only when the synopsis is longer than
// about 600 characters. Short text has no toggle." line-clamp-6
// (Tailwind) — грубий евристичний відповідник для тексту такої довжини,
// не точний замір рендеру (той самий принцип, що раніше з меншим
// порогом/line-clamp-4).
const SYNOPSIS_CLAMP_THRESHOLD = 600;

export function FilmAboutBlock({
  lang,
  levels,
  audience,
  specialTags,
  releaseYear,
  genres,
  vocabCount,
  exerciseCount,
  synopsis,
}: {
  lang: UiLang;
  levels: string[];
  audience: string[];
  specialTags: string[];
  releaseYear: number | null;
  genres: string[];
  vocabCount: number;
  exerciseCount: number;
  synopsis: string | null;
}) {
  const [expanded, setExpanded] = useState(false);

  const genreLabels = genres.map((id) => t(lang, `film.genre.${id}` as MessageKey));
  // "year · genres" — порожні частини (немає року чи жодного жанру)
  // просто пропускаються, не плейсхолдер "—" (задача "Empty fields are
  // simply hidden").
  const yearGenreLine = [releaseYear ? String(releaseYear) : null, genreLabels.length > 0 ? genreLabels.join(", ") : null]
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  const hasPills = levels.length > 0 || audience.length > 0 || specialTags.length > 0;
  const hasStats = vocabCount > 0 || exerciseCount > 0;
  const showSynopsisToggle = Boolean(synopsis) && synopsis!.length > SYNOPSIS_CLAMP_THRESHOLD;

  return (
    // .cabinet-card — та сама світла картка, що FilmHeaderCard поруч
    // (бордер/фон/радіус/тінь, 22px/var(--cabinet-line)); .film-about-
    // dark-accent (globals.css) перебиває ЛИШЕ темну тему (другий клас,
    // вища специфічність за голий .cabinet-card, той самий принцип, що
    // .bilan-stat-card.glass-block-panel) — "indigo background like
    // other dark blocks, 1px gold border... as in the Bilan card" (НЕ
    // --glass-panel-bg: той токен резолвиться лише на .glass-block-panel,
    // тут його не було б на цьому елементі — замість нього той самий
    // плоский літерал, що тіло Bilan-картки, rgba(10,16,48,.82)).
    <div className="cabinet-card film-about-dark-accent flex h-full flex-col gap-3 p-4 sm:p-5">
      {hasPills && (
        <div className="flex flex-wrap gap-2">
          {levels.map((level) => (
            <MetaPill key={`level-${level}`} category="level" label={level} />
          ))}
          {audience.map((id) => (
            <MetaPill key={`audience-${id}`} category="audience" label={t(lang, `film.audience.${id}` as MessageKey)} />
          ))}
          {specialTags.map((id) => (
            <MetaPill
              key={`tag-${id}`}
              category={filmSpecialTagCategory(id)}
              label={t(lang, `film.tag.${id}` as MessageKey)}
            />
          ))}
        </div>
      )}

      {yearGenreLine && <p className="text-sm text-[var(--cabinet-muted)]">{yearGenreLine}</p>}

      {/* Дві статистичні плитки в 2-колоночному гріді (задача "two tiles
          in a 2-column grid") — суцільна заливка, однакова в обох темах
          (задача "Same in both themes"), радіус 14px. Рахуються
          РАЗОМ (не окремо, як раніше) — пара плиток, половина сітки
          без пари виглядала б розірваною. --film-indigo-fill
          (globals.css) — ТОЙ САМИЙ токен, що планка-підпис картки-фото
          (film-header-card.tsx, .film-header-caption) — задача "taken
          from the same token... so they cannot drift": один :root-
          токен, не два окремих hex-літерали. */}
      {hasStats && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-[14px] bg-[var(--film-indigo-fill)] px-3 py-2.5">
            <p className="font-heading text-[28px] font-bold leading-none text-white">{vocabCount}</p>
            <p className="mt-1 text-xs font-semibold text-white/80">
              {tPlural(lang, "library.film.about.words", vocabCount)}
            </p>
          </div>
          <div className="rounded-[14px] bg-[#E8CC7A] px-3 py-2.5">
            <p className="font-heading text-[28px] font-bold leading-none text-[#3A2A00]">{exerciseCount}</p>
            <p className="mt-1 text-xs font-semibold text-[#5A4410]">
              {tPlural(lang, "library.film.about.exercises", exerciseCount)}
            </p>
          </div>
        </div>
      )}

      {/* "Про фільм" — панель окремо від картки-обгортки (.film-about-
          panel, globals.css): світла #FBF6E6, темна — ті самі токени
          "питальної картки" (--card-bg/--card-border), не --glass-panel-
          bg (той токен поза .glass-block-panel резолвиться у світлий
          :root-дефолт, та сама пастка, що вже задокументована по
          globals.css). */}
      {synopsis && (
        <div className="film-about-panel p-3">
          <h2 className="font-heading text-[12px] font-bold uppercase tracking-[0.12em] text-[#8A6A1C] dark:text-[#F3D98B]">
            {t(lang, "library.film.about.heading")}
          </h2>
          <p
            className={`mt-2 text-sm text-[var(--cabinet-muted)] ${
              expanded || !showSynopsisToggle ? "" : "line-clamp-6"
            }`}
            style={{ lineHeight: 1.6 }}
          >
            {synopsis}
          </p>
          {showSynopsisToggle && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="mt-1 font-heading text-xs font-semibold text-[var(--cabinet-primary)] underline"
            >
              {t(lang, expanded ? "library.film.about.collapse" : "library.film.about.readMore")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
