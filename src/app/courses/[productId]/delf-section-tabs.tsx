"use client";

import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Headphones,
  BookOpen,
  Pencil,
  Mic,
  RotateCcw,
  AlertCircle,
  Target,
  Clock,
  ArrowRight,
  ArrowLeft,
  type LucideIcon,
} from "lucide-react";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS, EXAM_STRUCTURE, type ExamSection } from "@/lib/delf/exam-structure";
import type { DelfLevel } from "@/lib/delf/evaluation-grids";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { useDictionaryHint, DictionaryHintPill, DictionaryHintCard } from "./dictionary-hint";
import { CeRetryContext } from "./ce-retry-context";
import { RetryConfirmDialog, useIsPhoneViewport } from "@/components/exercises/retry-confirm-dialog";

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
  productId,
}: {
  level: string | null;
  lang: UiLang;
  content: Partial<Record<ExamSection, ReactNode>>;
  userId: string | null;
  productId: string;
}) {
  const available = EXAM_SECTIONS.filter((section) => content[section] != null);
  const [active, setActive] = useState<ExamSection | null>(available[0] ?? null);
  const hint = useDictionaryHint(userId);

  // "add retry controls to the DELF CE test page", п.B — "Refaire le
  // test" рейтингує ЧЕРЕЗ CeRetryContext (ce-retry-context.tsx), бо
  // кожен DelfCeExerciseCard (Exercice 1/2/3 — ОКРЕМІ інстанси того
  // самого компонента) опиняється ГЛИБОКО всередині content["CE"] —
  // ReactNode, зібраний на сервері (delf-test-tasks.tsx), непрозорий
  // для цього клієнтського компонента, окрім як через контекст.
  // checkedCardIds — хто з них повідомив "у мене є хоч щось перевірене"
  // (reportChecked); кнопка видима, лише коли це множина непорожня.
  const [checkedCardIds, setCheckedCardIds] = useState<ReadonlySet<string>>(new Set());
  const [resetAllSignal, setResetAllSignal] = useState(0);
  const [confirmingRetryAll, setConfirmingRetryAll] = useState(false);
  // "confirm before per-task Refaire resets", п.6 — "only one inline
  // row open at a time": один id на всю сторінку, усі RetryPill
  // (retry-pill.tsx) порівнюють свій власний useId() із цим значенням.
  const [openRetryId, setOpenRetryId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const isPhone = useIsPhoneViewport();

  const reportChecked = useCallback((cardId: string, anyChecked: boolean) => {
    setCheckedCardIds((prev) => {
      const has = prev.has(cardId);
      if (has === anyChecked) return prev;
      const next = new Set(prev);
      if (anyChecked) next.add(cardId);
      else next.delete(cardId);
      return next;
    });
  }, []);
  const ceRetryValue = useMemo(
    () => ({ resetAllSignal, reportChecked, openRetryId, setOpenRetryId }),
    [resetAllSignal, reportChecked, openRetryId]
    // setOpenRetryId (useState setter) — стабільна ідентичність, не
    // потребує deps-запису (той самий принцип, що reportChecked вище).
  );

  // "scrolls to the start of the exercises" — ця картка (а не кожен
  // document/exercice всередині content["CE"], непрозорих звідси) є
  // "початком вправ" з погляду цього компонента: рейка CO/CE/PE/PO +
  // рядок "Compréhension écrite" прямо над усіма вправами. Спільна для
  // handleRetryAllConfirm (вже була) і нової кнопки "наступна навичка"
  // (задача "two buttons at the very bottom of the test", п.2 — "scrolls
  // to its top").
  function scrollToTop() {
    const reduceMotion =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rootRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  function handleRetryAllConfirm() {
    setConfirmingRetryAll(false);
    setResetAllSignal((n) => n + 1);
    scrollToTop();
  }

  if (available.length === 0) return null;

  const selected = active && available.includes(active) ? active : available[0];

  // Задача "two buttons at the very bottom of the test", п.2/3 —
  // "наступна навичка" у ФІКСОВАНОМУ порядку CO->CE->PE->PO
  // (EXAM_SECTIONS), не в порядку available (той сам порядок, що й
  // EXAM_SECTIONS — фільтр вище це зберігає, але рахуємо явно через
  // indexOf на EXAM_SECTIONS, а не на available, щоб "наступна" завжди
  // означала "наступна за регламентом", а не "наступна серед доступних"
  // — задача прямо каже "skip none: if the next one is empty, hide the
  // button", тобто НІКОЛИ не перестрибувати порожню навичку на наступну
  // після неї). "Never on the last competence" — indexOf+1 за межами
  // масиву дає nextSection=null природно.
  const selectedOrder = EXAM_SECTIONS.indexOf(selected);
  const nextSection = selectedOrder >= 0 ? EXAM_SECTIONS[selectedOrder + 1] : undefined;
  const showNextSkill = !!nextSection && available.includes(nextSection);

  function goToNextSkill() {
    if (!nextSection) return;
    setActive(nextSection);
    scrollToTop();
  }

  const isValidLevel = level !== null && VALID_LEVELS.includes(level);
  const timing = isValidLevel ? EXAM_STRUCTURE[level as DelfLevel] : null;

  const title = lang === "fr" ? EXAM_SECTION_LABELS[selected] : t(lang, SECTION_NAME_KEY[selected]);
  const durationText = timing
    ? selected === "PO"
      ? t(lang, "delf.section.durationPo", { minutes: timing.minutes[selected], prep: timing.poPrepMinutes })
      : t(lang, "delf.section.duration", { minutes: timing.minutes[selected] })
    : null;
  const pointsText = `25 ${t(lang, "delf.section.pointsLabel")}`;

  const showRetryAll = selected === "CE" && checkedCardIds.size > 0;

  return (
    <div ref={rootRef}>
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
          {/* delf-skill-chips-group — обгортка лише для того, щоб на
              телефоні (globals.css, <640px) ці два чипи завжди рухались
              РАЗОМ як один блок (ніколи не "сирота" окремо один від
              одного), коли .delf-skill-info-left розгортається
              (display:contents) в один ряд із .delf-skill-info-right.
              Той самий flex-ряд+gap:8px, що раніше був прямо в -left —
              на десктопі/планшеті (без display:contents) візуально
              нічого не змінює. */}
          <div className="delf-skill-chips-group">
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
        </div>
        {/* "add retry controls to the DELF CE test page", п.B — ліворуч
            від Astuce, видима лише на CE і лише коли хоч щось у секції
            перевірено (checkedCardIds). Планшет/десктоп — той самий
            слім-бар-патерн, що delf-ce-confirm-bar (check-confirm.tsx):
            кнопка замінюється баром підтвердження "на місці", без
            модалки/оверлею. Телефон — задача "retake confirmation on
            phones": кнопки заголовка лишаються РІВНО на своєму місці,
            доки відкрито (isPhone || !confirmingRetryAll — на телефоні
            кнопка завжди рендериться, незалежно від confirmingRetryAll),
            підтвердження — окремий portal-діалог (RetryConfirmDialog)
            нижче, поверх backdrop. */}
        <div className="delf-skill-info-right">
          {showRetryAll &&
            (isPhone || !confirmingRetryAll ? (
              <button
                type="button"
                onClick={() => setConfirmingRetryAll(true)}
                aria-label={t(lang, "delf.testPage.retryTestLabel")}
                className="delf-ce-retry-test-btn"
              >
                <RotateCcw size={14} aria-hidden="true" />
                {/* Коротка видима підпис лише на телефоні (globals.css,
                    <640px ховає -full, показує -short) — повний текст
                    лишається в aria-label вище незалежно від брейкпоінту. */}
                <span className="delf-ce-retry-test-btn-full">{t(lang, "delf.testPage.retryTestLabel")}</span>
                <span className="delf-ce-retry-test-btn-short">{t(lang, "delf.testPage.retryTestShortLabel")}</span>
              </button>
            ) : (
              <div className="delf-ce-confirm-bar" role="alertdialog" aria-live="polite">
                <AlertCircle size={16} aria-hidden="true" className="delf-ce-confirm-icon" />
                <p className="delf-ce-confirm-text">{t(lang, "delf.testPage.retryTestConfirm")}</p>
                <div className="delf-ce-confirm-actions">
                  <button
                    type="button"
                    onClick={() => setConfirmingRetryAll(false)}
                    className="delf-ce-confirm-btn delf-ce-confirm-btn--secondary"
                  >
                    {t(lang, "button.goBack")}
                  </button>
                  <button
                    type="button"
                    onClick={handleRetryAllConfirm}
                    className="delf-ce-confirm-btn delf-ce-confirm-btn--primary"
                  >
                    {t(lang, "delf.testPage.retryTestLabel")}
                  </button>
                </div>
              </div>
            ))}
          <DictionaryHintPill lang={lang} open={hint.open} onToggle={hint.toggle} panelId={hint.panelId} />
        </div>
      </div>

      {isPhone && showRetryAll && confirmingRetryAll && (
        <RetryConfirmDialog
          lang={lang}
          message={t(lang, "delf.testPage.retryTestConfirm")}
          confirmLabel={t(lang, "delf.testPage.retryTestLabel")}
          onConfirm={handleRetryAllConfirm}
          onCancel={() => setConfirmingRetryAll(false)}
        />
      )}

      {hint.open && <DictionaryHintCard lang={lang} panelId={hint.panelId} onClose={hint.close} />}

      <CeRetryContext.Provider value={ceRetryValue}>{content[selected]}</CeRetryContext.Provider>

      {/* Задача "two buttons at the very bottom of the test" — ТЕЛЕФОН
          лише (globals.css, .delf-test-bottom-nav, <640px); на
          планшеті/десктопі ще нема жодного еквівалента, тож там блок
          лишається display:none (CSS), "unchanged" у буквальному сенсі —
          нічого не з'являється. */}
      <div className="delf-test-bottom-nav">
        {showNextSkill && nextSection && (
          <button type="button" onClick={goToNextSkill} className="delf-test-next-skill-btn">
            {EXAM_SECTION_LABELS[nextSection]}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        )}
        <Link href={`/courses/${productId}?tab=tests`} className="delf-test-all-tests-btn">
          <ArrowLeft size={18} aria-hidden="true" />
          {t(lang, "delf.testPage.allTestsLabel")}
        </Link>
      </div>
    </div>
  );
}
