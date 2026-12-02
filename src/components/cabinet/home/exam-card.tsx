"use client";

// Редагування дати іспиту — модалка (createPortal, Z_MODAL), той самий
// патерн, що delete-account-dialog.tsx/avatar-crop-modal.tsx (ОДИН
// слухач keydown на document, доки модалка змонтована: Esc = закрити,
// Tab-трап через querySelectorAll фокусованих елементів усередині
// контейнера). Раніше форма (ExamForm) рендерилась ПРЯМО в картці —
// owner report: картка роздувалась під час редагування, а
// .cabinet-home-row3 (align-items:stretch) розтягував усі СУСІДНІ
// картки на ту саму висоту, лишаючи під ними велике порожнє місце.
// ExamForm сама (поля/валідація/saveExam/помилка) НЕ змінена — лише
// переїхала з картки в модалку, і отримала доданий Cancel-ряд поруч
// із Save (та сама forma, той самий handleSubmit).
//
// Фікс "панель без фону" (owner report, скрін) — createPortal(...,
// document.body) кладе модалку ПОЗА .cabinet (усі --cabinet-* токени,
// включно з --cabinet-card-bg/-line/-ink/-muted тощо, задекларовані
// лише на .cabinet/.dark .cabinet, globals.css) — у вузлі document.body
// var(--cabinet-card-bg) не має звідки взятись, тож background-color
// (і border-color/color, що теж на var() без фолбеку) падають до
// початкового значення (transparent/currentcolor): карти Home позаду
// просвічували крізь "порожню" панель. .cabinet-modal-overlay нижче
// ПЕРЕВИЗНАЧАЄ ту саму підмножину --cabinet-* змінних ПРЯМО на своєму
// корені (значення ідентичні .cabinet/.dark .cabinet) — ОДНЕ самостійне
// дерево стилів, не залежне від того, де в DOM опиниться портал.
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { t } from "@/lib/i18n/t";
import { plural, type PluralForms } from "@/lib/i18n/plural";
import type { UiLang } from "@/lib/ui/product-lang";
import type { ExamInfo } from "@/lib/cabinet/home-data";
import { EXAM_TYPE_OPTIONS } from "@/lib/cabinet/exam-types";
import { saveExam } from "@/app/cabinet/actions";
import { DatePicker } from "@/components/cabinet/date-picker";
import { CardTitle } from "@/components/cabinet/card-title";
import { CabinetSelect } from "@/components/cabinet/cabinet-select";
import { formatDateNumeric } from "@/lib/cabinet/format-date";
import { Z_MODAL } from "@/lib/z-layers";

const DAY_UNIT_FORMS: Record<UiLang, PluralForms> = {
  uk: { one: "день", few: "дні", many: "днів", other: "днів" },
  fr: { one: "jour", other: "jours" },
  en: { one: "day", other: "days" },
};

