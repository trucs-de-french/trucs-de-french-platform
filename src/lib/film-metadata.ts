// Стабільні id-и метаданих фільму (products.audience/special_tags/genres,
// 0078_film_metadata.sql) — ОДНЕ джерело правди для адмінської форми
// (admin/courses/[id]/film-metadata-fields.tsx, валідація списків) і
// студентської сторінки фільму (пілюлі, /cabinet/library/[productId]) —
// самі значення НІКОЛИ не локалізований текст, лише ключ; людський текст —
// в i18n-словниках (film.audience.*/film.tag.*/film.genre.*, uk/fr/en).
export const FILM_AUDIENCE = ["children", "teens", "adults"] as const;
export type FilmAudience = (typeof FILM_AUDIENCE)[number];

// Групи — лише для адмінської форми (заголовки секцій "Сезони"/"Теми"/
// "Позначки"); у БД (special_tags) усі id лежать в ОДНОМУ плоскому
// масиві, групи не зберігаються.
export const FILM_SPECIAL_TAG_GROUPS = [
  {
    group: "seasons",
    ids: ["christmas", "new_year", "halloween", "valentine", "easter", "summer", "holidays", "back_to_school"],
  },
  {
    group: "themes",
    ids: ["family", "friendship", "love", "school", "travel", "food", "music", "sport", "animals", "art"],
  },
  { group: "marks", ids: ["new", "our_pick", "family_friendly"] },
] as const;

export const FILM_SPECIAL_TAGS = FILM_SPECIAL_TAG_GROUPS.flatMap((g) => g.ids);
export type FilmSpecialTag = (typeof FILM_SPECIAL_TAGS)[number];

// Категорія пілюлі (студентська сторінка фільму, FilmAboutBlock) —
// визначає колір рамки/тексту й іконку (сама розмальовка — в компоненті,
// тут лише ЄДИНЕ джерело правди "який id belongs до якої категорії", щоб
// адмінська форма (групи вище) і студентська сторінка (пілюлі) ніколи не
// розійшлись у класифікації одного й того ж id. "level"/"audience" не
// потребують мапи — вони й так приходять окремими пропсами (levels[]/
// audience[]), лише special_tags змішані в ОДНОМУ плоскому масиві в БД.
export type FilmPillCategory = "level" | "audience" | "season" | "theme" | "mark";

const SPECIAL_TAG_GROUP_CATEGORY: Record<(typeof FILM_SPECIAL_TAG_GROUPS)[number]["group"], FilmPillCategory> = {
  seasons: "season",
  themes: "theme",
  marks: "mark",
};

const SPECIAL_TAG_CATEGORY_BY_ID = new Map<string, FilmPillCategory>(
  FILM_SPECIAL_TAG_GROUPS.flatMap((g) => g.ids.map((id) => [id, SPECIAL_TAG_GROUP_CATEGORY[g.group]] as const))
);

export function filmSpecialTagCategory(id: string): FilmPillCategory {
  return SPECIAL_TAG_CATEGORY_BY_ID.get(id) ?? "theme";
}

export const FILM_GENRES = [
  "comedy",
  "drama",
  "adventure",
  "animation",
  "fantasy",
  "melodrama",
  "detective",
  "biography",
  "musical",
  "family",
] as const;
export type FilmGenre = (typeof FILM_GENRES)[number];

export function validFilmAudience(values: string[]): string[] {
  const allowed = new Set<string>(FILM_AUDIENCE);
  return values.filter((v) => allowed.has(v));
}

export function validFilmSpecialTags(values: string[]): string[] {
  const allowed = new Set<string>(FILM_SPECIAL_TAGS);
  return values.filter((v) => allowed.has(v));
}

export function validFilmGenres(values: string[]): string[] {
  const allowed = new Set<string>(FILM_GENRES);
  return values.filter((v) => allowed.has(v));
}

export const FILM_RELEASE_YEAR_MIN = 1888;
export const FILM_RELEASE_YEAR_MAX = 2100;

// Рік випуску — null, якщо поле порожнє чи поза допустимим діапазоном
// (той самий check, що products_release_year_check, 0078_film_metadata.sql) —
// сервер не довіряє formData напряму, той самий принцип, що extractLevels.
export function validFilmReleaseYear(raw: FormDataEntryValue | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < FILM_RELEASE_YEAR_MIN || n > FILM_RELEASE_YEAR_MAX) return null;
  return n;
}

export const FILM_SYNOPSIS_MAX_LENGTH = 2000;

// Синопсис — null, якщо порожній чи довший за check у БД (ОБРІЗАТИ
// мовчки небезпечно — студент побачив би інший текст, ніж вчителька
// набрала, тож просто null при перевищенні, форма сама має maxLength).
export function validFilmSynopsis(raw: FormDataEntryValue | null): string | null {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return null;
  return value.length <= FILM_SYNOPSIS_MAX_LENGTH ? value : null;
}
