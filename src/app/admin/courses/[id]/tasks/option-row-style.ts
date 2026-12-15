// Задача "option rows" — відповідь-рядки редакторів із correct-чекбоксом
// (multiple_choice/listening/word_choice): картка варіанту, круглий
// 24px-тоглер, пілюля "Правильна", текстове поле варіанту, суцільний
// "+ варіант"-дашед-тайл, поля "Бали"/"Підказка" заголовка речення.
// Спільний для всіх трьох редакторів — один набір класів замість трьох
// копій. Буквальний hex (поза .cabinet-* скоупом — CLAUDE.md), без
// dark:-варіантів (той самий принцип, що вже scene-edit-styles.ts).
import { TAG_MIN_WIDTH_CLASS } from "../scenes/[sceneId]/scene-edit-styles";

export const OPTION_CARD_CLASS =
  "flex flex-col gap-1.5 overflow-clip rounded-[14px] border border-[#E6E3F5] bg-white p-[8px_10px_8px_14px]";
export const OPTION_CARD_CORRECT_CLASS =
  "flex flex-col gap-1.5 overflow-clip rounded-[14px] border border-[#BFE3CE] bg-[#F0FAF4] p-[8px_10px_8px_14px]";
// Застосовувати разом з CLASS вище: style={{ borderLeftWidth: 4, borderLeftColor: "#4FAE80" }}
// — та сама техніка кольорової смуги зліва, що TASK_ROW_CARD_CLASS
// (scene-edit-styles.ts), лише тут бордер-колір самої картки теж інший
// (correct-стан), тож класом саму ширину лівого борда не перевизначити
// без інлайн-стилю (clas порядок у Tailwind не гарантує перемогу).

const OPTION_TOGGLE_BASE =
  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#4540C8]";
export const OPTION_TOGGLE_OFF_CLASS = `${OPTION_TOGGLE_BASE} border-[#C9C6E3] bg-white text-transparent`;
export const OPTION_TOGGLE_ON_CLASS = `${OPTION_TOGGLE_BASE} border-[#4FAE80] bg-[#4FAE80] text-white`;

export const CORRECT_PILL_CLASS =
  `inline-flex h-6 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[#DDF3E6] px-[10px] text-[12px] font-bold text-[#1E6B45] ${TAG_MIN_WIDTH_CLASS}`;

export const OPTION_TEXT_INPUT_CLASS =
  "h-10 min-w-0 flex-1 rounded-[12px] border border-[#DDD9EE] bg-white px-3 text-[15px] text-[#1A1747] focus:outline-none focus:border-[#4540C8]";

// Задача-фікс "align repeating pills/tags" — min-w, той самий
// TAG_MIN_WIDTH_CLASS, що «ПРИКЛАД»/«РЕПЛІКА» (scene-edit-styles.ts) —
// один спільний розмір для КОЖНОГО короткого gold-капітелі тегу
// конструктора, не трійка окремих магічних чисел.
export const IMAGE_TAG_CLASS =
  `inline-flex h-[18px] shrink-0 items-center justify-center rounded-[6px] bg-[#FAF1D6] px-[6px] text-[10px] font-bold uppercase tracking-[0.08em] text-[#B8923A] ${TAG_MIN_WIDTH_CLASS}`;

export const IMAGE_PREVIEW_CLASS =
  "h-11 w-11 shrink-0 rounded-[10px] border border-[#D7D4F0] bg-white object-contain";

// "+ варіант" — той самий dashed-gold тайл, що ADD_VOCAB_PILL_CLASS/
// DASHED_GOLD_TILE_CLASS (scene-edit-styles.ts), лише 40px замість 46 —
// на всю ширину рядка (не self-start text-link, як було).
export const OPTION_ADD_TILE_CLASS =
  "flex h-10 w-full items-center justify-center gap-2 rounded-[12px] border-[1.5px] border-dashed border-[#D8BC6A] bg-[#FFFCF2] text-[14px] font-bold text-[#8A6A12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8]";

export const POINTS_LABEL_CLASS = "shrink-0 text-[13px] font-medium text-[#6B6A85]";
export const POINTS_INPUT_CLASS =
  "h-10 w-[72px] shrink-0 rounded-[12px] border border-[#DDD9EE] bg-white text-center text-[15px] text-[#1A1747] focus:outline-none focus:border-[#4540C8]";
