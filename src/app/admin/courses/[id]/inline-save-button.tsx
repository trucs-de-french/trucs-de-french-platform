"use client";

import { Save } from "lucide-react";
import { useSaveFormStatus } from "@/components/save-form";

// «Зберегти» всередині картки "Основна інформація" — задача "save
// button inside the card": той самий сабміт, що головна кнопка внизу
// сторінки, БЕЗ окремого save-шляху. Звичайний type=submit усередині
// тієї самої <form> (SaveForm, page.tsx) — сабміт іде через той самий
// onSubmit/handleSubmit, що й головна кнопка. pending/showSaved/
// error/підписи читаються з SaveFormStatusContext (save-form.tsx), не
// дублюються — той самий стан, що й головна кнопка внизу, тож
// "Збережено"/помилка тут завжди синхронні з нею.
export function InlineSaveButton() {
  const { pending, showSaved, error, saveLabel, savedLabel } = useSaveFormStatus();

  return (
    <div className="mt-5 flex items-center gap-3">
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-[46px] items-center gap-2 rounded-full px-7 text-[16px] font-extrabold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8] disabled:opacity-50"
        style={{
          background: "linear-gradient(180deg, #5A55E0, #4540C8)",
          boxShadow: "0 5px 14px rgba(69,64,200,0.3), inset 0 1px 0 rgba(255,255,255,0.25)",
        }}
      >
        <Save size={18} aria-hidden="true" />
        {pending ? "Зберігаю..." : saveLabel}
      </button>
      {showSaved && <span className="text-sm font-bold text-[#1F8F72]">{savedLabel}</span>}
      {error && <span className="text-sm text-red-600 dark:text-red-400">{error}</span>}
    </div>
  );
}
