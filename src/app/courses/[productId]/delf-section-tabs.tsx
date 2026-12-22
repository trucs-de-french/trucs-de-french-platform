"use client";

import { useState, type ReactNode } from "react";
import { Headphones, BookOpen, Pencil, Mic, Target, Clock, type LucideIcon } from "lucide-react";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS, EXAM_STRUCTURE, type ExamSection } from "@/lib/delf/exam-structure";
import type { DelfLevel } from "@/lib/delf/evaluation-grids";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { useDictionaryHint, DictionaryHintPill, DictionaryHintCard } from "./dictionary-hint";

// Той самий набір іконок, що вже в "Огляді іспиту" (delf-exam-overview.tsx,
// SECTION_ICON) — навмисний невеликий дублікат (4 рядки), щоб не чіпати
// той уже готовий і неповʼязаний файл заради переіменування на export.
const SECTION_ICON: Record<ExamSection, LucideIcon> = {
  CO: Headphones,
  CE: BookOpen,
  PE: Pencil,
  PO: Mic,
};
const SECTION_NAME_KEY: Record<ExamSection, MessageKey> = {
  CO: "delf.section.co",
  CE: "delf.section.ce",
  PE: "delf.section.pe",
  PO: "delf.section.po",
};
const VALID_LEVELS: readonly string[] = ["A1", "A2", "B1", "B2"];

// Пілюлі CO/CE/PE/PO (задача "restyle the student DELF test page", п.3) —
// ДОСІ не було жодного механізму вибору секції: delf-test-tasks.tsx раніше
// рендерив усі секції з контентом одна під одною, кожну під власним <h2>.
// Це НОВИЙ локальний перемикач видимості (той самий useState-патерн, що
// DelfModeTabs вище, — чистий UI-рівень, без запитів/роутингу/читання
// URL), а не "перевикористання наявного" — наявного просто не було. Секції
// БЕЗ контенту (content[section] відсутній) — пілюля в стані "вимкнено"
// (dashed/приглушена, disabled), клікнути не можна; на даному етапі немає
// ні реального "замкнено", ні авто-перемикання — лише "є контент" чи ні.
export function DelfSectionTabs({
  level,
  lang,
  content,
  userId,
}: {
  level: string | null;
  lang: UiLang;
  content: Partial<Record<ExamSection, ReactNode>>;
  userId: string | null;
}) {
  const available = EXAM_SECTIONS.filter((section) => content[section] != null);
  const [active, setActive] = useState<ExamSection | null>(available[0] ?? null);
  const hint = useDictionaryHint(userId);

  if (available.length === 0) return null;

  const selected = active && available.includes(active) ? active : available[0];

  const isValidLevel = level !== null && VALID_LEVELS.includes(level);
  const timing = isValidLevel ? EXAM_STRUCTURE[level as DelfLevel] : null;

  const title = lang === "fr" ? EXAM_SECTION_LABELS[selected] : t(lang, SECTION_NAME_KEY[selected]);
  const durationText = timing
    ? selected === "PO"
      ? t(lang, "delf.section.durationPo", { minutes: timing.minutes[selected], prep: timing.poPrepMinutes })
      : t(lang, "delf.section.duration", { minutes: timing.minutes[selected] })
    : null;
  const pointsText = `25 ${t(lang, "delf.section.pointsLabel")}`;

  return (
    <div>
      <div className="delf-section-pill-row" role="tablist">
        {EXAM_SECTIONS.map((section) => {
          const Icon = SECTION_ICON[section];
          const enabled = available.includes(section);
          const isActive = section === selected;
          return (
            <button
              key={section}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={!enabled}
              onClick={() => setActive(section)}
              className={`delf-section-pill ${
                isActive ? "delf-section-pill--selected" : enabled ? "" : "delf-section-pill--disabled"
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{section}</span>
            </button>
          );
        })}
      </div>

      <div className="delf-skill-info-row">
        <div className="delf-skill-info-left">
          <span className="delf-skill-name">{title}</span>
          <span className="delf-skill-chip">
            <Target size={15} aria-hidden="true" className="delf-skill-chip-icon" />
            {pointsText}
          </span>
          {durationText && (
            <span className="delf-skill-chip">
              <Clock size={15} aria-hidden="true" className="delf-skill-chip-icon" />
              {durationText}
            </span>
          )}
        </div>
        <DictionaryHintPill lang={lang} open={hint.open} onToggle={hint.toggle} panelId={hint.panelId} />
      </div>

      {hint.open && <DictionaryHintCard lang={lang} panelId={hint.panelId} onClose={hint.close} />}

      {content[selected]}
    </div>
  );
}
