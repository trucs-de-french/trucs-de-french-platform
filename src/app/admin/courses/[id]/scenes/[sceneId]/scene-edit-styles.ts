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
//
// Задача "sticky block header" — overflow-clip, НЕ overflow-hidden:
// відомий глюк (Safari й подекуди Chromium) — overflow:hidden РАЗОМ із
// border-radius на прямому предку position:sticky-елемента інколи
// повністю вимикає sticky (sticky поводиться як звичайний static). clip
// дає той самий візуальний ефект (зрізає вміст по заокругленому кутові),
// але не встановлює той самий "скрол-механізм", що ламає sticky —
// заголовок блоку нижче (position:sticky, прямий нащадок цієї картки)
// лишається липким.
export const BLOCK_CARD_CLASS =
  "overflow-clip rounded-[22px] border-[1.5px] border-[#E8D9A6] bg-white shadow-[0_2px_8px_rgba(120,100,40,0.08)]";

// bg — викликач додає bg-white/bg-[#FBF3D9] (обраний для click-реордер
// стан) сам, поверх цього рядка — лишається ОДИН клас фону в класлісті
// завжди (ніколи обидва одночасно), тож немає конфлікту порядку
// генерованих Tailwind-правил. transition — задача-фікс "flush sticky
// bars", п.4 "Transitions: only box-shadow and background, 120ms" —
// background (не background-color): stuck-фон — градієнт (BLOCK_TYPE_
// STUCK_GRADIENT нижче), а не суцільний колір.
export const BLOCK_HEADER_CLASS =
  "flex min-h-[60px] items-center gap-3 p-[12px_16px_12px_12px] transition-[background,box-shadow] duration-[120ms] ease-out";

// Задача-фікс "flush sticky bars", п.4 — поки заголовок дійсно прилип
// (детектиться IntersectionObserver на 1px сентинелі, scene-block-
// list.tsx, не скрол-листенер): висота 72px (замість 60), градієнт
// тінту блоку (BLOCK_TYPE_STUCK_GRADIENT), нижня рамка 2.5px в
// основному кольорі блоку (той самий accent.color, що й 7px ліва
// смуга), тінь 0 8px 16px rgba(26,23,71,.16) — зовсім інший, темніший
// набір проти звичайного стану, тому й замінює (а не додає до)
// BLOCK_HEADER_STUCK_CLASS попередньої задачі.
export const BLOCK_HEADER_STUCK_BASE_CLASS = "min-h-[72px] shadow-[0_8px_16px_rgba(26,23,71,0.16)]";
export function blockHeaderStuckBorderStyle(accentColor: string): { borderBottom: string } {
  return { borderBottom: `2.5px solid ${accentColor}` };
}

// Градієнт тінту заголовка, лише у stuck-стані — задача дає точні
// пари "сильний -> світлий" для кожного з 5 типів блоку; довільні
// content-блоки (BLOCK_TYPE_ACCENT_UNKNOWN, indigo) отримують аналогічну
// indigo-пару, задача про них явно не каже, тож вивели за тим самим
// принципом (світліша/ще світліша версія indigo-тінту #EEEDFB).
export const BLOCK_TYPE_STUCK_GRADIENT: Record<string, { from: string; to: string }> = {
  video: { from: "#E9E2FB", to: "#F6F3FD" },
  script: { from: "#DDF3EF", to: "#F2FBF9" },
  vocab: { from: "#FCE3DA", to: "#FEF4F0" },
  link: { from: "#D6F0E6", to: "#F0FAF6" },
  task: { from: "#FBE7C4", to: "#FEF6E6" },
};
export const BLOCK_TYPE_STUCK_GRADIENT_UNKNOWN = { from: "#E3E1FA", to: "#F6F5FD" };
export function blockHeaderStuckGradientStyle(g: { from: string; to: string }): { background: string } {
  return { background: `linear-gradient(180deg, ${g.from}, ${g.to})` };
}

// Плитка-іконка у stuck-стані — залита основним кольором блоку, іконка
// біла, 42px/radius13 (звичайний стан лишається 38px/radius12/тінтований
// фон, нижче в JSX).
export const BLOCK_ICON_TILE_STUCK_CLASS = "flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[13px]";

