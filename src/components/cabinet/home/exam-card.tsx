"use client";

// Редагування дати іспиту — ДВА контейнери навколо ОДНІЄЇ ExamForm
// (поля/валідація/saveExam/помилка не продубльовані): модалка
// (ExamEditDialog, createPortal, >=640px) чи інлайн прямо в картці
// (<640px, owner report: "старий" поведінка картки, що росте, має
// лишитись на телефоні — модалка з попередньої задачі лишається лише
// для планшета/десктопа). Рішення — на КЛІКУ по "Змінити дату"
// (window.matchMedia("(min-width: 640px)").matches), не на рендері:
// лінк сам завжди однаковий DOM (жодної SSR/гідратаційної різниці),
// інлайн-форма/модалка з'являються лише ПІСЛЯ кліка, клієнтським
// станом. isWide — окремо, лише для aria-атрибутів тригера
// (aria-haspopup="dialog" на >=640px, aria-expanded на телефоні) —
// useSyncExternalStore (subscribeWide/getWideSnapshot/
// getWideServerSnapshot нижче), а не useState+setState у ефекті
// (react-hooks/set-state-in-effect: цей рецепт саме для підписки на
// зовнішнє API, matchMedia). getServerSnapshot=false — сервер і ПЕРШИЙ
// клієнтський рендер бачать однакове значення (жодної гідратаційної
// різниці), лише НАСТУПНИЙ рендер після монтування може показати
// справжнє "true" на широких екранах.
//
// useEditorFocusLifecycle — спільний для обох режимів: фокус на
// перше поле при відкритті, Esc закриває, фокус повертається на
// triggerRef при закритті (той самий принцип, що delete-account-
// dialog.tsx/avatar-crop-modal.tsx). Tab-трап — ЛИШЕ в діалозі
// (інлайн-форма — звичайна частина сторінки, Tab з неї має виходити
// на решту картки/сторінки, не замикатись).
//
// Перетин межі 640px, доки редактор відкритий (ресайз/поворот) —
// закриває редактор (скасовує, не зберігає): окремий ефект реагує на
// ЗМІНУ isWide (didMountRef пропускає перший виклик при монтуванні),
// викликає setEditing("none") — безпечний no-op, якщо нічого й не
// було відкрито.
import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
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

const WIDE_QUERY = "(min-width: 640px)";

