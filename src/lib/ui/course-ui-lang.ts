import { normalizeUiLang, type UiLang } from "./product-lang";

// Ефективна мова інтерфейсу сторінок ФІЛЬМУ (сцена /courses/[productId]/
// scenes/[sceneId] і матеріали /courses/[productId]/materials/[materialId]
// для product.type === "film") — явний вибір студента
// (profiles.course_ui_lang, 0077_profiles_course_ui_lang.sql), якщо він
// колись обирав мову БУДЬ-ДЕ (кожен виклик setCabinetUiLang пише ОБИДВІ
// колонки, cabinet/actions.ts — тож "обирав у кабінеті" теж рахується);
// інакше фолбек на products.ui_lang (мова-дефолт курсу, обрана вчителькою
// в адмінці, level-ui-lang-fields.tsx). DELF-сторінки й тести ЦЮ функцію
// НЕ викликають — лишаються на products.ui_lang напряму, як і раніше
// (задача явно вимагає "DELF pages and tests keep their current
// behaviour").
export function resolveFilmUiLang(
  courseUiLangOverride: string | null | undefined,
  productUiLang: string | null | undefined
): UiLang {
  return normalizeUiLang(courseUiLangOverride ?? productUiLang);
}