// Пілюля "Згорнути" — замінює круглий шеврон ЛИШЕ у stuck-стані (той
// самий onToggleCollapsed-обробник, просто інший вигляд/підпис).
export const STUCK_COLLAPSE_PILL_CLASS =
  "inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[#2E2A9A] bg-white pl-3 pr-4 text-[14.5px] font-extrabold text-[#2E2A9A] hover:bg-[#f7f7fb]";

// Пілюля "Блок відкрито" (i18n-ключ admin.sceneBlockOpenBadge) — bg
// завжди білий, колір/рамка — темніший/світліший відтінок кольору
// БЛОКУ (не тотожний accent.color/tint — ті розраховані для тла/іконки,
// тут потрібен контраст тексту НА БІЛОМУ, тож окрема детермінована
// палітра за тим самим 5-типовим розподілом).
type OpenBadgeStyle = { color: string; border: string };
export const BLOCK_OPEN_BADGE_STYLE: Record<string, OpenBadgeStyle> = {
  video: { color: "#5A3FA0", border: "#D9D2F5" },
  script: { color: "#1F7A70", border: "#C9ECE4" },
  vocab: { color: "#A3432A", border: "#F5D2C4" },
  link: { color: "#156B55", border: "#C3E8DA" },
  task: { color: "#A66E12", border: "#F5DFB0" },
};
export const BLOCK_OPEN_BADGE_STYLE_UNKNOWN: OpenBadgeStyle = { color: "#2E2A9A", border: "#C9C7F0" };
export const OPEN_BADGE_CLASS =
  "inline-flex items-center rounded-full border bg-white p-[2px_10px] text-[12.5px] font-bold";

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

// Задача-фікс "flush sticky bars" — КОРІНЬ проблеми (а не його симптом):
// .cabinet-panel (спільний кабінет-шелл, globals.css, НЕ чіпаємо) — САМ
// скрол-контейнер (overflow-y:auto) — несе власний padding (16px усі
// боки, +окремий більший padding-bottom <768px; 26px/28px >=768px, той
// самий padding, що читає --cabinet-panel-px). sticky top:0/bottom:0
// БУДЬ-ЯКОГО нащадка рахується відносно ЦЬОГО padding-box, тож і липкий
// заголовок блоку (top:0), і нижній бар (bottom:0) зупинялись на
// 16-72px/26-28px РАНІШЕ за справжній край скролу — звідси "смуга
// контенту видно над/під баром" із багрепорту.
//
// Попередня спроба (інакша задача) скасовувала це ЛИШЕ для нижнього
// бару, окремим -mx/-mb САМЕ на ньому — цього тепер явно замало (та й
// дублює одну й ту саму математику на кожному sticky-елементі окремо,
// а верхній заголовок блоку й подавно лишався незачепленим). Корінний
// фікс — ОДИН раз, на самому корені сторінки: .admin-course-page
// (PAGE_EDGE_BLEED_CLASS нижче) тягнеться негативним margin рівно на
// величину padding .cabinet-panel з усіх чотирьох боків — тепер бордер-
// бокс .admin-course-page сам ЗБІГАЄТЬСЯ зі справжніми краями скрол-
// контейнера. Звичайний контент (увесь, крім нижнього бару) загортається
// в PAGE_CONTENT_PAD_CLASS — внутрішню обгортку, що просто ПОВЕРТАЄ той
// самий горизонтальний+верхній відступ візуально (нижній — навмисно
// НІ, той запас .cabinet-panel стосувався студентського кабінету, тут
// не потрібен; власний запас під бар — окремим pb на контенті, нижче).
// Після цього: sticky top:0 заголовка і sticky bottom:0 бару обидва
// рахуються відносно ВЖЕ по суті нульового padding — ідеально впритул
// до країв .cabinet-panel, без жодної локальної -mx/-mb математики на
// самому барі/заголовку.
//
// Заокруглені кути .cabinet-panel (border-radius:28px, >=768px) і так
// зрізають усе, що виходить за межі padding-box — .cabinet-panel вже
// має overflow-y:auto (не visible), а будь-яке non-visible overflow
// автоматично зрізає вміст по border-radius у сучасних браузерах, тож
// жодного ДОДАТКОВОГО overflow-clip на .admin-course-page чи його дітях
// для цього не потрібно (і не можна — спільний .cabinet-panel лишається
// недоторканим).
export const PAGE_EDGE_BLEED_CLASS =
  "-mx-4 -mt-4 -mb-[calc(64px+env(safe-area-inset-bottom)+8px)] md:-mx-7 md:-mt-[26px] md:-mb-[26px]";
