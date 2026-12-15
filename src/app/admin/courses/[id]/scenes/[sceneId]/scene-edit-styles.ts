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

// Задача-фікс "remove the bottom Згорнути button" — bottom-padding 18px
// (було 20px), рівно той самий, що бічний: попередні 20px свідомо
// лишали трохи більше місця САМЕ під видалену тепер кнопку "Згорнути"
// (вона сиділа тут, mt-3, одразу під bodyContent) — тепер body
// закінчується одразу вмістом блоку (найчастіше власною кнопкою
// "Зберегти" блоку), великий порожній запас знизу більше не потрібен.
export const BLOCK_BODY_CLASS = "border-t-[0.5px] border-[#EDE6CE] p-[2px_18px_18px]";

// Задача "unified icon-only button style" — тепер той самий 34px
// розгорнути/згорнути-контрол, що й спільний EXPAND_BTN_CLASS
// (../icon-button-style.ts); назва-реекспорт лишається незмінною для
// наявних імпортерів (scene-block-list.tsx).
export { EXPAND_BTN_CLASS as BLOCK_COLLAPSE_BTN_CLASS } from "../../icon-button-style";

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

// Задача-фікс "flush sticky bars, компенсація в sticky-офсеті" — КОРІНЬ
// проблеми: .cabinet-panel (спільний кабінет-шелл, globals.css, НЕ
// чіпаємо) — САМ скрол-контейнер (overflow-y:auto) — несе власний
// padding (16px усі боки <768px, +окремий більший padding-bottom;
// 26px/28px >=768px). sticky top:0/bottom:0 БУДЬ-ЯКОГО нащадка
// рахується відносно ЦЬОГО padding-box, тож і липкий заголовок блоку
// (top:0), і нижній бар (bottom:0) зупинялись на 16-72px/26px РАНІШЕ за
// справжній край скролу.
//
// Дві попередні спроби виправити це margin-трюком на предках
// (.admin-course-page/самому барі, -mx/-mb) НЕ спрацювали — margin на
// ПРЕДКОВІ sticky-елемента не впливає на обчислення sticky-офсету (той
// рахується від padding-box скрол-контейнера геометрично, незалежно від
// того, як саме предки зсунуті власним margin). Правильний фікс —
// скомпенсувати ПРЯМО В САМОМУ inset-значенні sticky-елемента:
// top: calc(-1 * var(--admin-panel-pt)) замість top:0, bottom:
// calc(-1 * var(--admin-panel-pb)) замість bottom:0. Токени --admin-
// panel-pt/--admin-panel-pb визначені в globals.css НА ТІЙ САМІЙ
// .cabinet-panel (скоповано під .admin-course-scroll-lock — лише
// сторінки курс-конструктора, LockDocumentScroll — /cabinet і
// /admin/courses (список) цей клас на <html> ніколи не бачать), копія
// реального padding, не окремі довільні числа.
//
// bottom-компенсація — ЛИШЕ >=768px (md:): мобільний padding-bottom
// .cabinet-panel (calc(64px + safe-area + 8px)) зарезервований під
// нижній мобільний перемикач студентського кабінету — компенсація на
// всю цю величину посунула б бар У ТУ Ж зарезервовану зону, можливий
// наїзд. Безпечніше — лишити мобільний бар на bottom:0 (як і раніше,
// з 16px/72px — залежно від ширини — запасом над справжнім краєм) і
// застосувати компенсацію лише там, де вона точно безпечна.
//
// Заокруглені кути .cabinet-panel (border-radius:28px, >=768px) і так
// зрізають усе, що виходить за межі padding-box — .cabinet-panel вже
// має overflow-y:auto (не visible), а будь-яке non-visible overflow
// автоматично зрізає вміст по border-radius у сучасних браузерах, тож
// жодного ДОДАТКОВОГО overflow-clip на сторінці для цього не потрібно.
//
// Закріплена нижня панель — bg ПОВНІСТЮ непрозорий #FFFFFF (контент
// блоків більше не просвічує крізь bar, включно під 2.5px золотою
// верхньою рамкою), тінь 0 -8px 16px rgba(26,23,71,.14), БЕЗ backdrop-
// filter (застереження проти blur на предку <video> — на цій сторінці
// відеопрев'ю таки є, тож суцільна hex-заливка без blur взагалі).
// <560px — кнопки переносяться в колонку (висота auto, gap 8px) замість
// стискання в один тісний рядок.
export const STICKY_BAR_CLASS =
  "sticky bottom-0 md:bottom-[calc(-1*var(--admin-panel-pb))] flex h-[78px] items-center gap-3 border-t-[2.5px] border-[#D9B95E] bg-white px-[22px] shadow-[0_-8px_16px_rgba(26,23,71,0.14)] max-[560px]:h-auto max-[560px]:flex-col max-[560px]:items-stretch max-[560px]:gap-2 max-[560px]:py-3";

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

