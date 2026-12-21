"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { Z_MODAL } from "@/lib/z-layers";
import { EXAM_SECTION_LABELS, type ExamSection } from "@/lib/delf/exam-structure";
import type { DelfLevel } from "@/lib/delf/evaluation-grids";
import { getSkillDetail, skillText, LABEL_FORMAT_QCM } from "@/lib/delf/skill-details";

const SECTION_NAME_KEY: Record<ExamSection, MessageKey> = {
  CO: "delf.section.co",
  CE: "delf.section.ce",
  PE: "delf.section.pe",
  PO: "delf.section.po",
};

// Модалка деталей навички (клік по картці "Огляд іспиту") — portal поза
// .cabinet (document.body), тому буквальний hex усюди в CSS нижче (.delf-
// skill-modal-*, globals.css), не --cabinet-* (ці токени там недосяжні,
// той самий принцип, що вже .delf-course-*). Фокус-пастка й повернення
// фокуса — той самий підхід, що TrainExitDialog (cabinet/train-exit-
// dialog.tsx): захопити РЕАЛЬНИЙ активний елемент (саму картку, щойно
// клікнуту) при монтуванні, повернути на нього при демонтажі. Блокування
// скролу — лише document.body.style.overflow (karaoke.tsx), без жодних
// transform/filter/overflow на предках липких панелей.
export function SkillDetailModal({
  level,
  section,
  lang,
  onClose,
  testsHref,
  materialsHref,
}: {
  level: DelfLevel;
  section: ExamSection;
  lang: UiLang;
  onClose: () => void;
  testsHref: string;
  materialsHref: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const detail = getSkillDetail(level, section);
  const frenchName = EXAM_SECTION_LABELS[section];
  const skillName = lang === "fr" ? frenchName : t(lang, SECTION_NAME_KEY[section]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const current = panelRef.current;
      if (!current) return;
      const focusables = current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const firstEl = focusables[0];
      const lastEl = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- лише монтування/демонтування, той самий принцип, що TrainExitDialog
  }, []);

  const checksText = skillText(detail.checks, lang);
  const howText = skillText(detail.how, lang);
  const scoringText = skillText(detail.scoring, lang);
  const tipText = skillText(detail.tip, lang);

  return createPortal(
    <div className={`delf-skill-modal-overlay ${Z_MODAL}`} onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="delf-skill-modal-panel"
      >
        <div className="delf-skill-modal-header">
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={t(lang, "delf.skillModal.closeAria")}
            className="delf-skill-modal-x"
          >
            <X size={20} aria-hidden="true" />
          </button>
          <h2 id={titleId} className="delf-skill-modal-title">
            {skillName}
          </h2>
          <span className="delf-skill-modal-level-chip">{level}</span>
          {lang !== "fr" && <p className="delf-skill-modal-fr-name">{frenchName}</p>}
        </div>

        <div className="delf-skill-modal-facts">
          {detail.facts.map((fact, i) => (
            <div key={i} className="delf-skill-modal-fact">
              <p className="delf-skill-modal-fact-value">{skillText(fact.value, lang)}</p>
              <p
                className={
                  fact.label === LABEL_FORMAT_QCM
                    ? "delf-skill-modal-fact-label delf-skill-modal-fact-label--long"
                    : "delf-skill-modal-fact-label"
                }
              >
                {skillText(fact.label, lang)}
              </p>
            </div>
          ))}
        </div>

        <div className="delf-skill-modal-columns">
          <div className="delf-skill-modal-col">
            {checksText && (
              <section>
                <p className="delf-skill-modal-section-label">{t(lang, "delf.skillModal.checks")}</p>
                <p className="delf-skill-modal-text">{checksText}</p>
              </section>
            )}
            {detail.parts.length > 0 && (
              <section>
                <p className="delf-skill-modal-section-label">{t(lang, "delf.skillModal.parts")}</p>
                {detail.parts.length === 1 ? (
                  <p className="delf-skill-modal-text">{skillText(detail.parts[0], lang)}</p>
                ) : (
                  <ol className="delf-skill-modal-parts-list">
                    {detail.parts.map((part, i) => (
                      <li key={i} className="delf-skill-modal-part-row">
                        <span className="delf-skill-modal-part-num" aria-hidden="true">
                          {i + 1}
                        </span>
                        <p className="delf-skill-modal-text">{skillText(part, lang)}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
          </div>

          <div className="delf-skill-modal-col">
            {howText && (
              <section>
                <p className="delf-skill-modal-section-label">{t(lang, "delf.skillModal.how")}</p>
                <p className="delf-skill-modal-text">{howText}</p>
              </section>
            )}
            {scoringText && (
              <section>
                <p className="delf-skill-modal-section-label">{t(lang, "delf.skillModal.scoring")}</p>
                <p className="delf-skill-modal-text">{scoringText}</p>
              </section>
            )}
            {tipText && (
              <section>
                <p className="delf-skill-modal-section-label">{t(lang, "delf.skillModal.tip")}</p>
                <p className="delf-skill-modal-text">{tipText}</p>
              </section>
            )}
          </div>
        </div>

        <p className="delf-skill-modal-note">{t(lang, "delf.skillModal.note")}</p>

        <div className="delf-skill-modal-footer">
          <button type="button" onClick={onClose} className="delf-skill-modal-btn delf-skill-modal-btn--secondary">
            {t(lang, "delf.skillModal.close")}
          </button>
          <a href={testsHref} className="delf-skill-modal-btn delf-skill-modal-btn--secondary">
            {t(lang, "delf.skillModal.toTests")}
          </a>
          <a href={materialsHref} className="delf-skill-modal-btn delf-skill-modal-btn--primary">
            {t(lang, "delf.tabs.materials")}
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
}
