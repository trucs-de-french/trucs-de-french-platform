"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireTeacher, requireTeacherOrThrow } from "@/lib/auth/require-teacher";
import { PREVIEW_COOKIE, previewCookieOptions } from "@/lib/course-preview";
import type { ActionState } from "@/lib/action-state";
import { validateR2ImageUrl, validateHexColor } from "@/lib/validate-r2-url";
import { CEFR_LEVELS, normalizeUiLang } from "@/lib/ui/product-lang";
import {
  validFilmAudience,
  validFilmSpecialTags,
  validFilmGenres,
  validFilmReleaseYear,
  validFilmSynopsis,
} from "@/lib/film-metadata";

// Чіпи рівнів шлють лише значення з CEFR_LEVELS, але formData завжди
// довільний текст з мережі — фільтруємо, а не довіряємо клієнту (той самий
// принцип, що вже є для level/type нижче).
function extractLevels(formData: FormData): string[] {
  const allowed = new Set<string>(CEFR_LEVELS);
  return formData
    .getAll("levels")
    .filter((v): v is string => typeof v === "string" && allowed.has(v));
}

// Той самий принцип, що resolveAudioUrl/resolveImageUrl у
// admin/tasks/actions.ts — файл, щойно завантажений через FileUpload,
// перекриває текстове поле з URL, якщо файл обрано. Параметризовано
// назвами полів — ОДНА функція для основної (cover_image_url/
// cover_image_file_url) і широкої (cover_wide_url/cover_wide_file_url,
// задача "add an optional second, wide course cover") обкладинок.
function resolveCoverUrl(formData: FormData, urlField: string, fileField: string): string | null {
  const uploadedUrl = (formData.get(fileField) as string) || "";
  return uploadedUrl || (formData.get(urlField) as string) || null;
}
function resolveCoverImageUrl(formData: FormData): string | null {
  return resolveCoverUrl(formData, "cover_image_url", "cover_image_file_url");
}
// Широка (2.5:1) обкладинка — опційна, "Прибрати" на ній (allowRemove,
// CoverFocusField) лишає urlValue порожнім рядком -> тут резолвиться в
// null, той самий шлях очищення, що typed-URL-поле основної обкладинки
// вже має (просто стерти текст), без окремої серверної дії видалення.
function resolveCoverWideUrl(formData: FormData): string | null {
  return resolveCoverUrl(formData, "cover_wide_url", "cover_wide_file_url");
}

// Точка фокусу обкладинки (0079_cover_focus_point.sql) — не довіряємо
// прихованим полям форми напряму (ті самі літерали, що на клієнті, але
// клієнт довільний): затискаємо 0..100 і округлюємо до 0.1, 50 (центр)
// за замовчуванням, якщо поля немає чи воно не число.
function validCoverFocus(raw: FormDataEntryValue | null): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 50;
  return Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
}

export async function createProduct(formData: FormData) {
  const { supabase } = await requireTeacherOrThrow();

  const type = formData.get("type") as string;

  const { data: product, error } = await supabase
    .from("products")
    .insert({
      type,
      // level стосується лише DELF — поле рендериться (і, отже, шле щось у
      // formData) лише коли обрано type="delf" (CourseTypeFields), але
      // перевіряємо ще й тут, а не лише довіряємо клієнту.
      level: type === "delf" ? (formData.get("level") as string) || null : null,
      levels: extractLevels(formData),
      ui_lang: normalizeUiLang(formData.get("ui_lang")),
      title: formData.get("title") as string,
      description: (formData.get("description") as string) || null,
      price: Number(formData.get("price") || 0),
      cover_image_url: resolveCoverImageUrl(formData),
    })
    .select()
    .single();

  if (error || !product) {
    redirect(`/admin/courses/new?error=${encodeURIComponent(error?.message ?? "Помилка")}`);
  }

  redirect(`/admin/courses/${product.id}`);
}

