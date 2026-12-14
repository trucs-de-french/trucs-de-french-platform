"use client";

import { Save } from "lucide-react";
import { useSaveFormStatus } from "@/components/save-form";
import { SAVE_PILL_CLASS_SM, SAVE_PILL_GRADIENT, SAVE_PILL_SHADOW_SM } from "./save-pill-style";

// «Зберегти» всередині картки "Основна інформація" — задача "save
// button inside the card": той самий сабміт, що головна кнопка внизу
// сторінки, БЕЗ окремого save-шляху. Звичайний type=submit усередині
// тієї самої <form> (SaveForm, page.tsx) — сабміт іде через той самий
// onSubmit/handleSubmit, що й головна кнопка. pending/showSaved/
// error/підписи читаються з SaveFormStatusContext (save-form.tsx), не
// дублюються — той самий стан, що й головна кнопка внизу, тож
// "Збережено"/помилка тут завжди синхронні з нею.
//
// Задача-фікс "bring the button closer to the cover controls" — БЕЗ
// власного margin-top тут: картка (page.tsx, .cabinet-card flex
// flex-col gap-3) уже дає РІВНО 12px між КОЖНОЮ парою полів (Назва→
// Ціна→Обкладинка→ця кнопка) через свій flex-gap — власний margin-top
// на цій обгортці лише додавався б ПОВЕРХ тих 12px (було mt-5=20px,
// разом із gap-3 — 32px видимого проміжку, а не задані 20px), а не
// визначав фінальний зазор сам по собі. Прибравши його, кнопка отримує
// ТІ САМІ 12px, що й решта рядків картки — не більше.
export function InlineSaveButton() {
  const { pending, showSaved, error, saveLabel, savedLabel } = useSaveFormStatus();

  return (
    <div className="flex items-center gap-3">
      <button
        type="submit"
        disabled={pending}
        className={SAVE_PILL_CLASS_SM}
        style={{ background: SAVE_PILL_GRADIENT, boxShadow: SAVE_PILL_SHADOW_SM }}
      >
        <Save size={18} aria-hidden="true" />
        {pending ? "Зберігаю..." : saveLabel}
      </button>
      {showSaved && <span className="text-sm font-bold text-[#1F8F72]">{savedLabel}</span>}
      {error && <span className="text-sm text-red-600 dark:text-red-400">{error}</span>}
    </div>
  );
}
