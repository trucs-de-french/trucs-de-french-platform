"use client";

// Підтвердження виходу із сесії тренування (word-training play.tsx і
// train5-play-view.tsx) — замінює window.confirm (задача-фікс "Android,
// OK does nothing"). Той самий portal/клас-патерн, що ExamEditDialog
// (home/exam-card.tsx): createPortal, .cabinet-modal-overlay/
// .cabinet-modal-panel (центровано >=1024px поряд із рейкою, center-
// overlay нижче, обидві теми вже визначені там). role="alertdialog" (не
// "dialog", як ExamEditDialog — тут це питання з двома наслідками, не
// форма) + aria-describedby на текст, окремо від aria-labelledby на
// заголовок.
//
// Фокус на "Скасувати" за замовчуванням (не на "Вийти" — випадкове
// Enter/Space не повинно нести до втрати прогресу), Tab-трап усередині
// панелі (той самий ефект, що ExamEditDialog), Esc і клік на overlay —
// ОБИДВА трактуються як "Скасувати" (онClose), не як "Вийти": жодна
// випадкова дія поза самою кнопкою "Вийти" не повинна виходити із
// сесії. Фокус повертається на елемент, що мав фокус ПЕРЕД відкриттям
// (document.activeElement на момент монтування) — на відміну від
// ExamEditDialog, тут немає ОДНОГО стабільного triggerRef: і "Назад", і
// X відкривають той самий діалог, тож простіше й надійніше захопити
// РЕАЛЬНИЙ активний елемент у момент відкриття, а не вимагати viewer
// передавати, яка саме з двох кнопок відкрила діалог.
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { Z_MODAL } from "@/lib/z-layers";

export function TrainExitDialog({
  lang,
  pending,
  onCancel,
  onConfirm,
}: {
  lang: UiLang;
  // true — "Вийти" вже натиснуто, навігація в польоті: обидві кнопки
  // заблоковані (задача-фікс, п.2 — "no double handler": повторний тап
  // по вже-підтвердженій дії не може відкрити ЩЕ один діалог чи
  // викликати router.push вдруге).
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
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
      previouslyFocused?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- лише монтування/демонтування, той самий принцип, що useEditorFocusLifecycle (exam-card.tsx)
  }, []);

  return createPortal(
    <div className={`cabinet-modal-overlay ${Z_MODAL}`} onClick={onCancel}>
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={(e) => e.stopPropagation()}
        className="cabinet-modal-panel"
      >
        <h3 id={titleId} className="cabinet-card-title">
          {t(lang, "cabinet.train.exitDialog.title")}
        </h3>
        <p id={descId} className="text-sm text-[var(--cabinet-muted)]">
          {t(lang, "cabinet.train.exitDialog.body")}
        </p>
        <div className="mt-1 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={pending}
            className="flex min-h-11 items-center justify-center rounded-full border border-[var(--cabinet-line)] bg-transparent px-4 text-sm font-bold text-[var(--cabinet-ghost-fg)] hover:bg-[var(--cabinet-ghost-bg-hover)] disabled:opacity-60 dark:border-[1.5px] dark:border-[var(--cabinet-btn-border)]"
          >
            {t(lang, "cabinet.train.exitDialog.cancel")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="min-h-11 rounded-full px-4 text-sm font-bold text-[var(--cabinet-on-gold)] disabled:opacity-60"
            style={{ background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)" }}
          >
            {t(lang, "cabinet.train.exitDialog.confirm")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