// isWide через useSyncExternalStore (не useState+setState-у-ефекті) —
// React-рецепт саме для підписки на зовнішнє (matchMedia): getSnapshot
// читає живе значення синхронно на кожному рендері, subscribe лише
// слухає "change". getServerSnapshot=false — той самий SSR-безпечний
// дефолт, що раніше (сервер і ПЕРШИЙ клієнтський рендер бачать
// однакове "false", лише НАСТУПНИЙ рендер після гідратації може
// показати справжнє "true" на широких екранах).
function subscribeWide(callback: () => void): () => void {
  const mql = window.matchMedia(WIDE_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}
function getWideSnapshot(): boolean {
  return window.matchMedia(WIDE_QUERY).matches;
}
function getWideServerSnapshot(): boolean {
  return false;
}

const DAY_UNIT_FORMS: Record<UiLang, PluralForms> = {
  uk: { one: "день", few: "дні", many: "днів", other: "днів" },
  fr: { one: "jour", other: "jours" },
  en: { one: "day", other: "days" },
};

// Поля/валідація/дія збереження — ОДНА форма для обох режимів (інлайн
// і модалка), жодної дубльованої логіки: лише контейнер навколо неї
// різний.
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

// Спільний для обох режимів: фокус на перше фокусоване поле всередині
// containerRef при active=true, Esc закриває, фокус повертається на
// triggerRef при закритті (цей ефект демонтується разом із редактором,
// що й запускає return-функцію). Tab-трап НЕ тут — лише в діалозі
// нижче, інлайн-форма лишається звичайною частиною потоку сторінки.
function useEditorFocusLifecycle(
  active: boolean,
  containerRef: React.RefObject<HTMLElement | null>,
  triggerRef: React.RefObject<HTMLButtonElement | null>,
  onClose: () => void
) {
  useEffect(() => {
    if (!active) return;
    const root = containerRef.current;
    const first = root?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    first?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    const trigger = triggerRef.current;
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}

// Модалка (>=640px) — createPortal/Z_MODAL, той самий патерн, що
// delete-account-dialog.tsx/avatar-crop-modal.tsx. Фокус/Esc/повернення
// фокуса — useEditorFocusLifecycle вище; Tab-трап — окремий ефект тут,
// лише для діалогу (querySelectorAll фокусованих елементів усередині
// containerRef, замкнути перший/останній).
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

  useEditorFocusLifecycle(true, containerRef, triggerRef, onClose);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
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
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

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
// examOrLevelCard у cabinet/page.tsx. "editing" — один стан замість
// двох окремих булевих: "none"/"dialog"/"inline", обирається на кліку
// тригера за ЖИВИМ matchMedia (не за кешованим isWide-станом — isWide
// лише для aria, окремо онеджується тим самим слухачем нижче).
export function ExamCard({ lang, exam }: { lang: UiLang; exam: ExamInfo | null }) {
  const [editing, setEditing] = useState<"none" | "dialog" | "inline">("none");
  const isWide = useSyncExternalStore(subscribeWide, getWideSnapshot, getWideServerSnapshot);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inlineRef = useRef<HTMLDivElement>(null);
  const isPast = !!exam && exam.daysLeft < 0;
  const triggerLabelKey = !exam ? "home.exam.setup" : isPast ? "home.exam.newDate" : "home.exam.editDate";

  // Перетин межі 640px, доки редактор відкритий — закрити (скасувати,
  // не зберігати): реакція на ЗМІНУ isWide (не на кожен рендер — didMount
  // пропускає перший виклик при монтуванні), щоб не лишити й модалку, й
  // інлайн-форму разом чи завислий стан.
  const didMountRef = useRef(false);
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    setEditing("none");
  }, [isWide]);

  function openEditor() {
    setEditing(window.matchMedia(WIDE_QUERY).matches ? "dialog" : "inline");
  }
  function closeEditor() {
    setEditing("none");
  }

  useEditorFocusLifecycle(editing === "inline", inlineRef, triggerRef, closeEditor);

  return (
    <div className="cabinet-card cabinet-exam-card">
      <div className="cabinet-level-card-head">
        <CardTitle>{t(lang, isPast ? "home.exam.past" : "home.exam.title")}</CardTitle>
        <button
          ref={triggerRef}
          type="button"
          onClick={openEditor}
          aria-haspopup={isWide ? "dialog" : undefined}
          aria-expanded={!isWide ? editing === "inline" : undefined}
          className="cabinet-card-link"
        >
          {t(lang, triggerLabelKey)}
        </button>
      </div>
      {editing === "inline" ? (
        <div ref={inlineRef} className="w-full">
          {!exam && <p className="mb-2 text-sm text-[var(--cabinet-muted)]">{t(lang, "home.exam.setup")}</p>}
          <ExamForm lang={lang} exam={exam} onDone={closeEditor} onCancel={closeEditor} />
        </div>
      ) : (
        exam && (
          <div className="cabinet-exam-card-body">
            {exam.daysLeft > 0 ? (
              <div className="cabinet-exam-card-left">
                <p className="cabinet-exam-card-small-label">
                  {t(lang, exam.daysLeft === 1 ? "home.exam.daysLeftLabelOne" : "home.exam.daysLeftLabel")}
                </p>
                <div className="cabinet-exam-card-row2">
                  <div className="cabinet-exam-card-countdown">
                    <span className="cabinet-exam-card-number">{exam.daysLeft}</span>
                    <span className="cabinet-exam-card-unit">{plural(lang, exam.daysLeft, DAY_UNIT_FORMS[lang])}</span>
                  </div>
                  <div className="cabinet-exam-card-right">
                    <p className="cabinet-exam-card-name">{exam.type}</p>
                    <p className="cabinet-exam-card-date">{formatDateNumeric(exam.date, lang)}</p>
                  </div>
                </div>
              </div>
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
        )
      )}
      {editing === "dialog" && (
        <ExamEditDialog lang={lang} exam={exam} onClose={closeEditor} triggerRef={triggerRef} />
      )}
    </div>
  );
}