// Задача "unified icon-only button style" — були 36x36/radius12 власної
// палітри, тепер той самий спільний 30x30 набір, що решта конструктора
// (../../icon-button-style.ts); назви-реекспорти лишаються для
// dialogue-editor.tsx.
export {
  ICON_BTN_CLASS as LINE_CHEVRON_BTN_CLASS,
  ICON_BTN_DANGER_CLASS as LINE_DELETE_BTN_CLASS,
} from "../../icon-button-style";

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
// стилізація, уже готова там; тут лишається тільки кнопка видалення
// цього рядка. Задача "unified icon-only button style" — тепер той
// самий спільний ICON_BTN_DANGER_CLASS (../../icon-button-style.ts).
export { ICON_BTN_DANGER_CLASS as VOCAB_DELETE_BTN_CLASS } from "../../icon-button-style";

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

// Задача "Скрипт bottom section" — текст змінився з "+ слово в лексику"
// на "слово в лексику" (іконка плюс сама вже є дитиною кнопки поруч,
// текст із власним "+" дублював її — задача, п.4 "double plus").
export const ADD_VOCAB_PILL_CLASS =
  "inline-flex h-8 items-center gap-1.5 self-start rounded-full border-[1.5px] border-dashed border-[#D9B95E] bg-[rgba(251,243,217,0.5)] py-0 pl-[10px] pr-[14px] text-[13px] font-extrabold text-[#8A6A1C]";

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

// ============================================================================
// Задача "variant A" — картка одного слова лексики, ЛИШЕ у блоці
// "Вокабуляр" (VocabTable, через VocabItemRow variant="card"); компактний
// однорядковий вигляд Script-блоку (variant="compact", дефолт) лишається
// повністю без змін — той самий VOCAB_ROW_CLASS/VOCAB_INPUT_CLASS/
// VOCAB_AREA/TAKE_SELECTION_PILL_CLASS/VOCAB_DELETE_BTN_CLASS вище.
// ============================================================================

// container-type: inline-size — ім'я контейнера "vocab-card" (globals.css,
// .admin-course-page .vocab-card-row1-actions нижче реагує саме на ЦЕЙ
// контейнер, не на всю сторінку/панель "Лексика") — задача явно просить
// container query, не viewport-медіа-запит, бо ширина самої картки
// слова, а не сторінки, визначає, чи влазить рядок 1 цілком.
export const VOCAB_CARD_CLASS = "vocab-card overflow-clip rounded-[16px] border border-[#E8D9A6] bg-white p-[12px_14px_12px_18px]";

// Задача: "inputs height 38px, radius 12px, hairline border #DDD9EE..."
// — border-width лишається 1px (той самий --border-hairline:1px
// токен, що вже в globals.css, немає retina-переозначення 0.5px, тож
// немає сенсу тягнути var() заради того самого числа).
export const VOCAB_CARD_INPUT_CLASS =
  "h-[38px] min-w-0 rounded-[12px] border border-[#DDD9EE] bg-white px-[10px] text-[14px] focus:outline-none focus:border-[#C9A24A]";

// Пілюля категорії картки — 30px (компактний рядок Script — 28px,
// VOCAB_AREA.category вище, лишається незмінним).
export const VOCAB_CARD_CATEGORY_CLASS =
  "h-[30px] w-[124px] shrink-0 overflow-hidden text-ellipsis whitespace-nowrap rounded-full border px-2 text-center text-[12px] font-extrabold focus:outline-none";

