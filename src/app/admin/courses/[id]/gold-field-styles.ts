// Спільні "variant A" стилі поля — задача "the scene edit page, approved
// design": лейбл поля (ідентичний .admin-course-page .field-label,
// globals.css — golinner-капітелі з волосяною лінією, задача просить
// РІВНО той самий стиль, що вже є на картці курсу) і рамка інпуту/select
// (height 40px, border #E5E2EE, radius 12px, bg білий, text 15px
// #1A1747 — у наявних INPUT_BORDER/LABEL_TEXT (input-styles.ts/
// typography-styles.ts) немає такого запечного розміру, обидва свідомо
// БЕЗ фіксованої висоти, щоб не плодити варіанти для кожного наявного
// місця на сайті).
//
// FIELD_LABEL_CLASS — лише рядок "field-label": клас СКОПОВАНИЙ під
// .admin-course-page (globals.css, спільний з карткою "Фон сцен курсу"/
// "Метадані фільму" на page.tsx) — резолвиться лише коли предок-елемент
// має клас admin-course-page (сторінка сцени додає його на кореневий
// <div>, той самий принцип, що course page.tsx). Жодного нового CSS.
export const FIELD_LABEL_CLASS = "field-label";

export const GOLD_INPUT_CLASS =
  "h-10 w-full rounded-[12px] border border-[#E5E2EE] bg-white px-[14px] text-[15px] text-[#1A1747] focus:outline-none focus:border-[#C9A24A] disabled:opacity-60";
