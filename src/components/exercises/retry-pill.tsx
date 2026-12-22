"use client";

import { RotateCcw } from "lucide-react";
import { useT } from "@/lib/i18n/context";

// Пілюля-тригер ретраю ОДНОГО документа/вправи DELF CE (задача "add
// retry controls to the DELF CE test page", п.A) — СВОЄЮ ПРОСТОТОЮ
// навмисно відрізняється від ExplicationToggle (explication-pill.tsx):
// це не toggle (нема open/panelId), а разова дія. delf-ce-block.tsx
// сам вирішує, ЩО саме очистити (checkedTaskIds/taskResults/
// answeredTaskIds/openRowId/checkSignal цього рядка + ремаунт карток
// задач через зміну key) — onRetry тут лише той колбек. "No
// confirmation" (п.A.3) — немає жодного підтверджуючого кроку тут,
// на відміну від "Refaire le test" (топ-рівень, п.B).
export type RetryToggle = {
  onRetry: () => void;
};

export function RetryPill({ onRetry }: RetryToggle) {
  const { t } = useT();
  return (
    <button type="button" onClick={onRetry} className="delf-ce-retry-pill">
      <RotateCcw size={14} aria-hidden="true" />
      {t("delf.testPage.retryPill")}
    </button>
  );
}