// Задача-фікс "align repeating pills/tags" — min-w+justify-center: без
// них «ПРИКЛАД»/«РЕПЛІКА» (inline-flex, контент-залежна ширина) зсували
// б старт сусіднього поля на різний x, якщо колись розійдуться довжиною
// (зараз майже однакові — 7/7 символів — але правило спільне, не
// залежить від збігу довжин). TAG_MIN_WIDTH_PX — та сама колонка-
// константа, що option-row-style.ts (ІДЕНТИЧНЕ число, не дубль-магічне —
// обидва домени використовують однаковий короткий gold-капітелі тег).
export const TAG_MIN_WIDTH_CLASS = "min-w-[84px] justify-center";
const VOCAB_CARD_TAG_BASE = `inline-flex shrink-0 items-center rounded-[6px] px-[6px] py-[2px] text-[10px] font-extrabold uppercase tracking-[0.08em] ${TAG_MIN_WIDTH_CLASS}`;
// "ПРИКЛАД" — gold-капітелі tag перед полем "Форма(и) в перекладі"
// (VOCAB_AREA.example у компактному рядку; та сама назва поля, той самий
// value/onChange, лише завжди видиме в картці — задача, рядок 2 без
// умови "only if", на відміну від рядка 3).
export const VOCAB_CARD_EXAMPLE_TAG_CLASS = `${VOCAB_CARD_TAG_BASE} bg-[#FAF1D6] text-[#B8923A]`;
// "РЕПЛІКА" — indigo-тінт tag перед рядком джерела (спікер: текст
// репліки) — задача, рядок 3, УМОВНИЙ ("only if the item has a source
// line").
export const VOCAB_CARD_SOURCE_TAG_CLASS = `${VOCAB_CARD_TAG_BASE} bg-[#EEEDFB] text-[#2E2A8F]`;

// 5px лівий кольоровий штрих картки — задача дає НОВІ, окремі hex для
// трьох категорій (Locutions/Phrases utiles/Adjectifs), відмінні від
// кольору їхньої ж пілюлі (CATEGORY_PILL_STYLE вище); решта категорій
// (nom/verbe/adverbe/prepositions_conjonctions/idiome) — "reuse the
// color map that already colors the category pills" буквально: той
// самий categoryPillStyle(value).color, що й пілюля, жодної дублюючої
// мапи кольорів. Порожнє/невідоме значення — окремий gold fallback
// #B8923A (НЕ CATEGORY_PILL_UNKNOWN indigo — задача прямо дає інший hex
// для цього випадку).
const VOCAB_CARD_STRIPE_OVERRIDE: Record<string, string> = {
  locutions: "#B07BCB",
  phrase: "#4FAE80",
  adjectif: "#E0875A",
};
const VOCAB_CARD_STRIPE_FALLBACK = "#B8923A";
export function vocabCardStripeColor(value: string): string {
  if (VOCAB_CARD_STRIPE_OVERRIDE[value]) return VOCAB_CARD_STRIPE_OVERRIDE[value];
  if (value in CATEGORY_PILL_STYLE) return categoryPillStyle(value).color;
  return VOCAB_CARD_STRIPE_FALLBACK;
}

// ============================================================================
// Задача "Практика block cards" — картка одного посилання (link-drag-
// list.tsx) + інлайн-форма додавання (add-link-form.tsx), "match the
// style of... variant A": перевикористовує VOCAB_CARD_INPUT_CLASS
// (inputs height 38/radius 12/hairline #DDD9EE/14px — та сама
// специфікація, жодного дубля) і VOCAB_CARD_EXAMPLE_TAG_CLASS (gold-
// капітелі тег «ПРИКЛАД»/«ПОСИЛАННЯ» — той самий 10px/800/.08em/
// #B8923A/#FAF1D6/radius6, лише інший текст-дитина в місці виклику).
// ============================================================================

