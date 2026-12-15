// Задача "unified icon-only button style" — ЄДИНЕ джерело стилю для
// icon-only кнопок усього курс-конструктора (/admin/courses/[id]/**):
// видалити/копіювати/скинути/посилання/картинка/точка фокусу/розгорнути/
// перемістити вище-нижче. Раніше кожен відреставрований файл (сцена,
// вокабуляр, рядки блоку "Завдання") мав власну копію того самого рядка
// (30x30/border/bg/hover) — тепер один набір констант, решта файлів
// імпортують звідси замість власних літералів. Поза .admin-course-page
// (ця панель форсує світлу тему, --cabinet-* тут не визначені) — усюди
// буквальний hex, без dark:-варіантів, той самий принцип, що вже
// scene-edit-styles.ts/save-pill-style.ts.
// Експортовано (не лише локальна const) — file-upload.tsx (variant=
// "icon-tinted-sm") будує свій стан busy/success/error ПОВЕРХ цієї
// самої розмірної бази, не поверх готового ICON_BTN_CLASS нижче: той уже
// несе власні border/bg/text, конфліктні з кольором стану (Tailwind-
// утиліти однакової специфічності перебивають одна одну за порядком
// генерації в stylesheet, не за порядком класів у className).
export const ICON_BTN_BASE =
  "flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4540C8] disabled:opacity-40 disabled:pointer-events-none";

// Стандартний стан — фіолетово-лавандова плитка. Іконка в дочірньому
// <Icon size={16} strokeWidth={2.2} /> успадковує колір через currentColor
// (text-[#2E2A8F] тут), не задавайте color= напряму на іконці.
export const ICON_BTN_CLASS = `${ICON_BTN_BASE} border-[#D7D4F0] bg-[#EEEDFB] text-[#2E2A8F] hover:bg-[#E4E2F8]`;

// Активний/натиснутий стан — напр. кнопка-посилання, яка саме зараз
// показує поле URL (не "є значення", а "поле відкрите саме зараз"):
// білий фон + індигова рамка + внутрішнє кільце того самого кольору
// (inset box-shadow, не друга border — щоб розмір кнопки не "стрибав"
// на 1px при перемиканні станів).
export const ICON_BTN_ACTIVE_CLASS = `${ICON_BTN_BASE} border-[#3E3BB5] bg-white text-[#2E2A8F] shadow-[inset_0_0_0_1px_#3E3BB5] hover:bg-white`;

// Небезпечна дія (видалити) — незмінно приглушений теракотовий тон, НЕ
// чистий червоний навіть на hover (на відміну від сайт-широкого
// ICON_BUTTON_DANGER, src/lib/button-styles.ts, що лишається незмінним
// поза цим скоупом).
export const ICON_BTN_DANGER_CLASS = `${ICON_BTN_BASE} border-[#F0CFC7] bg-[#FBEAE6] text-[#9A3A25] hover:bg-[#F7DDD6]`;

// 36px round варіант ТІЄЇ Ж небезпечної палітри — для рядка пілюль
// (cover-focus-field.tsx/background-image-field.tsx, «Прибрати картинку»
// в кінці рядка з «Посилання»/«Завантажити»/«Центрувати», усі h-9
// rounded-full): ICON_BTN_DANGER_CLASS сам по собі 30px/rounded-[9px]
// (квадратна плитка, спільний розмір з ICON_BTN_CLASS скрізь по
// конструктору) — тут потрібен РІВНО зріст і форма сусідніх пілюль
// рядка, тож окремий розмірний варіант з тими самими border/bg/text/
// hover кольорами, не копія іншого hex.
export const ICON_BTN_DANGER_PILL_CLASS =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#F0CFC7] bg-[#FBEAE6] text-[#9A3A25] transition-colors hover:bg-[#F7DDD6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4540C8] disabled:opacity-40 disabled:pointer-events-none";

// 34px круглий контрол розгорнути/згорнути (напр. тіло блоку сцени) —
// той самий колір, що ICON_BTN_CLASS, лише круглий і більший.
export const EXPAND_BTN_CLASS =
  "flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#EEEDFB] text-[#2E2A8F] hover:bg-[#E4E2F8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4540C8] disabled:opacity-40 disabled:pointer-events-none";

// Групована капсула вгору/вниз — одна рамка-контур, дві половини
// (28x30), розділені волосяною лінією; disabled-половина — 40% opacity
// (лише вона сама, сусідня половина лишається повноцінно клікабельною).
export const MOVE_CAPSULE_CLASS =
  "flex shrink-0 items-center overflow-hidden rounded-[9px] border border-[#D7D4F0] bg-[#EEEDFB]";
export const MOVE_HALF_CLASS =
  "flex h-[30px] w-[28px] items-center justify-center text-[#2E2A8F] hover:bg-[#E4E2F8] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent";
export const MOVE_DIVIDER_CLASS = "h-[18px] w-px shrink-0 bg-[#D7D4F0]";
