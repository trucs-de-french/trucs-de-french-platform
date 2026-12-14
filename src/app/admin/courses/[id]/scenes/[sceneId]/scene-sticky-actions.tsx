"use client";

import { useState } from "react";
import { Eye, Save } from "lucide-react";
import { useStudentPreview } from "@/lib/use-student-preview";
import { Z_ACTION_BAR } from "@/lib/z-layers";
// Задача "unify the three different save buttons" — та сама пілюля,
// що SaveForm saveVariant="pill" (page.tsx), замінює BUTTON_PRIMARY_LG
// (старий "плаский прямокутник") для ГОЛОВНОЇ дії цієї сторінки.
import { SAVE_PILL_CLASS } from "../../save-pill-style";
import { waitForFormSubmit } from "../../multi-form-submit";
import { PREVIEW_PILL_CLASS, STICKY_BAR_CLASS } from "./scene-edit-styles";

// Форми Назва/Картинка/Відео/Скрипт мають реальний "чернетковий" стан
// (поля, що можна редагувати й забути зберегти) — саме їх охоплює
// "Зберегти все". scene-thumbnail-form додано задачею "approved design"
// (раніше картинка мала лише свою окрему кнопку "Зберегти картинку",
// "Зберегти все" її не торкалось — явний недогляд, тепер картка "Основна
// інформація" об'єднує назву й картинку візуально, тож і "Зберегти все"
// мусить покривати обидві). "Практика" тут НЕ форма стану блоку, а форма
// ДОДАВАННЯ нового посилання (url required) — сабміт її звідси або нічого
// не зробить (поля порожні), або впаде на HTML5-валідації; "Завдання"
// взагалі без форми, задачі/блоки зберігаються миттєво своїми діями. Обидва
// не чіпаємо тут.
const SAVE_ALL_FORM_IDS = [
  "scene-title-form",
  "scene-thumbnail-form",
  "scene-video-form",
  "scene-script-form",
];

export function SceneStickyActions({
  productId,
  sceneId,
}: {
  productId: string;
  sceneId: string;
}) {
  const [saving, setSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const { pending: previewPending, handleClick: handlePreviewClick } = useStudentPreview(
    productId,
    `/courses/${productId}/scenes/${sceneId}`
  );

  async function handleSaveAll() {
    setSaving(true);
    setShowSaved(false);

    const pending: Promise<{ ok: boolean; error?: string }>[] = [];
    for (const id of SAVE_ALL_FORM_IDS) {
      const form = document.getElementById(id);
      if (form instanceof HTMLFormElement) {
        pending.push(waitForFormSubmit(form));
        form.requestSubmit();
      }
    }
    const results = await Promise.all(pending);

    setSaving(false);
    if (results.every((r) => r.ok)) {
      setShowSaved(true);
      setTimeout(() => setShowSaved(false), 1500);
    }
  }

  return (
    <div className={`${STICKY_BAR_CLASS} ${Z_ACTION_BAR}`}>
      <button type="button" onClick={handleSaveAll} disabled={saving} className={SAVE_PILL_CLASS}>
        <Save size={18} strokeWidth={2.4} aria-hidden="true" />
        {saving ? "Зберігаю..." : showSaved ? "Збережено ✓" : "Зберегти все"}
      </button>
      <button
        type="button"
        onClick={handlePreviewClick}
        disabled={previewPending}
        className={PREVIEW_PILL_CLASS}
      >
        <Eye size={18} aria-hidden="true" />
        Переглянути як студент
      </button>
    </div>
  );
}