// 5px лівий штрих — ОДИН колір блоку "Практика" (на відміну від
// вокабуляру тут немає категорій на запис), container-type на самій
// картці (не на списку) — задача явно просить container query, не
// viewport-медіа-запит, @container нижче (globals.css) реагує саме на
// ширину ОДНІЄЇ картки.
export const LINK_BLOCK_STRIPE_COLOR = "#4A9477";
export const LINK_CARD_CLASS =
  "link-card overflow-clip rounded-[16px] border border-[#E8D9A6] bg-white p-[12px_14px_12px_20px]";

// Задача-фікс "link cards two-row grid" — КОРІНЬ злиття двох рядків в один:
// голий (нескопований) .link-card{display:flex;align-items:center;gap:14px}
// зі студентської LinkCard (globals.css, ~рядок 9626) має ТУ Ж САМУ
// буквальну назву класу — LINK_CARD_CLASS вище НІКОЛИ не перевизначав
// display сам, тож цей чужий flex-рядок застосовувався й до адмінської
// картки, перетворюючи два блоки-"рядки" картки (row1/row2, раніше —
// прості сусідні <div>) на два flex-елементи ОДНОГО рядка замість двох
// окремих рядків (звідси й "друга група сидить праворуч від кнопки
// видалення на одному рядку з назвою", і "вертикальна позиція другої
// групи різна в різних картках" — ширина пілюлі сервісу зсуває другий
// flex-елемент). Фікс — НОВИЙ клас "link-row-card" (не "link-card"),
// що явно задає display:grid (globals.css) і більше нічого не успадковує
// з того голого правила; LINK_CARD_CLASS сам лишається НЕЗМІННИМ — та
// сама форма додавання (add-link-form.tsx, геть інша внутрішня
// структура: один дочірній <div>, не двостовпцева сітка) і далі працює
// без жодної правки.
export const LINK_CARD_GRID_CLASS = `${LINK_CARD_CLASS} link-row-card`;

export const LINK_DRAG_HANDLE_CLASS = "shrink-0 cursor-grab select-none text-[#B9B6DD] active:cursor-grabbing";

// Пілюля сервісу (Quizlet/Wordwall/назва з resolveSceneLinkMeta) — задача
// дає конкретний hex-набір, відмінний від CATEGORY_PILL_STYLE/BLOCK_
// TYPE_ACCENT (інший домен — сервіс посилання, не частина мови/тип
// блоку), тож тут НОВА, єдина для всіх сервісів пілюля (не словник за
// значенням, самé посилання завжди зелене — задача не просить різних
// кольорів за сервісом).
export const LINK_SERVICE_PILL_CLASS =
  "inline-flex h-[30px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#BFE3CE] bg-[#E3F4EA] px-3 text-[13px] font-bold text-[#1E6B45]";

export const LINK_TITLE_INPUT_CLASS = "flex-1 min-w-0";

// Задача "unified icon-only button style" — ті самі спільні класи, що
// рядки задач (../../icon-button-style.ts), реекспортовані під наявними
// назвами (link-drag-list.tsx не потребує власної правки).
export {
  ICON_BTN_DANGER_CLASS as LINK_DELETE_BTN_CLASS,
  ICON_BTN_CLASS as LINK_OPEN_BTN_CLASS,
} from "../../icon-button-style";

// Пунктирна золота плитка "+ Додати..." — задача "Практика block cards"
// увела її для «Додати посилання» (46/14/1.5/#D8BC6A/#FFFCF2/#8A6A12);
// задача "Скрипт bottom section" прямо просить перевикористати ЦЕЙ САМИЙ
// вигляд для «+ Репліка» ("reuse the dashed gold style already used
// for... if a shared one exists") замість колишнього окремого ADD_LINE_
// PLATE_CLASS (52px/radius18/border2 #D9B95E, видалено — єдиним
// споживачем був саме "+ Репліка") — тож спільна назва/одна константа
// для обох місць виклику, не дублікат. ADD_BLOCK_PLATE_CLASS/ADD_VOCAB_
// PILL_CLASS — інші, РАНІШЕ зафіксовані розміри для СВОЇХ окремих місць
// виклику (62/32px), лишаються без змін,
// нічого спільного з цим рядком.
export const DASHED_GOLD_TILE_CLASS =
  "flex h-[46px] w-full items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-dashed border-[#D8BC6A] bg-[#FFFCF2] text-[14px] font-bold text-[#8A6A12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8]";

