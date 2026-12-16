// Локальні стилі сторінки "Нотатки" (admin/notes/**) — задача "admin
// section «Нотатки»": літеральний hex поза .cabinet-скоупом (--cabinet-*
// тут не визначені), той самий принцип, що icon-button-style.ts/
// gold-field-styles.ts /admin/courses/[id]/**. Класи звідти (FIELD_LABEL_
// CLASS/FIELD_HELPER_CLASS/SAVE_PILL_CLASS/ICON_BTN_DANGER_PILL_CLASS/
// TAG_MIN_WIDTH_CLASS/.task-sticky-bar) імпортуються напряму в
// notes-page-client.tsx/note-card.tsx/note-form.tsx — не копіюються сюди.

export const SEARCH_INPUT_CLASS =
  "h-10 w-full rounded-[10px] border border-[#DDD9EE] bg-white px-[12px] text-[14px] text-[#1A1747] placeholder:text-[#9A98B5] focus:outline-none focus:border-[#C9A24A]";

const CHIP_BASE =
  "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D7D4F0] px-3 text-[13px] font-bold text-[#2E2A8F] transition-colors";

export const GROUP_CHIP_CLASS = `${CHIP_BASE} bg-white hover:bg-[#F6F5FD]`;
export const GROUP_CHIP_ACTIVE_CLASS = `${CHIP_BASE} bg-[#EEEDFB] hover:bg-[#E4E2F8]`;

export const GROUP_CHIP_COUNT_CLASS =
  "inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#2E2A8F] px-[6px] text-[11px] font-extrabold text-white";

// Картка нотатки — кольорова смуга зліва через border-left, не box-shadow
// (задача: "left stripe 4px"). kind=note -> indigo; kind=prompt -> gold.
export const NOTE_CARD_BASE_CLASS =
  "overflow-clip rounded-[12px] border-[0.5px] border-[#E8D9A6] bg-white";
export const NOTE_CARD_STRIPE_COLOR: Record<"note" | "prompt", string> = {
  note: "#5B54C9",
  prompt: "#E2C45E",
};

export const NOTE_CARD_HEADER_CLASS =
  "flex w-full items-center gap-2.5 px-[14px] py-[12px] text-left";

export const NOTE_TYPE_TAG_CLASS: Record<"note" | "prompt", string> = {
  note: "inline-flex shrink-0 items-center justify-center rounded-[6px] bg-[#EEEDFB] px-[8px] py-[3px] text-[11px] font-extrabold text-[#2E2A8F]",
  prompt: "inline-flex shrink-0 items-center justify-center rounded-[6px] bg-[#FBF4DC] px-[8px] py-[3px] text-[11px] font-extrabold text-[#8A6D1E]",
};

export const NOTE_WARNING_PLATE_CLASS =
  "rounded-[10px] border-[0.5px] border-[#E2C45E] bg-[#FBF4DC] px-[12px] py-[8px] text-[13px] text-[#6B5413]";

export const NOTE_BODY_BOX_CLASS =
  "rounded-[10px] border-[0.5px] border-[#E8D9A6] bg-[#FFFCF2] px-[14px] py-[12px] text-[14px] leading-[1.65] text-[#1A1747]";

export const COPY_PILL_DEFAULT_CLASS =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D7D4F0] bg-[#EEEDFB] px-3 text-[13px] font-bold text-[#2E2A8F] transition-colors hover:bg-[#E4E2F8]";
export const COPY_PILL_SUCCESS_CLASS =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-[#BFDCC6] bg-[#E7F3EA] px-3 text-[13px] font-bold text-[#2F6B3F]";

// Іконка редагувати (36px, нейтральна) — не DANGER_PILL (та — лише
// руйнівна дія), не INDIGO_CHIP (та — вибір/фільтр) — своя нейтральна
// плитка, задача прямо каже "icon button edit (36px round, neutral)".
export const EDIT_ICON_BTN_CLASS =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5E2EE] bg-[#F7F6FB] text-[#55546B] transition-colors hover:bg-[#EFEDF7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4540C8] disabled:opacity-40 disabled:pointer-events-none";

export const DASHED_TILE_CLASS =
  "flex h-[46px] w-full items-center justify-center gap-2 rounded-[12px] border-[1.5px] border-dashed border-[#D8BC6A] bg-[#FFFCF2] text-[14px] font-bold text-[#8A6A1C] transition-colors hover:bg-[#FBF4DC]";

export const NOTE_FORM_CARD_CLASS =
  "flex flex-col gap-3 rounded-[14px] border-[0.5px] border-[#E8D9A6] bg-[#FFFCF2] p-[16px]";

export const SEGMENT_CLASS =
  "inline-flex overflow-clip rounded-full border border-[#D7D4F0] bg-white";
export const SEGMENT_OPTION_CLASS =
  "px-4 py-[7px] text-[13px] font-bold text-[#2E2A8F] transition-colors";
export const SEGMENT_OPTION_ACTIVE_CLASS = "bg-[#EEEDFB]";

// М'який теплий тон для inline-помилок валідації (НЕ червоний — задача
// прямо каже "soft warm tone (not red)") — той самий відтінок, що
// countLabel/#8A6A1C у vocab-picker-dialog.tsx/FIELD_HELPER-палітрі.
export const FIELD_ERROR_CLASS = "mt-1 text-[13px] text-[#8A6D1E]";
