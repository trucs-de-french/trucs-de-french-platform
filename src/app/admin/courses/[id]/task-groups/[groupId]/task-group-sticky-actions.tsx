"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, Save } from "lucide-react";
import { useStudentPreview } from "@/lib/use-student-preview";
import { Z_ACTION_BAR } from "@/lib/z-layers";
import { waitForFormSubmit } from "../../multi-form-submit";
import { SAVE_PILL_CLASS } from "../../save-pill-style";

// Задача "task-group editor restyle" — той самий .task-sticky-bar/
// .task-sticky-outline-pill шелл, що вже сторінки сцени (scene-sticky-
// actions.tsx)/задачі (SaveForm actionBarVariant="flush", save-form.tsx).
// Окремий невеликий клієнтський компонент, НЕ SaveForm-ів власний flush-
// бар — "Задачі блоку"/"Небезпечна зона" нижче на сторінці НЕ належать
// формі TaskGroupFields (своя логіка/дії), тож бар має бути ОСТАННІМ
// елементом усієї сторінки (як SceneStickyActions), а не одразу під
// формою — інакше socks sticky:bottom-0 перестав би липнути, щойно
// користувач прокрутив би повз нього до "Задач блоку".
export function TaskGroupStickyActions({
  formId,
  backHref,
  backLabel,
  productId,
  studentHref,
}: {
  formId: string;
  backHref: string;
  backLabel: string;
  productId: string;
  studentHref: string | null;
}) {
  const [saving, setSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const { pending: previewPending, handleClick: handlePreviewClick } = useStudentPreview(
    productId,
    studentHref ?? ""
  );

  async function handleSave() {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    setSaving(true);
    setShowSaved(false);
    const pending = waitForFormSubmit(form);
    form.requestSubmit();
    const result = await pending;
    setSaving(false);
    if (result.ok) {
      setShowSaved(true);
      setTimeout(() => setShowSaved(false), 1500);
    }
  }

  return (
    <div className={`task-sticky-bar ${Z_ACTION_BAR}`}>
      <button type="button" onClick={handleSave} disabled={saving} className={SAVE_PILL_CLASS}>
        <Save size={18} strokeWidth={2.4} aria-hidden="true" />
        {saving ? "Зберігаю..." : showSaved ? "Збережено ✓" : "Зберегти"}
      </button>
      <Link
        href={backHref}
        className="task-sticky-outline-pill"
        aria-label={backLabel}
        title={backLabel}
      >
        <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
        <span className="task-sticky-pill-label">{backLabel}</span>
      </Link>
      {studentHref && (
        <button
          type="button"
          onClick={handlePreviewClick}
          disabled={previewPending}
          className="task-sticky-outline-pill"
          aria-label="Переглянути в режимі учня"
          title="Переглянути в режимі учня"
        >
          <Eye size={17} strokeWidth={2.4} aria-hidden="true" />
          <span className="task-sticky-pill-label">Переглянути в режимі учня</span>
        </button>
      )}
    </div>
  );
}