// ============================================================================
// Задача "Скрипт bottom section" — панель імпорту/параметрів під списком
// реплік (dialogue-editor.tsx). Inputs перевикористовують VOCAB_CARD_
// INPUT_CLASS (38px/radius12/hairline #DDD9EE/14px — та сама
// специфікація, що й "Мовець за замовчуванням" тут просить, жодного
// дубля).
// ============================================================================

export const IMPORT_PANEL_CLASS =
  "overflow-clip flex flex-col gap-3 rounded-[16px] border border-[#E8D9A6] bg-[#FFFCF2] p-[14px_16px]";

// Gold-капітелі підпис секції + волосяна лінія, що заповнює решту рядка
// — той самий СТРУКТУРНИЙ принцип, що .field-label (gold-field-
// styles.ts)/VOCAB_TITLE_CLASS, але з власними літеральними числами
// (задача дає інші: 11px/.12em/#B8923A, не 12px/.14em/#8A6A1C) — тому
// НЕ той самий клас (не можна безпечно перебити кольір псевдоелемента
// ::after спільного .field-label без !important-боротьби за
// специфічність); тут — звичайний flex-рядок (текст + flex-1 лінія),
// жодного нового глобального CSS-класу.
export const SECTION_LABEL_TEXT_CLASS = "shrink-0 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#B8923A]";
export const SECTION_LABEL_LINE_CLASS = "h-[0.5px] flex-1 bg-[rgba(184,146,58,0.5)]";

// Компактна indigo-пілюля — спочатку для 4 кнопок імпорту скрипта
// (disabled — 50% opacity, та сама вже наявна логіка/умова вимкнення,
// лише вигляд), задача "Завдання block cards" перевикористовує ЦЕЙ
// САМИЙ вигляд для чипів тулбару блоку "Завдання" ("Розподілити 100
// балів"/«Блок»/«Вправи зі словника») — та сама специфікація
// (36px/radius999/border #D7D4F0/bg #EEEDFB/text #2E2A8F bold13), тож
// спільна назва/одна константа, не дублікат.
export const INDIGO_CHIP_CLASS =
  "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D7D4F0] bg-[#EEEDFB] px-3 text-[13px] font-bold text-[#2E2A8F] hover:bg-[#e4e2f9] disabled:cursor-not-allowed disabled:opacity-50";

// Підказка "спочатку завантажте FR субтитри" — font-heading (Nunito,
// sans) ЯВНО: без цього класу текст успадкував би font-body (Lora,
// серифний) від предка, задача прямо просить sans.
export const IMPORT_NOTICE_CLASS =
  "flex items-center gap-2 rounded-[10px] bg-[#FAF1D6] p-[8px_12px] font-heading text-[13px] text-[#7A5E10]";

// Перемикач "Об'єднувати рядки в речення" — трек 42x24, індиго/нейтраль
// (inline style, залежить від React-стану, не статичний Tailwind-клас),
// гурток 18px білий; focus-visible — через peer (прихований чекбокс
// ПЕРЕД треком у DOM, .peer на ньому, peer-focus-visible: на треку).
export const TOGGLE_TRACK_CLASS =
  "relative inline-flex h-6 w-[42px] shrink-0 rounded-full transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#4540C8]";
export const TOGGLE_KNOB_CLASS = "absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-transform";
export const TOGGLE_TRACK_ON_COLOR = "#3E3BB5";
export const TOGGLE_TRACK_OFF_COLOR = "#C9C6E3";
export const TOGGLE_LABEL_CLASS = "text-[14px] font-semibold text-[#1A1747]";

export const SPEAKER_DEFAULT_LABEL_CLASS = "shrink-0 text-[13px] text-[#6B6A85]";

