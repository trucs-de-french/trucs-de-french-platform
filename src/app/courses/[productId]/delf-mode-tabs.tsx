"use client";

import { useState, type ReactNode } from "react";
import { Dumbbell, Clock, type LucideIcon } from "lucide-react";
import { H1_TO_CONTENT } from "@/lib/spacing";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

// Картки режиму (задача "restyle the student DELF test page", варіант 3) —
// той самий механізм вибору, що й раніше (локальний useState, кнопки, не
// лінки/query) — РЕСТАЙЛІНГ, не нова поведінка: Examen і далі лишається
// текстовою заглушкою (exam-симуляція ще не побудована, Examen-логіка
// (таймер тощо) цією задачею свідомо не чіпається).
const TABS: { value: "entrainement" | "examen"; label: string; icon: LucideIcon; descKey: MessageKey }[] = [
  { value: "entrainement", label: "Entraînement", icon: Dumbbell, descKey: "delf.testPage.modeEntrainementDesc" },
  { value: "examen", label: "Examen", icon: Clock, descKey: "delf.testPage.modeExamenDesc" },
];

export function DelfModeTabs({
  level,
  lang,
  entrainementContent,
}: {
  level: string | null;
  lang: UiLang;
  entrainementContent: ReactNode;
}) {
  const [tab, setTab] = useState<"entrainement" | "examen">("entrainement");

  return (
    <div className={H1_TO_CONTENT}>
      <div className="delf-mode-card-grid">
        {TABS.map((tabDef) => {
          const Icon = tabDef.icon;
          const isActive = tab === tabDef.value;
          return (
            <button
              key={tabDef.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => setTab(tabDef.value)}
              className={`delf-mode-card ${isActive ? "delf-mode-card--selected" : ""}`}
            >
              <span className="delf-mode-card-head">
                <Icon size={28} strokeWidth={2} aria-hidden="true" className="delf-mode-card-icon" />
                <span className="delf-mode-card-title">{tabDef.label}</span>
              </span>
              <span className="delf-mode-card-desc">{t(lang, tabDef.descKey)}</span>
            </button>
          );
        })}
      </div>

      {tab === "entrainement" ? (
        entrainementContent
      ) : (
        <p className="mt-4 text-neutral-500 dark:text-neutral-400">
          Симуляція іспиту DELF {level ?? ""} — з&apos;явиться на наступному етапі.
        </p>
      )}
    </div>
  );
}
