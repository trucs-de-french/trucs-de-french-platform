"use client";

import { ChevronUp, Lightbulb } from "lucide-react";
import { useT } from "@/lib/i18n/context";

// Пілюля-тригер панелі "Explication" (задача "add an Explication panel
// to the student CE exercise rows", stage 2/3 — лише кнопка-тригер тут,
// сама панель ще не існує, Stage 3 додасть елемент із id === panelId).
// Рендериться лише в CE-картці (delf-ce-block.tsx передає toggle-об'єкт
// лише коли mode==="entrainement" && у рядка є [[explication]] && УСІ
// задачі рядка вже перевірені) — інші виклик-сайти ExerciseBlock/
// ExerciseCard просто не передають цей проп узагалі, пілюля там ніколи
// не рендериться (не лише схована CSS — компонент не монтується).
export type ExplicationToggle = {
  open: boolean;
  onToggle: () => void;
  panelId: string;
};

export function ExplicationPill({ open, onToggle, panelId }: ExplicationToggle) {
  const { t } = useT();
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={onToggle}
      className={`delf-ce-explication-pill ${open ? "delf-ce-explication-pill--open" : ""}`}
    >
      {open ? <ChevronUp size={14} aria-hidden="true" /> : <Lightbulb size={14} aria-hidden="true" />}
      {t("delf.testPage.explicationPill")}
    </button>
  );
}
