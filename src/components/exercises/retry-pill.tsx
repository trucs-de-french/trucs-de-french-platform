"use client";

import { useEffect, useId, useRef, useState } from "react";
import { RotateCcw, AlertCircle } from "lucide-react";
import { useT } from "@/lib/i18n/context";
import { RetryConfirmDialog, useIsPhoneViewport } from "./retry-confirm-dialog";
import { useCeRetryContext } from "@/app/courses/[productId]/ce-retry-context";

// Пілюля-тригер ретраю ОДНОГО документа/вправи DELF CE (задача "add
// retry controls to the DELF CE test page", п.A) — delf-ce-block.tsx
// сам вирішує, ЩО саме очистити (checkedTaskIds/taskResults/
// answeredTaskIds/openRowId/checkSignal цього рядка + ремаунт карток
// задач через зміну key) — onRetry тут лише той колбек.
//
// Задача "confirm before per-task Refaire resets" — клік БІЛЬШЕ ніколи
// не кличе onRetry напряму (колишнє "No confirmation", п.A.3
// оригінальної задачі, прибрано повністю — лишався рівно ОДИН варіант
// підтвердження, не два паралельних): підтвердження тепер ЗАВЖДИ, на
// будь-якій ширині, незалежно від стану задачі (0 балів, нічого не
// позначено тощо — жодної умови).
// - Телефон (isPhone) — RetryConfirmDialog (спільний з 0920a89/
//   retry-confirm-dialog.tsx), той самий портал-оверлей, що топ-
//   рівневий "Refaire le test".
// - Планшет/десктоп (≥640px) — інлайн-рядок У ЗВИЧАЙНОМУ ПОТОЦІ
//   (.delf-ce-retry-row нижче, НЕ absolute/popover): рендериться як
//   ЩЕ ОДНА flex-дитина .task-result-row (width:100% форсує власний
//   рядок через наявний flex-wrap:wrap на .task-result-row/
//   .task-result-actions-group — той самий принцип, що
//   .delf-skill-name{flex:1 1 100%} у заголовку DELF), тож наступна
//   задача природно зсувається вниз, жодного скрол-стрибка/покриття.
//
// openRetryId (CeRetryContext, ce-retry-context.tsx) — "only one inline
// row open at a time": useId() цього інстансу проти спільного
// openRetryId на всю сторінку; без контексту (компонент технічно живе
// в generic components/exercises/, не лише в DELF CE) — локальний
// useState-фолбек, без крос-інстансної координації.
//
// scope — задача "the single verify block's Refaire resets the WHOLE
// exercise, so it must ask first... reuse the dialog/row as one shared
// component": той самий компонент/вигляд, лише ІНШЕ повідомлення —
// "task" (дефолт, per-task retryToggle — checkbox_grid/multiple_choice/
// true_false, Exercice 1) каже "cette tâche", "exercise" (пряме
// <RetryPill onRetry={...} scope="exercise" />, спільний verify-block
// Exercice 2/3, delf-ce-block.tsx) каже "cet exercice" — clearRowState
// скидає ВЕСЬ рядок/вправу однаково в обох випадках, лише текст
// попередження мусить відповідати реальному обсягу скидання.
export type RetryToggle = {
  onRetry: () => void;
  scope?: "task" | "exercise";
};

export function RetryPill({ onRetry, scope = "task" }: RetryToggle) {
  const { t, lang } = useT();
  const isPhone = useIsPhoneViewport();
  const retryId = useId();
  const ceRetry = useCeRetryContext();
  const [localConfirming, setLocalConfirming] = useState(false);
  const confirming = ceRetry ? ceRetry.openRetryId === retryId : localConfirming;
  const triggerRef = useRef<HTMLButtonElement>(null);

  function openConfirm() {
    if (ceRetry) ceRetry.setOpenRetryId(retryId);
    else setLocalConfirming(true);
  }

  // "Revenir"/Esc/backdrop (дзвоник, лише !isPhone — на телефоні цю
  // саму роль уже виконує внутрішній Esc/backdrop-обробник
  // RetryConfirmDialog, дублювати тут не треба) — повертає фокус на
  // саму кнопку "Refaire" (задача, п.6).
  function closeConfirm() {
    if (ceRetry) ceRetry.setOpenRetryId(null);
    else setLocalConfirming(false);
    triggerRef.current?.focus();
  }

  function confirmRetry() {
    if (ceRetry) ceRetry.setOpenRetryId(null);
    else setLocalConfirming(false);
    onRetry();
  }

  useEffect(() => {
    if (!confirming || isPhone) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeConfirm();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- closeConfirm/isPhone стабільні для цього ефекту, лише confirming реально змінює підписку
  }, [confirming, isPhone]);

  const confirmLabel = t("delf.testPage.retryPill");
  const message = t(scope === "exercise" ? "delf.testPage.retryExerciseConfirm" : "delf.testPage.retryRowConfirm");

  return (
    <>
      <button ref={triggerRef} type="button" onClick={openConfirm} className="delf-ce-retry-pill">
        <RotateCcw size={14} aria-hidden="true" />
        {confirmLabel}
      </button>
      {confirming &&
        (isPhone ? (
          <RetryConfirmDialog
            lang={lang}
            message={message}
            confirmLabel={confirmLabel}
            onConfirm={confirmRetry}
            onCancel={closeConfirm}
          />
        ) : (
          <div className="delf-ce-retry-row" role="alertdialog" aria-live="polite">
            <AlertCircle size={18} aria-hidden="true" className="delf-ce-retry-row-icon" />
            <p className="delf-ce-retry-row-text">{message}</p>
            <div className="delf-ce-retry-row-actions">
              <button
                type="button"
                onClick={closeConfirm}
                className="delf-ce-retry-row-btn delf-ce-retry-row-btn--secondary"
              >
                {t("button.goBack")}
              </button>
              <button
                type="button"
                onClick={confirmRetry}
                className="delf-ce-retry-row-btn delf-ce-retry-row-btn--primary"
              >
                {confirmLabel}
              </button>
            </div>
          </div>
        ))}
    </>
  );
}
