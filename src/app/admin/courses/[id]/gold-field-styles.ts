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
  "h-10 w-full rounded-[12px] border border-[#E5E2EE] bg-white px-[14px] text-[15px] text-[#1A1747] placeholder:text-[#9A98B5] focus:outline-none focus:border-[#C9A24A] disabled:opacity-60";

// Задача "task editor labels/helper text" — допоміжний текст ПІД полем
// (не підпис одразу після капітелі-лейбла — той читає CONTENT_FIELD_HINT_
// CLASS, scene-edit-styles.ts): 13px/#7A789A/sans (успадковує font-heading
// з .admin-course-page — явного font-* тут свідомо нема, щоб не
// дублювати механізм спадкування), 6px відступ зверху (під полем).
// НЕ чіпає сайт-широкий HINT_TEXT (typography-styles.ts) — той лишається
// 12px/gray-500 для решти сайту, цей клас лише для карток курс-
// конструктора, де застосовується явно.
//
// Задача "split long gold-caps labels into label + helper" — довгий
// колишній gold-caps "речення-лейбл" тепер ІДЕ сюди (FIELD_HELPER_CLASS),
// а не в FIELD_LABEL_CLASS. leading-[1.4] — задача "task editor density"
// дає точне число (не leading-relaxed=1.625).
//
// Задача-фікс "helper text wraps mid-phrase" — max-w-[72ch] прибрано:
// примушував перенос рядка посеред фрази, навіть коли на рядку лишався
// вільний простір (картка/колонка на десктопі ширша за 72 символи) —
// ширина тепер визначається лише предком (картка/колонка поля), текст
// переноситься, лише коли рядок справді заповнений.
export const FIELD_HELPER_CLASS = "mt-1.5 text-[13px] leading-[1.4] text-[#7A789A]";

// Інлайн-код усередині FIELD_HELPER_CLASS (приклади на кшталт {{vais}},
// {{la vache::корова}}) — моноширинний, світлий indigo-фон, щоб читався як
// код, а не як звичайний текст підказки. whitespace-nowrap — щоб сам
// код-токен (напр. {{chien|chiot::собака}}) не ламався посередині й не
// провокував ранній перенос усього рядка helper-тексту навколо себе.
export const FIELD_HELPER_CODE_CLASS =
  "whitespace-nowrap rounded-[4px] bg-[#F3F1FA] px-[4px] py-[1px] font-mono text-[12px]";