// ============================================================================
// Задача "Завдання block cards" — тулбар і рядки списку задач блоку
// "Завдання" (task-drag-list.tsx "task"-рядки, тулбар у page.tsx).
// Перевикористовує INDIGO_CHIP_CLASS (тулбар-чипи), savePillClass
// (save-pill-style.ts, вже має "compact"-розмір — «Нове завдання»),
// SECTION_LABEL_TEXT_CLASS/SECTION_LABEL_LINE_CLASS (підпис-лічильник)
// — жодного дубля.
// ============================================================================

export const TASK_ROW_CARD_CLASS =
  "task-row overflow-clip flex flex-col rounded-[16px] border border-[#E8D9A6] bg-white p-[10px_14px_10px_20px]";

export const TASK_ROW_TYPE_TILE_CLASS = "flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px]";
export const TASK_ROW_TYPE_PILL_CLASS =
  "inline-flex h-[26px] shrink-0 items-center rounded-full px-[10px] text-[12px] font-bold";
// Задача-фікс "align repeating pills/tags" — колонка-обгортка пілюлі типу:
// без неї ширина пілюлі (контент-залежна, "Вибір відповіді" проти
// "Порядок") зсувала старт назви на РІЗНИЙ x у кожному рядку. min-w —
// під найдовшу українську назву типу серед TASK_TYPE_LABELS
// (task-type-meta.ts) — "Виправлення помилок"/"Відкрита відповідь"/
// "Вбудований контент" — коротші назви лишають порожній простір
// праворуч від пілюлі (вона сама лишається inline-flex, не розтягується),
// довші (яких тут немає) перевищили б цю ширину самі по собі. inline-flex
// (не block) — пілюля лишається "left aligned" усередині цієї колонки,
// не центрованою.
export const TASK_ROW_TYPE_PILL_WRAP_CLASS = "inline-flex shrink-0 min-w-[168px]";
export const TASK_ROW_TITLE_CLASS = "min-w-0 flex-1 truncate font-heading text-[15px] font-bold text-[#1C1A5E]";

// Задача "unified icon-only button style" — move-капсула/icon-кнопки
// переїхали в спільний ../icon-button-style.ts (один набір констант для
// всього конструктора, не лише рядків задач); тут лишаються ТІ САМІ
// назви-реекспорти — жоден наявний імпортер (task-drag-list.tsx,
// group-member-drag-list.tsx) не потребує власної правки.
export {
  MOVE_CAPSULE_CLASS as TASK_ROW_MOVE_CAPSULE_CLASS,
  MOVE_HALF_CLASS as TASK_ROW_MOVE_HALF_CLASS,
  MOVE_DIVIDER_CLASS as TASK_ROW_MOVE_DIVIDER_CLASS,
  ICON_BTN_CLASS as TASK_ROW_ICON_BTN_CLASS,
  ICON_BTN_DANGER_CLASS as TASK_ROW_DELETE_BTN_CLASS,
} from "../../icon-button-style";

export const TASK_ROW_WARNING_ICON_COLOR = "#C98A12";

