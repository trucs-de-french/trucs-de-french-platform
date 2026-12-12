"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { INPUT_BORDER } from "@/lib/input-styles";
import { CardTitle } from "@/components/cabinet/card-title";
import {
  FILM_AUDIENCE,
  FILM_SPECIAL_TAG_GROUPS,
  FILM_GENRES,
  FILM_RELEASE_YEAR_MIN,
  FILM_RELEASE_YEAR_MAX,
  FILM_SYNOPSIS_MAX_LENGTH,
  filmSpecialTagCategory,
  type FilmPillCategory,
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

// Категорія пілюлі цієї форми — ТІ САМІ категорії, що студентська
// FilmPillCategory (film-metadata.ts), плюс "genre" (студентська сторінка
// жанри пілюлями не показує взагалі, лише текстовим рядком, тож для них
// там немає категорії — тут вона своя, суто адмінська). "level" із
// спільного типу тут ніколи не застосовується (ця картка не керує
// рівнями), лишений у мапі нижче лише для повноти Record-типу.
type PillCategory = FilmPillCategory | "genre";
const PILL_CATEGORY_CLASS: Record<PillCategory, string> = {
  level: "meta-pill-genre",
  audience: "meta-pill-audience",
  season: "meta-pill-season",
  theme: "meta-pill-theme",
  mark: "meta-pill-mark",
  genre: "meta-pill-genre",
};

// Чипи-мультиселект для одного name — той самий паттерн, що "Рівні" в
// level-ui-lang-fields.tsx (чіпи + приховані input-и, по одному на
// обране значення). Кілька екземплярів з ОДНИМ name (спецтеги: три
// групи, одне й те саме name="special_tags") коректно агрегуються
// formData.getAll на сервері — кожен екземпляр лише своя підмножина
// id-ів, незалежний стан.
//
// category — або одна категорія для всього списку (Аудиторія/Жанри), або
// функція id → категорія (Спеціальні теги: кожен id своя категорія,
// filmSpecialTagCategory — ТА САМА функція, що студентська сторінка
// фільму, "do not duplicate the mapping"). aria-pressed керує кольором/
// чеком через CSS-атрибутний селектор (.meta-pill[aria-pressed="true"],
// globals.css) — жодного окремого класу "вибрано" не потрібно.
function MultiSelectChips({
  name,
  ids,
  labels,
  initial,
  category,
}: {
  name: string;
  ids: readonly string[];
  labels: Record<string, string>;
  initial: string[];
  category: PillCategory | ((id: string) => PillCategory);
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
          const cat = typeof category === "function" ? category(id) : category;
          return (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              aria-pressed={active}
              className={`meta-pill ${PILL_CATEGORY_CLASS[cat]}`}
            >
              <Check size={12} strokeWidth={3.2} className="meta-pill-check" aria-hidden="true" />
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
    <div className="cabinet-card flex flex-col gap-3 p-5">
      <CardTitle>Метадані фільму</CardTitle>

      <div className="flex flex-col gap-1">
        <label className="field-label">Аудиторія</label>
        <MultiSelectChips
          name="audience"
          ids={FILM_AUDIENCE}
          labels={AUDIENCE_LABELS}
          initial={initialAudience}
          category="audience"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="field-label">Спеціальні теги</label>
        {FILM_SPECIAL_TAG_GROUPS.map((g) => {
          // Категорія всіх id в межах однієї групи завжди однакова (сама
          // група ВИЗНАЧАЄ категорію, filmSpecialTagCategory(g.ids[0]) —
          // той самий довільний представник підійде для будь-якого id
          // цієї групи) — жодної власної мапи "група → категорія" тут,
          // щоб не дублювати ту, що вже в film-metadata.ts.
          const groupCategory = filmSpecialTagCategory(g.ids[0]);
          return (
            <div key={g.group} className="flex flex-col gap-1">
              <span className={`meta-group-heading ${PILL_CATEGORY_CLASS[groupCategory]}`}>
                {TAG_GROUP_LABELS[g.group]}
              </span>
              <MultiSelectChips
                name="special_tags"
                ids={g.ids}
                labels={TAG_LABELS}
                initial={initialSpecialTags}
                category={filmSpecialTagCategory}
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-1">
        <label className="field-label">Жанри</label>
        <MultiSelectChips
          name="genres"
          ids={FILM_GENRES}
          labels={GENRE_LABELS}
          initial={initialGenres}
          category="genre"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="field-label">Рік випуску</label>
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
        <label className="field-label">Синопсис (укр)</label>
        <textarea
          name="synopsis_uk"
          defaultValue={initialSynopsisUk ?? ""}
          maxLength={FILM_SYNOPSIS_MAX_LENGTH}
          rows={4}
          className={`${INPUT_BORDER} px-3 py-2`}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="field-label">Синопсис (fr)</label>
        <textarea
          name="synopsis_fr"
          defaultValue={initialSynopsisFr ?? ""}
          maxLength={FILM_SYNOPSIS_MAX_LENGTH}
          rows={4}
          className={`${INPUT_BORDER} px-3 py-2`}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="field-label">Синопсис (en)</label>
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
