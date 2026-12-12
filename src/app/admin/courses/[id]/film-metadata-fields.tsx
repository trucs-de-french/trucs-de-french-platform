"use client";

import { useState } from "react";
import { LABEL_TEXT, CARD_GROUP_LABEL } from "@/lib/typography-styles";
import { BUTTON_PRIMARY_SM, BUTTON_SECONDARY_SM } from "@/lib/button-styles";
import { INPUT_BORDER } from "@/lib/input-styles";
import {
  FILM_AUDIENCE,
  FILM_SPECIAL_TAG_GROUPS,
  FILM_GENRES,
  FILM_RELEASE_YEAR_MIN,
  FILM_RELEASE_YEAR_MAX,
  FILM_SYNOPSIS_MAX_LENGTH,
} from "@/lib/film-metadata";

const AUDIENCE_LABELS: Record<string, string> = {
  children: "Діти",
  teens: "Підлітки",
  adults: "Дорослі",
};

const TAG_GROUP_LABELS: Record<string, string> = {
  seasons: "Сезони",
  themes: "Теми",
  marks: "Позначки",
};

const TAG_LABELS: Record<string, string> = {
  christmas: "Різдво",
  new_year: "Новий рік",
  halloween: "Гелловін",
  valentine: "День святого Валентина",
  easter: "Великдень",
  summer: "Літо",
  holidays: "Канікули",
  back_to_school: "Знову до школи",
  family: "Родина",
  friendship: "Дружба",
  love: "Кохання",
  school: "Школа",
  travel: "Подорожі",
  food: "Їжа",
  music: "Музика",
  sport: "Спорт",
  animals: "Тварини",
  art: "Мистецтво",
  new: "Новинка",
  our_pick: "Наш вибір",
  family_friendly: "Для всієї родини",
};

const GENRE_LABELS: Record<string, string> = {
  comedy: "комедія",
  drama: "драма",
  adventure: "пригоди",
  animation: "анімація",
  fantasy: "фентезі",
  melodrama: "мелодрама",
  detective: "детектив",
  biography: "біографія",
  musical: "мюзикл",
  family: "сімейний",
};

// Чипи-мультиселект для одного name — той самий паттерн, що "Рівні" в
// level-ui-lang-fields.tsx (чіпи + приховані input-и, по одному на
// обране значення). Кілька екземплярів з ОДНИМ name (спецтеги: три
// групи, одне й те саме name="special_tags") коректно агрегуються
// formData.getAll на сервері — кожен екземпляр лише своя підмножина
// id-ів, незалежний стан.
function MultiSelectChips({
  name,
  ids,
  labels,
  initial,
}: {
  name: string;
  ids: readonly string[];
  labels: Record<string, string>;
  initial: string[];
}) {
  const [selected, setSelected] = useState<string[]>(() => initial.filter((v) => ids.includes(v)));

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {ids.map((id) => {
          const active = selected.includes(id);
          return (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              aria-pressed={active}
              className={active ? BUTTON_PRIMARY_SM : BUTTON_SECONDARY_SM}
            >
              {labels[id] ?? id}
            </button>
          );
        })}
      </div>
      {selected.map((id) => (
        <input key={id} type="hidden" name={name} value={id} />
      ))}
    </>
  );
}

export function FilmMetadataFields({
  initialAudience,
  initialSpecialTags,
  initialGenres,
  initialReleaseYear,
  initialSynopsisUk,
  initialSynopsisFr,
  initialSynopsisEn,
}: {
  initialAudience: string[];
  initialSpecialTags: string[];
  initialGenres: string[];
  initialReleaseYear: number | null;
  initialSynopsisUk: string | null;
  initialSynopsisFr: string | null;
  initialSynopsisEn: string | null;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-gray-100 bg-white p-4 shadow-sm dark:border-neutral-700 dark:bg-neutral-800">
      <p className={CARD_GROUP_LABEL}>Метадані фільму</p>

      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>Аудиторія</label>
        <MultiSelectChips name="audience" ids={FILM_AUDIENCE} labels={AUDIENCE_LABELS} initial={initialAudience} />
      </div>

      <div className="flex flex-col gap-2">
        <label className={LABEL_TEXT}>Спеціальні теги</label>
        {FILM_SPECIAL_TAG_GROUPS.map((g) => (
          <div key={g.group} className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-gray-500 dark:text-neutral-400">{TAG_GROUP_LABELS[g.group]}</span>
            <MultiSelectChips name="special_tags" ids={g.ids} labels={TAG_LABELS} initial={initialSpecialTags} />
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>Жанри</label>
        <MultiSelectChips name="genres" ids={FILM_GENRES} labels={GENRE_LABELS} initial={initialGenres} />
      </div>

      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>Рік випуску</label>
        <input
          name="release_year"
          type="number"
          min={FILM_RELEASE_YEAR_MIN}
          max={FILM_RELEASE_YEAR_MAX}
          defaultValue={initialReleaseYear ?? ""}
          className={`${INPUT_BORDER} px-3 py-2 sm:w-40`}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>Синопсис (укр)</label>
        <textarea
          name="synopsis_uk"
          defaultValue={initialSynopsisUk ?? ""}
          maxLength={FILM_SYNOPSIS_MAX_LENGTH}
          rows={4}
          className={`${INPUT_BORDER} px-3 py-2`}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>Синопсис (fr)</label>
        <textarea
          name="synopsis_fr"
          defaultValue={initialSynopsisFr ?? ""}
          maxLength={FILM_SYNOPSIS_MAX_LENGTH}
          rows={4}
          className={`${INPUT_BORDER} px-3 py-2`}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>Синопсис (en)</label>
        <textarea
          name="synopsis_en"
          defaultValue={initialSynopsisEn ?? ""}
          maxLength={FILM_SYNOPSIS_MAX_LENGTH}
          rows={4}
          className={`${INPUT_BORDER} px-3 py-2`}
        />
      </div>
    </div>
  );
}