export async function updateProduct(
  productId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  // "Опис" — у формі лише для DELF (задача "remove the Опис field for
  // film, keep it where students still see it" — film-студентська
  // сторінка description більше ніде не показує, DELF-сторінка курсу й
  // карусель "Нове в бібліотеці" показують). formData.has, НЕ
  // formData.get(...)||null: для фільму поля в DOM нема взагалі, тож
  // .get завжди повернув би null і стер би вже збережений текст — без
  // ключа в update-об'єкті просто не чіпає колонку.
  const descriptionPatch = formData.has("description")
    ? { description: (formData.get("description") as string) || null }
    : {};

  const { error } = await supabase
    .from("products")
    .update({
      title: formData.get("title") as string,
      ...descriptionPatch,
      price: Number(formData.get("price") || 0),
      cover_image_url: resolveCoverImageUrl(formData),
      cover_focus_x: validCoverFocus(formData.get("cover_focus_x")),
      cover_focus_y: validCoverFocus(formData.get("cover_focus_y")),
      cover_wide_url: resolveCoverWideUrl(formData),
      cover_wide_focus_x: validCoverFocus(formData.get("cover_wide_focus_x")),
      cover_wide_focus_y: validCoverFocus(formData.get("cover_wide_focus_y")),
      // type незмінний після створення (форма його не показує), тож поле
      // level рендериться лише для вже-DELF продуктів — для film-продуктів
      // його просто нема у formData, і сюди пише null (коректно й так).
      level: (formData.get("level") as string) || null,
      levels: extractLevels(formData),
      ui_lang: normalizeUiLang(formData.get("ui_lang")),
      // Метадані фільму (0078_film_metadata.sql) — рендеряться у формі
      // лише для type="film" ([id]/page.tsx), для DELF-продуктів formData
      // просто не має цих ключів, і сервер пише порожні/null значення
      // (ті самі, що колонки й так мають за замовчуванням) — безпечно,
      // DELF їх не читає. Валідація списків — той самий принцип, що
      // extractLevels вище: клієнту не довіряємо, фільтруємо проти
      // фіксованого списку.
      audience: validFilmAudience(formData.getAll("audience") as string[]),
      special_tags: validFilmSpecialTags(formData.getAll("special_tags") as string[]),
      genres: validFilmGenres(formData.getAll("genres") as string[]),
      release_year: validFilmReleaseYear(formData.get("release_year")),
      synopsis_uk: validFilmSynopsis(formData.get("synopsis_uk")),
      synopsis_fr: validFilmSynopsis(formData.get("synopsis_fr")),
      synopsis_en: validFilmSynopsis(formData.get("synopsis_en")),
    })
    .eq("id", productId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// Фон студентських сторінок сцени — ОДИН на курс (не на сцену), окрема
// форма/дія від updateProduct вище: інше смислове групування (вигляд
// сторінки сцени, не дані курсу), і щоб збереження назви/ціни не залежало
// від валідності URL картинок. Валідація ТУТ (перед записом) — та сама
// функція, що і при рендері (scene-background.tsx): жодному значенню з
// формди не довіряємо напряму, навіть щойно завантаженому через FileUpload
// (FileUpload сам пише лише R2-урл, але сервер усе одно перевіряє origin/
// розширення/відсутність query, а не просто "непорожній рядок").
export async function updateProductBackground(
  productId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const desktopRaw = (formData.get("background_desktop_url") as string) || "";
  const mobileRaw = (formData.get("background_mobile_url") as string) || "";
  const colorRaw = (formData.get("background_fill_color") as string) || "";

  const desktopUrl = desktopRaw ? validateR2ImageUrl(desktopRaw) : null;
  if (desktopRaw && !desktopUrl) {
    return { ok: false, error: "Картинка фону для комп'ютера — недійсне посилання." };
  }
  const mobileUrl = mobileRaw ? validateR2ImageUrl(mobileRaw) : null;
  if (mobileRaw && !mobileUrl) {
    return { ok: false, error: "Банер фону для телефона/планшета — недійсне посилання." };
  }
  const fillColor = colorRaw ? validateHexColor(colorRaw) : null;
  if (colorRaw && !fillColor) {
    return { ok: false, error: "Колір заливки має бути у форматі #RRGGBB." };
  }

  const { error } = await supabase
    .from("products")
    .update({
      background_desktop_url: desktopUrl,
      background_mobile_url: mobileUrl,
      background_fill_color: fillColor,
    })
    .eq("id", productId);

  if (error) return { ok: false, error: error.message };

  // layout — а не конкретна сторінка: оновлює ВСІ сцени курсу одразу
  // (фон курсовий, не посценний), без потреби знати/перелічувати sceneId.
  revalidatePath(`/courses/${productId}`, "layout");

  return { ok: true };
}

export async function togglePublish(productId: string, next: boolean) {
  const { supabase } = await requireTeacherOrThrow();
  const { error } = await supabase
    .from("products")
    .update({ is_published: next })
    .eq("id", productId);

  if (error) {
    redirect(`/admin/courses/${productId}?error=${encodeURIComponent(error.message)}`);
  }
}

export async function toggleArchive(productId: string, next: boolean) {
  const { supabase } = await requireTeacherOrThrow();
  const { error } = await supabase
    .from("products")
    .update({ archived_at: next ? new Date().toISOString() : null })
    .eq("id", productId);

  if (error) {
    redirect(`/admin/courses/${productId}?error=${encodeURIComponent(error.message)}`);
  }
}

// "Переглянути як студент" — прив'язуємо куку до конкретного productId, щоб
// перегляд іншого курсу без явного натискання кнопки на ньому лишався
// звичайним вчительським доступом (детальніше — @/lib/course-preview).
// Усі місця виклику прив'язують ОБИДВА параметри через .bind() (навіть
// коли path не потрібен — тоді явно undefined) — <form action={fn}>
// дописує FormData ще одним аргументом при виклику; якби path лишався
// неприв'язаним, FormData потрапила б саме туди.
export async function startStudentPreview(productId: string, path?: string) {
  const { supabase } = await requireTeacherOrThrow();
  const cookieStore = await cookies();
  cookieStore.set(PREVIEW_COOKIE, productId, previewCookieOptions);
  if (path) redirect(path);
  // Без явного path (кнопка "Переглянути як студент" на огляді курсу) —
  // фільм веде на нову студентську сторінку фільму (/cabinet/library/[id],
  // та сама сторінка, куди веде "Продовжити"/"Почати" з бібліотеки), DELF
  // лишається на /courses/[id] (своя структура, без сторінки фільму).
  // Той самий teacher-клієнт із requireTeacherOrThrow() — is_teacher() у
  // products_select бачить рядок незалежно від is_published/archived_at.
  const { data: product } = await supabase.from("products").select("type").eq("id", productId).single();
  redirect(product?.type === "film" ? `/cabinet/library/${productId}` : `/courses/${productId}`);
}

// Без redirect — для прямого виклику з клієнтського компонента (не через
// <form action>), коли навігацію (напр. відкриття нової вкладки без втрати
// поточної сторінки) веде сам клієнт, а не сервер-екшн.
export async function setStudentPreviewCookie(productId: string) {
  await requireTeacherOrThrow();
  const cookieStore = await cookies();
  cookieStore.set(PREVIEW_COOKIE, productId, previewCookieOptions);
}

export async function endStudentPreview(productId: string) {
  await requireTeacherOrThrow();
  const cookieStore = await cookies();
  cookieStore.delete(PREVIEW_COOKIE);
  redirect(`/admin/courses/${productId}`);
}

// Каскадне безповоротне видалення — уся схема вже on delete cascade
// (products → scenes/tasks/materials → scene_links/games/progress/mistakes),
// тож звичайний DELETE, без окремого RPC. Архівування лишається
// обов'язковим проміжним кроком: сервер сам перевіряє archived_at, а не
// довіряє тому, що кнопка прихована на клієнті.
export async function deleteProductPermanently(productId: string) {
  const { supabase } = await requireTeacherOrThrow();

  const { data: product } = await supabase
    .from("products")
    .select("archived_at")
    .eq("id", productId)
    .single();

  if (!product?.archived_at) {
    redirect(
      `/admin/courses/${productId}?error=${encodeURIComponent(
        "Видалити назавжди можна лише архівований курс"
      )}`
    );
  }

  const { error } = await supabase.from("products").delete().eq("id", productId);

  if (error) {
    redirect(`/admin/courses/${productId}?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/admin/courses");
}