// Поля/валідація/дія збереження — ТОЧНІСІНЬКО ті самі, що були прямо в
// картці; єдина зміна презентації тут — доданий onCancel-ряд поруч із
// Save (той самий <form>, той самий handleSubmit).
function ExamForm({
  lang,
  exam,
  onDone,
  onCancel,
}: {
  lang: UiLang;
  exam: ExamInfo | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv" }).format(new Date());

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await saveExam(formData);
      if (result.ok) {
        onDone();
      } else {
        setError(t(lang, "home.exam.error"));
      }
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-[var(--cabinet-muted)]">{t(lang, "home.exam.type")}</span>
        <CabinetSelect
          name="examType"
          defaultValue={exam?.type ?? EXAM_TYPE_OPTIONS[0]}
          options={EXAM_TYPE_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
          aria-label={t(lang, "home.exam.type")}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-[var(--cabinet-muted)]">{t(lang, "home.exam.date")}</span>
        <DatePicker name="examDate" min={todayStr} defaultValue={exam?.date ?? null} lang={lang} />
      </label>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="flex min-h-11 items-center justify-center rounded-full border border-[var(--cabinet-line)] bg-transparent px-4 text-sm font-bold text-[var(--cabinet-ghost-fg)] hover:bg-[var(--cabinet-ghost-bg-hover)] disabled:opacity-60 dark:border-[1.5px] dark:border-[var(--cabinet-btn-border)]"
        >
          {t(lang, "home.exam.cancel")}
        </button>
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded-full px-4 text-sm font-bold text-[var(--cabinet-on-gold)] disabled:opacity-60"
          style={{ background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)" }}
        >
          {t(lang, "home.exam.save")}
        </button>
      </div>
    </form>
  );
}

// Модалка — ОДИН і той самий слухач keydown на document, доки
// змонтована (Esc закриває, Tab трапиться в межах containerRef, той
// самий рецепт, що avatar-crop-modal.tsx). focusin на перший
// фокусований елемент усередині (CabinetSelect-тригер, завжди перший
// <button> у DOM-порядку, перед Cancel/Save) — через querySelector у
// ефекті монтування, бо CabinetSelect/DatePicker не передають ref
// назовні. Фокус повертається на triggerRef (кнопка "Змінити дату" в
// картці) при закритті — той самий елемент, що відкрив модалку,
// незалежно від того, як її закрили (Save/Cancel/Esc/backdrop).
function ExamEditDialog({
  lang,
  exam,
  onClose,
  triggerRef,
}: {
  lang: UiLang;
  exam: ExamInfo | null;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const root = containerRef.current;
    const first = root?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    first?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const current = containerRef.current;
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
    }
    document.addEventListener("keydown", onKeyDown);
    // trigger — копія triggerRef.current ЗАРАЗ (на монтуванні), а не
    // читання ref у самому cleanup: той самий React-попереджений
    // принцип, що звичайний DOM-вузол міг змінитись/розмонтуватись до
    // виклику cleanup.
    const trigger = triggerRef.current;
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [onClose, triggerRef]);

  return createPortal(
    <div className={`cabinet-modal-overlay ${Z_MODAL}`} onClick={onClose}>
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="cabinet-modal-panel"
      >
        <h3 id={titleId} className="cabinet-card-title">
          {t(lang, exam ? "home.exam.dialogTitle" : "home.exam.setup")}
        </h3>
        <ExamForm lang={lang} exam={exam} onDone={onClose} onCancel={onClose} />
      </div>
    </div>,
    document.body
  );
}

// Компактний текстовий дизайн — єдиний варіант цієї картки на ВСІХ
// ширинах (<640px теж, не лише планшет/десктоп): колишній окремий
// ring-дизайн (variant="default") прибрано — мобільний Home тепер бере
// той самий компонент/стан/копірайт/i18n, що й десктоп, через
// examOrLevelCard у cabinet/page.tsx. Картка сама більше НІКОЛИ не
// показує форму — лише "view"-вміст (заголовок+лінк, і за наявності
// exam — відлік/назва/дата), природна висота не змінюється між
// відкритою й закритою модалкою.
export function ExamCard({ lang, exam }: { lang: UiLang; exam: ExamInfo | null }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isPast = !!exam && exam.daysLeft < 0;
  const triggerLabelKey = !exam ? "home.exam.setup" : isPast ? "home.exam.newDate" : "home.exam.editDate";

  return (
    <div className="cabinet-card cabinet-exam-card">
      <div className="cabinet-level-card-head">
        <CardTitle>{t(lang, isPast ? "home.exam.past" : "home.exam.title")}</CardTitle>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setDialogOpen(true)}
          aria-haspopup="dialog"
          className="cabinet-card-link"
        >
          {t(lang, triggerLabelKey)}
        </button>
      </div>
      {exam && (
        <div className="cabinet-exam-card-body">
          {exam.daysLeft > 0 ? (
            <>
              <div className="cabinet-exam-card-left">
                <p className="cabinet-exam-card-small-label">
                  {t(lang, exam.daysLeft === 1 ? "home.exam.daysLeftLabelOne" : "home.exam.daysLeftLabel")}
                </p>
                <div className="cabinet-exam-card-countdown">
                  <span className="cabinet-exam-card-number">{exam.daysLeft}</span>
                  <span className="cabinet-exam-card-unit">{plural(lang, exam.daysLeft, DAY_UNIT_FORMS[lang])}</span>
                </div>
              </div>
              <div className="cabinet-exam-card-right">
                <p className="cabinet-exam-card-name">{exam.type}</p>
                <p className="cabinet-exam-card-date">{formatDateNumeric(exam.date, lang)}</p>
              </div>
            </>
          ) : exam.daysLeft === 0 ? (
            <div className="cabinet-exam-card-left">
              <p className="cabinet-exam-card-small-label">{t(lang, "home.exam.title")}</p>
              <p className="cabinet-exam-card-today">{t(lang, "home.exam.todayBig")}</p>
              <p className="cabinet-exam-card-hint">{t(lang, "home.exam.todayHint")}</p>
            </div>
          ) : (
            <>
              <div className="cabinet-exam-card-left">
                <p className="cabinet-exam-card-small-label">{t(lang, "home.exam.past")}</p>
                <p className="cabinet-exam-card-past-question">{t(lang, "home.exam.pastQuestion")}</p>
                <p className="cabinet-exam-card-hint">{t(lang, "home.exam.pastHint")}</p>
              </div>
              <div className="cabinet-exam-card-right">
                <p className="cabinet-exam-card-name">{exam.type}</p>
                <p className="cabinet-exam-card-date">{formatDateNumeric(exam.date, lang)}</p>
              </div>
            </>
          )}
        </div>
      )}
      {dialogOpen && (
        <ExamEditDialog lang={lang} exam={exam} onClose={() => setDialogOpen(false)} triggerRef={triggerRef} />
      )}
    </div>
  );
}
