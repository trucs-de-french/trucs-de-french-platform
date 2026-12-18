"use client";

import { useState, type ReactNode } from "react";

// Дві картки замість табів (DelfModeTabs) — задача прямо описує дизайн як
// "two cards" на /try, не вкладки. Entraînement відкриває контент ПІД
// картками (клієнтський тогл, той самий принцип, що DelfModeTabs: сервер
// рендерить вправи заздалегідь, картка лише показує/ховає готовий
// ReactNode). Mode examen — завжди disabled, "незабаром" (симуляція з
// таймером ще не побудована).
export function TrialModeCards({ entrainementContent }: { entrainementContent: ReactNode }) {
  const [open, setOpen] = useState(false);

  if (open) {
    return (
      <div className="mt-6">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-sm font-semibold text-brand hover:underline"
        >
          ← Назад до вибору режиму
        </button>
        <div className="mt-4">{entrainementContent}</div>
      </div>
    );
  }

  return (
    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex flex-col items-start gap-2 rounded-[18px] border-[1.5px] border-[#dcbd6e] bg-white p-5 text-left shadow-sm transition hover:opacity-90 dark:border-white/10 dark:bg-white/[0.06]"
      >
        <span className="font-heading text-lg font-extrabold text-[#1a1640] dark:text-[#f6dc8e]">
          Entraînement
        </span>
        <span className="text-sm text-[#55546b] dark:text-white/70">
          Без таймера, можна проходити у власному темпі.
        </span>
      </button>

      <div
        aria-disabled="true"
        title="Незабаром"
        className="flex flex-col items-start gap-2 rounded-[18px] border-[1.5px] border-dashed border-[#dcbd6e] bg-white/60 p-5 text-left opacity-60 dark:border-white/10 dark:bg-white/[0.03]"
      >
        <span className="font-heading text-lg font-extrabold text-[#1a1640] dark:text-[#f6dc8e]">
          Mode examen
        </span>
        <span className="text-sm text-[#55546b] dark:text-white/70">З таймером, як на іспиті — незабаром.</span>
      </div>
    </div>
  );
}
