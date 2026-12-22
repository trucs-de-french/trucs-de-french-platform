"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { Z_MODAL } from "@/lib/z-layers";

// matchMedia(max-width:639px) — та сама власна копія, що вже
// grid-scroll-slider.tsx/delf-section-tabs.tsx (дрібний дубль чистіший
// за семантично чужу назву імпорту); ліниве initializer — перший
// рендер уже знає matchMedia, не чекає окремого ефекту. Винесено сюди
// (раніше — лише локально в delf-section-tabs.tsx) — задача "reuse the
// dialog added in 0920a89 as one shared component" стосується й цього
// хука, бо RetryPill (retry-pill.tsx) тепер теж потребує те саме
// розгалуження "портал-діалог на телефоні / пряма дія на
// планшеті/десктопі".
export function useIsPhoneViewport(): boolean {
  const [isPhone, setIsPhone] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 639px)").matches : false
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isPhone;
}

// Спільний діалог підтвердження "Refaire" на телефоні (задача "retake
// confirmation on phones", спершу delf-section-tabs.tsx/0920a89 — лише
// для топ-рівневого "Refaire le test"; тепер винесено звідти як ОДИН
// спільний компонент, щоб RetryPill (пер-задачний/пер-рядковий
// "Refaire" поруч із Explication) міг перевикористати той самий
// portal/backdrop/фокус-пастку/Esc, лише зі своїм текстом/лейблом
// кнопки — message/confirmLabel передає викликач, cancel завжди
// button.goBack). Фокус-пастка й повернення фокуса — той самий підхід,
// що SkillDetailModal (skill-detail-modal.tsx): захопити РЕАЛЬНИЙ
// активний елемент (саму кнопку, щойно клікнуту) при монтуванні,
// повернути на нього при демонтажі. Початковий фокус — на кнопку
// скасування (безпечний дефолт для деструктивної дії). Esc і клік по
// backdrop — обидва викликають onCancel.
export function RetryConfirmDialog({
  lang,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  lang: UiLang;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelButtonRef.current?.focus();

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
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- лише монтування/демонтування, той самий принцип, що SkillDetailModal
  }, []);

  return createPortal(
    <div
      className={`delf-retry-dialog-overlay ${Z_MODAL}`}
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-label={confirmLabel}
        onMouseDown={(e) => e.stopPropagation()}
        className="delf-retry-dialog-panel"
      >
        <AlertCircle size={32} aria-hidden="true" className="delf-retry-dialog-icon" />
        <p className="delf-retry-dialog-text">{message}</p>
        <div className="delf-retry-dialog-actions">
          <button type="button" onClick={onConfirm} className="delf-retry-dialog-btn delf-retry-dialog-btn--primary">
            {confirmLabel}
          </button>
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            className="delf-retry-dialog-btn delf-retry-dialog-btn--secondary"
          >
            {t(lang, "button.goBack")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
