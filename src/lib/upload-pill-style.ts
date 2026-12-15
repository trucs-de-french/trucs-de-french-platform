import { Loader2, Check, AlertCircle, type LucideIcon } from "lucide-react";

// Спільні стани пілюлі/іконки завантаження курс-конструктора (FileUpload,
// file-upload.tsx) — ОДНЕ джерело замість копіювання цих hex у кожному з
// місць виклику (variant="pill"/"icon"/"icon-tinted"/"icon-tinted-sm").
// "busy" охоплює і "hashing", і "uploading" — FileUpload сам вирішує,
// коли застосувати: учительці однаково видно лише "триває, не клікабельно".
export type UploadPillPhase = "busy" | "success" | "error";

export type UploadPillVisual = {
  icon: LucideIcon;
  // Спінер крутиться лише коли дозволяє рух (prefers-reduced-motion) —
  // caller додає клас "motion-safe:animate-spin" (Tailwind-модифікатор
  // сам читає медіа-запит, жодного ручного JS/CSS тут не потрібно), не
  // голий "animate-spin": іконка лишається статичною, коли рух вимкнено,
  // замість оберту.
  spin: boolean;
  className: string;
};

// border (без явної ширини, завжди 1px за Tailwind-дефолтом) — ОДНА й та
// сама ширина для normal/busy/success/error, той самий 1px, що вже
// ICON_BTN_CLASS/PILL_INDIGO тощо по всьому курс-конструктору. Задача
// дає "border 0.5px" для normal/success, але icon-tinted-sm (file-
// upload.tsx) будує цей клас ПОВЕРХ ICON_BTN_BASE, що вже задає бордер
// власним "border" (1px) — друга утиліта з ІНШОЮ шириною для тієї самої
// властивості конфліктувала б (виграш залежить від порядку генерації в
// Tailwind, не від порядку класів у className), тож усі 4 стани тут
// свідомо лишаються на одній ширині 1px, не 0.5px.
export function uploadPillVisual(phase: UploadPillPhase): UploadPillVisual {
  switch (phase) {
    case "busy":
      return { icon: Loader2, spin: true, className: "border border-[#D7D4F0] bg-[#EEEDFB] text-[#2E2A8F]" };
    case "success":
      return { icon: Check, spin: false, className: "border border-[#BFDCC6] bg-[#E7F3EA] text-[#2F6B3F]" };
    case "error":
      return { icon: AlertCircle, spin: false, className: "border border-[#F0CFC7] bg-[#FBEAE6] text-[#9A3A25]" };
  }
}

// Лише колір іконки (без border/bg), як сирий hex — для variant="icon"
// (file-upload.tsx): той залишається прозорою, нетінтованою кнопкою
// (ICON_BUTTON) навіть у стані busy/success/error, тож тут підмінюється
// ЛИШЕ колір самої іконки, не вигляд кнопки цілком. Сирий hex (не
// Tailwind-клас "text-[...]") — викликач застосовує як inline style:
// text-[#3b36c4] з ICON_BUTTON і клас-конкурент тут мали б однакову
// специфічність, тож перемагав би порядок генерації Tailwind, не
// порядок класів у className; inline style ґарантовано виграє.
export const ICON_PHASE_COLOR: Record<UploadPillPhase, string> = {
  busy: "#2E2A8F",
  success: "#2F6B3F",
  error: "#9A3A25",
};

// "Normal" (idle) пілюлі — ТІ САМІ hex, що задача дає для цього стану
// (раніше в file-upload.tsx були трохи інші #C9C7F0/#2E2A9A) — тепер усі
// 4 стани лежать в одному місці й відрізняються лише кольором/іконкою,
// не бордером/розміром/радіусом (ті лишає виклик — "keep the same size,
// the same radius" із задачі).
export const UPLOAD_PILL_IDLE_CLASS = "border border-[#D7D4F0] bg-[#EEEDFB] text-[#2E2A8F]";

export const UPLOAD_PILL_SUCCESS_REVERT_MS = 3000;

export const UPLOAD_UPLOADING_LABEL = "Завантажую…";
export const UPLOAD_ERROR_LABEL = "Не вдалося, спробуйте ще раз";