// Назва/кольори (смуга зліва/тінт плитки/текст пілюлі) за ТИПОМ вправи —
// задача дає 5 явних пар, решта типів (усі ключі TASK_TYPE_LABELS,
// task-type-meta.ts) — короткі українські назви й кольори, що НЕ
// повторюють ці 5 (кожен тип — своя унікальна трійка). Окремо від
// TASK_TYPE_COLORS/TASK_TYPE_LABELS (task-type-meta.ts) — той домен:
// Tailwind-класи за НАЗВОЮ кольору (bg-blue-100 тощо) для іншого вжитку
// (бейдж вибору типу в конструкторі), не буквальні hex — відтворювати
// тут ту саму мапу довелось би або дублювати літерали, або городити
// складну Tailwind-колір-назва -> hex конвертацію, тож нова, окрема
// мапа, явно для цього рядка-картки.
type TaskRowTypeMeta = { label: string; stripe: string; tint: string; text: string };
export const TASK_ROW_TYPE_META: Record<string, TaskRowTypeMeta> = {
  multiple_choice: { label: "Вибір відповіді", stripe: "#5B5BEA", tint: "#E8E8FD", text: "#3B3BB8" },
  reorder: { label: "Порядок", stripe: "#A855F7", tint: "#F3E8FD", text: "#7A2DB5" },
  matching: { label: "Зіставлення", stripe: "#3AA39A", tint: "#DDF3F0", text: "#1F6F68" },
  table_fill: { label: "Таблиця", stripe: "#E5517A", tint: "#FDE6EC", text: "#A32A4D" },
  link: { label: "Посилання", stripe: "#4A9477", tint: "#E3F4EA", text: "#1E6B45" },

  fill_blank: { label: "Пропуск", stripe: "#3B82F6", tint: "#E3EEFD", text: "#1D4FA3" },
  letter_gaps: { label: "Літери", stripe: "#0EA5E9", tint: "#E0F4FD", text: "#0A5E82" },
  letter_rearrangement: { label: "Анаграма", stripe: "#06B6D4", tint: "#DEF7FA", text: "#0A6B7A" },
  word_choice: { label: "Форма слова", stripe: "#F2994A", tint: "#FDEEDD", text: "#9A4E12" },
  word_search: { label: "Філворд", stripe: "#E3A008", tint: "#FCF0D1", text: "#7A5704" },
  crossword: { label: "Кросворд", stripe: "#B8860B", tint: "#F5E6C8", text: "#5E4208" },
  true_false: { label: "Vrai / Faux", stripe: "#84CC16", tint: "#EFFAD4", text: "#4D6B0A" },
  drag_drop: { label: "Перетягніть", stripe: "#10B981", tint: "#DCFCE9", text: "#0A6B47" },
  sort_columns: { label: "Колонки", stripe: "#22A55A", tint: "#DDF4E6", text: "#146B37" },
  flip_cards: { label: "Картки", stripe: "#D946EF", tint: "#FBE5FC", text: "#8A1E99" },
  callout: { label: "Примітка", stripe: "#64748B", tint: "#E7EBF0", text: "#334155" },
  phonetics: { label: "Фонетика", stripe: "#F43F7E", tint: "#FDE3EC", text: "#9B1D49" },
  image_match: { label: "Картинки", stripe: "#9333EA", tint: "#F0E3FC", text: "#5B1A99" },
  checkbox_grid: { label: "Таблиця вибору", stripe: "#5469D4", tint: "#E6E9FB", text: "#2E3B8F" },
  chronological_order: { label: "Хронологія", stripe: "#A16207", tint: "#F3E6CC", text: "#563405" },
  game: { label: "Гра", stripe: "#6366F1", tint: "#E7E8FD", text: "#33358F" },
  karaoke: { label: "Караоке", stripe: "#EC4899", tint: "#FCE4F0", text: "#97215E" },
  open_answer: { label: "Відкрита відповідь", stripe: "#3B5BDB", tint: "#E5E9FC", text: "#22328A" },
  essay_check: { label: "Есе", stripe: "#7048E8", tint: "#EAE4FC", text: "#432A99" },
  listening: { label: "Аудіювання", stripe: "#0891B2", tint: "#D7F1F7", text: "#055166" },
  error_correction: { label: "Виправлення помилок", stripe: "#D2691E", tint: "#F6E3D1", text: "#74380F" },
  vocab_quiz: { label: "Вікторина", stripe: "#E08E45", tint: "#FBEBD9", text: "#7A4612" },
  embed: { label: "Вбудований контент", stripe: "#52606D", tint: "#E3E7EA", text: "#2B3238" },
  ai_examiner: { label: "ШІ-екзаменатор", stripe: "#6D28D9", tint: "#EAE0FC", text: "#431887" },
};
export const TASK_ROW_TYPE_META_UNKNOWN: TaskRowTypeMeta = {
  label: "Інше",
  stripe: "#8A8AA3",
  tint: "#ECECF2",
  text: "#4A4A63",
};
export function taskRowTypeMeta(type: string): TaskRowTypeMeta {
  return TASK_ROW_TYPE_META[type] ?? TASK_ROW_TYPE_META_UNKNOWN;
}

