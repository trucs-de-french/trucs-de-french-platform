"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useT } from "@/lib/i18n/context";
import { RetryConfirmDialog, useIsPhoneViewport } from "./retry-confirm-dialog";

// Пілюля-тригер ретраю ОДНОГО документа/вправи DELF CE (задача "add
// retry controls to the DELF CE test page", п.A) — СВОЄЮ ПРОСТОТОЮ
// навмисно відрізняється від ExplicationToggle (explication-pill.tsx):
// це не toggle (нема open/panelId), а разова дія. delf-ce-block.tsx
// сам вирішує, ЩО саме очистити (checkedTaskIds/taskResults/
// answeredTaskIds/openRowId/checkSignal цього рядка + ремаунт карток
// задач через зміну key) — onRetry тут лише той колбек.
//
// "No confirmation" (п.A.3, оригінальна задача) лишається ЧИННИМ на
// планшеті/десктопі (клік і далі одразу кличе onRetry) — задача "tapping
// the per-task Refaire button does not ask for confirmation" прямо
// каже лишити це незмінним там, де підтвердження взагалі ніколи не
// було. На ТЕЛЕФОНІ (isPhone, той самий useIsPhoneViewport, що й
// топ-рівневий "Refaire le test", delf-section-tabs.tsx) клік тепер
// ЗАВЖДИ відкриває RetryConfirmDialog (спільний з 0920a89, винесений у
// retry-confirm-dialog.tsx) — onRetry кличеться лише з onConfirm,
// незалежно від стану задачі (0 балів, нічого не позначено тощо —
// жодної умови тут нема, задача явно вимагає "always").
export type RetryToggle = {
  onRetry: () => void;
};

export function RetryPill({ onRetry }: RetryToggle) {
  const { t, lang } = useT();
  const isPhone = useIsPhoneViewport();
  const [confirming, setConfirming] = useState(false);

  function handleClick() {
    if (isPhone) {
      setConfirming(true);
    } else {
      onRetry();
    }
  }

  return (
    <>
      <button type="button" onClick={handleClick} className="delf-ce-retry-pill">
        <RotateCcw size={14} aria-hidden="true" />
        {t("delf.testPage.retryPill")}
      </button>
      {isPhone && confirming && (
        <RetryConfirmDialog
          lang={lang}
          message={t("delf.testPage.retryRowConfirm")}
          confirmLabel={t("delf.testPage.retryPill")}
          onConfirm={() => {
            setConfirming(false);
            onRetry();
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
