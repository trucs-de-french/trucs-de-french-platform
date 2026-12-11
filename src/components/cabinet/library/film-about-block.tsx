"use client";

import { useState } from "react";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

// Та сама пілюля, що рівні на FilmHeaderCard (film-header-card.tsx) —
// задача "Pills use the same style as the existing level pills on this
// page" — буквально той самий className, не копія з дрібними
// відмінностями.
const PILL_CLASS =
  "rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white dark:border dark:border-[var(--cabinet-line)] dark:bg-[var(--cabinet-track)] dark:text-[var(--cabinet-ink)]";

// Довжина синопсису (символів), з якої показуємо "Читати далі" —
// приблизно стільки й лишає line-clamp-4 нерозгорнутим, чистий
// евристичний порід, не точний замір рендеру.
const SYNOPSIS_CLAMP_THRESHOLD = 220;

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
  // "year · genres" — задача "year · genres" рядок; порожні частини
  // (немає року чи жодного жанру) просто пропускаються, не плейсхолдер
  // "—" чи подібне (задача "Empty fields are simply hidden").
  const yearGenreLine = [releaseYear ? String(releaseYear) : null, genreLabels.length > 0 ? genreLabels.join(", ") : null]
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  const hasPills = levels.length > 0 || audience.length > 0 || specialTags.length > 0;
  const hasStats = vocabCount > 0 || exerciseCount > 0;
  const showSynopsisToggle = Boolean(synopsis) && synopsis!.length > SYNOPSIS_CLAMP_THRESHOLD;

  return (
    <div className="cabinet-card flex h-full flex-col gap-3 p-4 sm:p-5">
      {hasPills && (
        <div className="flex flex-wrap gap-2">
          {levels.map((level) => (
            <span key={`level-${level}`} className={PILL_CLASS}>
              {level}
            </span>
          ))}
          {audience.map((id) => (
            <span key={`audience-${id}`} className={PILL_CLASS}>
              {t(lang, `film.audience.${id}` as MessageKey)}
            </span>
          ))}
          {specialTags.map((id) => (
            <span key={`tag-${id}`} className={PILL_CLASS}>
              {t(lang, `film.tag.${id}` as MessageKey)}
            </span>
          ))}
        </div>
      )}

      {yearGenreLine && <p className="text-sm text-[var(--cabinet-muted)]">{yearGenreLine}</p>}

      {hasStats && (
        <div className="flex gap-5">
          {vocabCount > 0 && (
            <div>
              <p className="font-body text-lg font-semibold text-[var(--cabinet-ink)]">{vocabCount}</p>
              <p className="text-xs text-[var(--cabinet-muted)]">{t(lang, "library.film.about.words")}</p>
            </div>
          )}
          {exerciseCount > 0 && (
            <div>
              <p className="font-body text-lg font-semibold text-[var(--cabinet-ink)]">{exerciseCount}</p>
              <p className="text-xs text-[var(--cabinet-muted)]">{t(lang, "library.film.about.exercises")}</p>
            </div>
          )}
        </div>
      )}

      {synopsis && (
        <div>
          <h2 className="font-body text-sm font-semibold text-[var(--cabinet-ink)]">
            {t(lang, "library.film.about.heading")}
          </h2>
          <p className={`mt-1 text-sm text-[var(--cabinet-muted)] ${expanded ? "" : "line-clamp-4"}`}>{synopsis}</p>
          {showSynopsisToggle && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="mt-1 font-body text-xs font-semibold text-[var(--cabinet-primary)] underline"
            >
              {t(lang, expanded ? "library.film.about.collapse" : "library.film.about.readMore")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
