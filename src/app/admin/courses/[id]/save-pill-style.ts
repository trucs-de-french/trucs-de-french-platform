// Спільний indigo-градієнт двох save-пілюль цієї сторінки — менша
// (inline-save-button.tsx, у картці "Основна інформація") і більша
// (page.tsx, SaveForm "Фон сцен курсу" через saveButtonClassName/
// saveButtonInlineStyle/saveIcon) — задача прямо просить "reuse the same
// shared button styles ... instead of duplicating them": градієнт тут
// ОДИН, а не два однакових літерали; тіні різні (менший/більший розмір
// дають різний blur/spread/opacity за специфікацією), тож лишаються
// окремими константами.
export const SAVE_PILL_GRADIENT = "linear-gradient(180deg, #5A55E0, #4540C8)";

export const SAVE_PILL_CLASS_SM =
  "inline-flex h-[46px] items-center gap-2 rounded-full px-7 text-[16px] font-extrabold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8] disabled:opacity-50";
export const SAVE_PILL_SHADOW_SM = "0 5px 14px rgba(69,64,200,0.3), inset 0 1px 0 rgba(255,255,255,0.25)";

export const SAVE_PILL_CLASS_LG =
  "inline-flex h-[54px] items-center gap-2 rounded-full px-[34px] text-[17px] font-extrabold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8] disabled:opacity-50";
export const SAVE_PILL_SHADOW_LG = "0 6px 16px rgba(69,64,200,0.35), inset 0 1px 0 rgba(255,255,255,0.25)";
