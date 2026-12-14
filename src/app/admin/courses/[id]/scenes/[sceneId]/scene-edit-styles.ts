// Стилі "approved design" редизайну сторінки "Редагування сцени" —
// літеральні hex, той самий принцип, що вже на page.tsx/scene-drag-list.tsx
// (TYPE_PILL/ACTION_PILL_*/картка сцени): жодного --cabinet-* токена, щоб
// не залежати від того, чи резолвиться той у якомусь конкретному скоупі.
// Світла тема/українська лише (CLAUDE.md "the course constructor... Light
// theme and Ukrainian only") — навмисно БЕЗ dark:-варіантів, той самий
// вибір, що вже зробила ACTION_PILL_*/TYPE_PILL на page.tsx.

// Картка "Основна інформація" (об'єднує колишні "Назва сцени"+"Коротка
// назва" і "Картинка сцени") — той самий бордер/тінь, що плитка сцени
// (scene-drag-list.tsx), лише трохи більший радіус (24 проти 22) і explicit
// padding замість суцільного p-[14px] плитки.
export const SCENE_CARD_CLASS =
  "rounded-[24px] border-[1.5px] border-[#E8D9A6] bg-white p-[20px_22px_22px] shadow-[0_2px_10px_rgba(120,100,40,0.08)]";

// Заголовок картки (21px/800/#1A1747) + золота риска 44x4 під текстом —
// той самий принцип (окремий <div>-риска, не ::after), що вже "Сцени" на
// page.tsx (h2 28px + риска 56x5) — просто менший розмір картки, не
// секції сторінки.
export const SCENE_CARD_TITLE_CLASS = "text-[21px] font-extrabold text-[#1A1747]";
export const GOLD_UNDERLINE_SM_STYLE = {
  background: "linear-gradient(90deg, #E8CC7A, #D9B95E)",
} as const;

// Пілюля-тогл "Згорнути всі"/"Розгорнути всі" (над блоками) і "Згорнути"
// усередині картки блоку — РІВНО той самий вигляд в обох місцях (задача,
// п.4 "Згорнути — a 36px pill like the toggle pills above").
export const TOGGLE_PILL_CLASS =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-[#C9C7F0] bg-[#EEEDFB] px-3 text-[13.5px] font-bold text-[#2E2A9A] hover:bg-[#e4e2f9] disabled:cursor-not-allowed disabled:opacity-50";

// Картка одного блоку сцени (Відео/Скрипт/Вокабуляр/Практика/Завдання і
// довільні content-блоки) — той самий бордер/радіус/тінь, що SCENE_CARD_
// CLASS вище (узгоджено з карткою "Основна інформація"), лише менший
// радіус (22, як плитка сцени) і без власного padding (padding — лише на
// заголовку/тілі окремо нижче, бо колірна ліва смуга має йти по всій
// висоті картки, від краю до краю, без відступу).
export const BLOCK_CARD_CLASS =
  "overflow-hidden rounded-[22px] border-[1.5px] border-[#E8D9A6] bg-white shadow-[0_2px_8px_rgba(120,100,40,0.08)]";

export const BLOCK_HEADER_CLASS =
  "flex min-h-[60px] items-center gap-3 p-[12px_16px_12px_12px]";

export const BLOCK_BODY_CLASS = "border-t-[0.5px] border-[#EDE6CE] p-[2px_18px_20px]";

export const BLOCK_COLLAPSE_BTN_CLASS =
  "flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#EEEDFB] text-[#2E2A9A] hover:bg-[#e4e2f9]";

// Колір за типом блоку (ліва смуга 7px + плитка іконки, тінтована) —
// задача "keep the existing mapping from block type to color, just
// recolor to these values; unknown types use #4540C8" — той самий 5-
// елементний розподіл (video/script/vocab/link="Практика"/task=
// "Завдання"), що BLOCK_COLORS у scene-block-list.tsx, лише нові hex;
// довільні content-блоки (SCENE_CONTENT_BLOCK_*, інший домен іконок/
// кольорів) мовою цієї задачі — "any other block type", тобто "unknown".
export const BLOCK_TYPE_ACCENT: Record<string, { color: string; tint: string }> = {
  video: { color: "#7C5CE0", tint: "#EFEAFD" },
  script: { color: "#2FA89A", tint: "#DDF3EF" },
  vocab: { color: "#D4623F", tint: "#FCEBE4" },
  link: { color: "#1F8F72", tint: "#E3F5EE" },
  task: { color: "#E39A1C", tint: "#FDF0D8" },
};
export const BLOCK_TYPE_ACCENT_UNKNOWN = { color: "#4540C8", tint: "#EEEDFB" };

// "+ Додати блок" — та сама пунктирна "нова сцена"-плитка (scene-drag-
// list.tsx), лише на всю ширину й фіксованої висоти (не min-h картки),
// задача п.5.
export const ADD_BLOCK_PLATE_CLASS =
  "mt-[14px] flex h-[62px] w-full items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-[#D9B95E] bg-[rgba(251,243,217,0.5)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8]";

// Закріплена нижня панель — bg кремовий-прозорий (не чистий білий, задача
// п.6), hairline зверху, БЕЗ backdrop-filter (задача прямо застерігає
// проти blur на предку <video> — на цій сторінці відеопрев'ю таки є, тож
// лишаємо панель суцільною rgba-заливкою без blur взагалі, найбезпечніший
// варіант).
export const STICKY_BAR_CLASS =
  "sticky bottom-0 -mx-6 flex items-center gap-3 border-t-[0.5px] border-[#D9CFA6] bg-[rgba(248,243,227,0.94)] px-[26px] py-[14px]";

// "Переглянути як студент" — contour indigo пілюля (замінює BUTTON_PREVIEW
// cyan лише ТУТ: SceneStickyActions використовується виключно цією
// сторінкою, задача п.6 дає явний hex під indigo-акцент, не cyan).
export const PREVIEW_PILL_CLASS =
  "inline-flex h-[46px] items-center gap-2 rounded-full border-[1.5px] border-[#4540C8] bg-[#EEEDFB] px-[22px] text-[15.5px] font-extrabold text-[#2E2A9A] hover:bg-[#e4e2f9] disabled:cursor-default disabled:opacity-60";