// ============================================================================
// Задача "Video content block body" — розгорнуте тіло content-блоку
// (ContentBlockFields, не "Скрипт"/"Практика" — ті лишаються своїми
// редакторами) + "Вправи блоку" (GroupMemberDragList variant="card") +
// небезпечна зона (page.tsx). Рядки вправ перевикористовують TASK_ROW_*
// вище (та сама картка, що блок "Завдання") — жодного дубля.
// ============================================================================

export const CONTENT_FIELDS_PANEL_CLASS =
  "overflow-clip flex flex-col gap-3 rounded-[16px] border border-[#E8D9A6] bg-[#FFFCF2] p-[14px_16px]";

// h-10=40px/radius12/hairline #DDD9EE/14px текст — задача дає інші числа,
// ніж GOLD_INPUT_CLASS (gold-field-styles.ts, h-10/border #E5E2EE/15px,
// спільний з іншими картками "Основна інформація" тощо) — НЕ чіпаємо той
// спільний клас, окремий тут САМЕ для цієї панелі.
export const CONTENT_FIELD_INPUT_CLASS =
  "h-10 w-full rounded-[12px] border border-[#DDD9EE] bg-white px-[14px] text-[14px] text-[#1A1747] focus:outline-none focus:border-[#C9A24A] disabled:opacity-60";

// Той самий інпут-клас + appearance-none (рідний шеврон ховаємо) — сам
// індиго-шеврон малює окрема іконка (ChevronDown, position:absolute)
// поверх, у виклику компонента, не тут (inline data-URI background-image
// в Tailwind arbitrary-value — крихкий синтаксис, зайвий ризик без
// браузера під рукою; окрема іконка — той самий візуальний результат,
// надійніший спосіб).
export const CONTENT_FIELD_SELECT_CLASS = `${CONTENT_FIELD_INPUT_CLASS} appearance-none pr-9`;

// Дрібна приглушена підказка одразу після лейбла "НАЗВА БЛОКУ" — НЕ
// частина gold-капітелей (normal-case скасовує успадкований uppercase
// .field-label, свій колір/вага/розмір — пряме, не успадковане
// значення, тож перебиває батьківське незалежно від специфічності).
export const CONTENT_FIELD_HINT_CLASS = "text-[11px] font-semibold normal-case tracking-normal text-[#9A8F68]";

// "Додати до блоку" — той самий indigo-чип-колір, що INDIGO_CHIP_CLASS,
// лише 40px/18px padding (задача дає інше число САМЕ для цього місця) —
// окремий constant, не той самий (36px) клас із іншим padding через
// конфліктні класи в одному class-list.
export const ADD_EXISTING_CHIP_CLASS =
  "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D7D4F0] bg-[#EEEDFB] px-[18px] text-[13px] font-bold text-[#2E2A8F] hover:bg-[#e4e2f9] disabled:cursor-not-allowed disabled:opacity-50";

// "Прибрати з блоку" — пілюля (не квадратна іконка-кнопка, на відміну
// від TASK_ROW_ICON_BTN_CLASS): bg БІЛИЙ (не #EEEDFB), той самий
// indigo-контур/текст.
export const REMOVE_FROM_BLOCK_PILL_CLASS =
  "inline-flex h-[30px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D7D4F0] bg-white px-3 text-[12px] font-bold text-[#2E2A8F] hover:bg-[#f7f7fb]";

export const DANGER_ZONE_PANEL_CLASS =
  "flex flex-wrap items-center gap-3 rounded-[16px] border border-[#F0CFC7] bg-[#FEF6F3] p-[12px_16px]";
export const DANGER_ZONE_LABEL_CLASS = "shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#B26A58]";
const DANGER_BTN_BASE =
  "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E7B9AD] px-3 text-[13px] font-bold text-[#9A3A25]";
export const DANGER_BTN_CLASS = `${DANGER_BTN_BASE} bg-white hover:bg-[#fdf0ec]`;
export const DANGER_BTN_STRONG_CLASS = `${DANGER_BTN_BASE} bg-[#FBEAE6] hover:bg-[#f7ddd6]`;