export const PAGE_CONTENT_PAD_CLASS = "px-4 pt-4 md:px-7 md:pt-[26px]";

// Закріплена нижня панель — bg ПОВНІСТЮ непрозорий #FFFFFF (контент
// блоків більше не просвічує крізь bar), верхня рамка 2.5px золота,
// тінь 0 -8px 16px rgba(26,23,71,.14), БЕЗ backdrop-filter (застереження
// проти blur на предку <video> — на цій сторінці відеопрев'ю таки є, тож
// суцільна hex-заливка без blur взагалі, найбезпечніший варіант). Жодних
// -mx/-mb на самому барі — PAGE_EDGE_BLEED_CLASS вище вже робить корінь
// сторінки впритул до країв .cabinet-panel, бар — звичайний прямий
// нащадок кореня (не всередині PAGE_CONTENT_PAD_CLASS-обгортки), тож сам
// span-иться на всю ширину й torka справжнього низу без жодної
// додаткової математики. <560px — кнопки переносяться в колонку (висота
// auto, gap 8px) замість стискання в один тісний рядок.
export const STICKY_BAR_CLASS =
  "sticky bottom-0 flex h-[78px] items-center gap-3 border-t-[2.5px] border-[#D9B95E] bg-white px-[22px] shadow-[0_-8px_16px_rgba(26,23,71,0.14)] max-[560px]:h-auto max-[560px]:flex-col max-[560px]:items-stretch max-[560px]:gap-2 max-[560px]:py-3";

// "Зберегти все"/"Переглянути як студент" у нижньому барі — той самий
// градієнт/тінь, що єдина save-пілюля конструктора (SAVE_PILL_CLASS,
// save-pill-style.ts), лише 48px замість 46 — НЕ змінюємо сам спільний
// SAVE_PILL_CLASS (використовується в усьому /admin/courses/[id]/**),
// окремий варіант САМЕ для цього бару.
export const STICKY_SAVE_PILL_CLASS =
  "inline-flex h-[48px] items-center gap-2 rounded-full bg-[linear-gradient(180deg,#5A55E0,#4540C8)] px-[30px] text-[16.5px] font-extrabold text-white shadow-[0_5px_14px_rgba(69,64,200,0.3),inset_0_1px_0_rgba(255,255,255,0.25)] hover:bg-[linear-gradient(180deg,#6560F0,#4F49D6)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8] disabled:cursor-default disabled:opacity-60 max-[560px]:w-full max-[560px]:justify-center";

// "Переглянути як студент" — contour indigo пілюля (замінює BUTTON_PREVIEW
// cyan лише ТУТ: SceneStickyActions використовується виключно цією
// сторінкою). 48px — та сама висота, що STICKY_SAVE_PILL_CLASS вище.
export const PREVIEW_PILL_CLASS =
  "inline-flex h-[48px] items-center gap-2 rounded-full border-[1.5px] border-[#4540C8] bg-[#EEEDFB] px-[22px] text-[15.5px] font-extrabold text-[#2E2A9A] hover:bg-[#e4e2f9] disabled:cursor-default disabled:opacity-60 max-[560px]:w-full max-[560px]:justify-center";

// ============================================================================
// Задача "approved mockup" — внутрішній вигляд блоку "Скрипт" (DialogueEditor)
// і рядка вокабуляру (VocabItemRow, спільний з "Вокабуляр"/VocabTable —
// Part 3: автоматично підхоплюється там, без власних правок).
// ============================================================================

// Обгортка розгорнутого тіла блоку "Скрипт" — кремова панель, ВСЕРЕДИНІ
// вже наявного BLOCK_BODY_CLASS картки (scene-block-list.tsx): власний
// rounded/padding замість bleed-до-країв картки (той самий компонент
// рендериться і в content-блоках "Скрипт" (page.tsx), і в головному блоці
// "Скрипт" — зміна тут підхоплюється обома місцями автоматично).
export const SCRIPT_WRAPPER_CLASS = "rounded-[14px] bg-[#FDFBF4] p-[12px_16px_18px]";

// Картка одної репліки — задача, п.2: "margin-bottom 12px" керується тут,
// а не flex-gap предка (кожна картка сама відповідає за відступ ВІД
// НАСТУПНОЇ, без подвійного рахунку з контейнером).
export const LINE_CARD_CLASS = "mb-3 rounded-[18px] border border-[#EDE6CE] bg-white p-[12px_12px_12px_8px]";

export const SPEAKER_FIELD_CLASS =
  "h-10 w-[120px] shrink-0 rounded-[12px] border border-[#E5E2EE] bg-[#EEEDFB] px-2 text-[14.5px] font-extrabold text-[#2E2A9A] focus:outline-none focus:border-[#C9A24A]";

// Дві текстові області репліки (FR/UA) — спільний базовий клас; кожна
// огорнута у відносно-позиційований <div> з піктограмою мови (LANG_TAG_*
// нижче), pl-[44px] лишає їй місце зліва, щоб текст ніколи не наїжджав на
// тег (задача явно це застерігає).
export const LINE_TEXTAREA_CLASS =
  "w-full resize-y rounded-[12px] border border-[#E5E2EE] bg-white py-2 pl-[44px] pr-2 text-[14.5px] leading-[1.35] focus:outline-none focus:border-[#C9A24A]";

const LANG_TAG_BASE =
  "pointer-events-none absolute left-[10px] top-[9px] rounded-[6px] px-[6px] py-[2px] text-[11px] font-extrabold tracking-[0.08em]";
export const LANG_TAG_FR_CLASS = `${LANG_TAG_BASE} bg-[#EEEDFB] text-[#2E2A9A]`;
export const LANG_TAG_UA_CLASS = `${LANG_TAG_BASE} bg-[#FBF3D9] text-[#6B4A00]`;

const LINE_SIDE_BTN_BASE = "flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border";
export const LINE_CHEVRON_BTN_CLASS = `${LINE_SIDE_BTN_BASE} border-[#C9C7F0] bg-[#EEEDFB] text-[#2E2A9A] hover:bg-[#e4e2f9]`;
export const LINE_DELETE_BTN_CLASS = `${LINE_SIDE_BTN_BASE} border-[#F0C4BC] bg-[#FCECE9] text-[#8F2A1F] hover:bg-[#f9ddd7]`;

// Панель вокабуляру під реплікою — задача-фікс "all controls in one line"
// (п. "Panel spacing"): відступ зліва 28px (вирівнює її під текстом
// репліки, не під ручкою/спікером зліва від нього), mt 8px (було 10),
// padding 8/8/10 (було 10/10/12). Крім того — сам контейнер-запит
// (container-type/-name, .vocab-row нижче й у globals.css реагує саме на
// ШИРИНУ цієї панелі, не всієї сторінки: панель може бути вужчою за
// сторінку всередині картки блоку).
export const VOCAB_PANEL_CLASS =
  "vocab-panel ml-[28px] mt-[8px] rounded-[14px] border border-[#DAD8F5] bg-[#F6F5FD] p-[8px_8px_10px]";

// Заголовок "Лексика" — gold-капітелі, РІВНО той самий стиль, що
// FIELD_LABEL_CLASS (gold-field-styles.ts, ".field-label", 12px/800/
// uppercase/.14em/#8A6A1C + волосяна лінія rgba(201,162,74,.6)) — реекспорт
// тут лише для зручності імпорту разом з рештою стилів цього блоку, саме
// визначення лишається ОДНЕ (gold-field-styles.ts). Викликач додає свій
// власний !mt-0 !mb-[6px] поверх (задача, п. "the title margin-bottom
// 6px") — .field-label сам по собі має margin:18px 0 7px, не той відступ,
// що тут потрібен, і !important б'є звичайну специфічність правила.
export { FIELD_LABEL_CLASS as VOCAB_TITLE_CLASS } from "../../gold-field-styles";

const FOCUS_RING = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4540C8]";

// Задача-фікс "compact sizes": 36px (було 38), radius 10 (було 11),
// padding 10px (було 8=px-2).
export const VOCAB_INPUT_CLASS = `h-[36px] rounded-[10px] border border-[#E5E2EE] bg-white px-[10px] text-[14px] focus:outline-none focus:border-[#C9A24A] ${FOCUS_RING}`;

// Задача-фікс "compact sizes": height 30 (було 34), padding 0 10px
// (було px-3=12px), font 12px (було 12.5), weight 700 (font-bold,
// без зміни — 700 і є те саме, що вже було).
export const TAKE_SELECTION_PILL_CLASS = `inline-flex h-[30px] shrink-0 items-center whitespace-nowrap rounded-full border border-[#C9C7F0] bg-white px-[10px] text-[12px] font-bold text-[#2E2A9A] hover:bg-[#f7f7fb] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`;

// Іконки "link/image" (link і image tools) рендеряться через
// useFileOrLink({ tone: "tinted" }, file-or-link-field.tsx) — та сама
// стилізація, уже готова там (TINTED_ICON_BTN_CLASS, той самий домен,
// теж звужена до 30x30/radius10 цією задачею); тут лишається тільки
// кнопка видалення цього рядка. Задача-фікс "compact sizes": 30x30
// (було 34x34), radius 10 (було 12), іконка 15px (було 16, керується
// самим викликачем).
export const VOCAB_DELETE_BTN_CLASS = `flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[10px] border border-[#F0C4BC] bg-[#FCECE9] text-[#8F2A1F] hover:bg-[#f9ddd7] ${FOCUS_RING}`;

// Назви grid-area для рядка вокабуляру (реальна сітка/container query —
// globals.css, .admin-course-page .vocab-row/.vocab-area-*/
// .vocab-actions-wrap, задача прямо дозволяє CSS тут, коли Tailwind-класи
// самі по собі не покривають @container+grid-template-areas+
// display:contents) — рядок-клас і назви областей зібрані тут одним
// місцем, щоб не дублювати голі рядкові літерали в vocab-item-row.tsx.
export const VOCAB_ROW_CLASS = "vocab-row";
export const VOCAB_ACTIONS_WRAP_CLASS = "vocab-actions-wrap";
export const VOCAB_AREA = {
  word: "vocab-area-word",
  arrow: "vocab-area-arrow",
  translation: "vocab-area-translation",
  category: "vocab-area-category",
  example: "vocab-area-example",
  take: "vocab-area-take",
  icons: "vocab-area-icons",
} as const;

export const ADD_VOCAB_PILL_CLASS =
  "inline-flex h-8 items-center gap-1.5 self-start rounded-full border-[1.5px] border-dashed border-[#D9B95E] bg-[rgba(251,243,217,0.5)] py-0 pl-[10px] pr-[14px] text-[13px] font-extrabold text-[#8A6A1C]";

export const ADD_LINE_PLATE_CLASS =
  "flex h-[52px] w-full items-center justify-center gap-2 rounded-[18px] border-2 border-dashed border-[#D9B95E] bg-[rgba(251,243,217,0.5)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8]";

// Детермінована палітра категорій (VocabItem.partOfSpeech,
// vocab-categories.ts) для кольорової пілюлі select — задача, п.2 дає
// конкретні hex для "Locutions"/"Phrases utiles" (= locutions/phrase у
// PartOfSpeech), решта категорій циклічно через три інші пари; порожнє/
// невідоме значення — indigo. Окремо від PART_OF_SPEECH_COLORS
// (vocab-categories.ts, той домен — Tailwind-крапка для легенди/PDF-rgb,
// інший формат і інший споживач, студентська сторінка/PDF — не чіпаємо).
type CategoryPillStyle = { bg: string; border: string; color: string };
const CATEGORY_PILL_INDIGO: CategoryPillStyle = { bg: "#EEEDFB", border: "#C9C7F0", color: "#2E2A9A" };
const CATEGORY_PILL_GOLD: CategoryPillStyle = { bg: "#FBF3D9", border: "#EAD9A6", color: "#6B4A00" };
const CATEGORY_PILL_TERRACOTTA: CategoryPillStyle = { bg: "#FCEBE4", border: "#F0C9BB", color: "#8A3A20" };
export const CATEGORY_PILL_STYLE: Record<string, CategoryPillStyle> = {
  locutions: { bg: "#F4E6F6", border: "#DDBFE2", color: "#6B2A7A" },
  phrase: { bg: "#E3F5EE", border: "#BFE3D6", color: "#0F5B47" },
  nom: CATEGORY_PILL_INDIGO,
  verbe: CATEGORY_PILL_GOLD,
  adjectif: CATEGORY_PILL_TERRACOTTA,
  adverbe: CATEGORY_PILL_INDIGO,
  prepositions_conjonctions: CATEGORY_PILL_GOLD,
  idiome: CATEGORY_PILL_TERRACOTTA,
};
export const CATEGORY_PILL_UNKNOWN: CategoryPillStyle = CATEGORY_PILL_INDIGO;
export function categoryPillStyle(value: string): CategoryPillStyle {
  return CATEGORY_PILL_STYLE[value] ?? CATEGORY_PILL_UNKNOWN;
}
