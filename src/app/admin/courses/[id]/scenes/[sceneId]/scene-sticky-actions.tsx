"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, Save } from "lucide-react";
import { useStudentPreview } from "@/lib/use-student-preview";
import { Z_ACTION_BAR } from "@/lib/z-layers";
import { waitForFormSubmit } from "../../multi-form-submit";
// Задача "task/scene sticky bar parity" — той самий закріплений бар-
// шелл/контурна пілюля, що вже .task-sticky-bar/.task-sticky-outline-pill
// (globals.css, SaveForm actionBarVariant="flush", save-form.tsx) — не
// власний STICKY_BAR_CLASS/STICKY_SAVE_PILL_CLASS/PREVIEW_PILL_CLASS
// (scene-edit-styles.ts), щоб не тримати два паралельні визначення одного
// й того самого бару. SAVE_PILL_CLASS — той самий спільний градієнт-
// пілюля, що решта /admin/courses/[id]/** (save-pill-style.ts).
import { SAVE_PILL_CLASS } from "../../save-pill-style";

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
    <div className={`task-sticky-bar ${Z_ACTION_BAR}`}>
      <button type="button" onClick={handleSaveAll} disabled={saving} className={SAVE_PILL_CLASS}>
        <Save size={18} strokeWidth={2.4} aria-hidden="true" />
        {saving ? "Зберігаю..." : showSaved ? "Збережено ✓" : "Зберегти все"}
      </button>
      <Link
        href={`/admin/courses/${productId}`}
        className="task-sticky-outline-pill"
        aria-label="До курсу"
        title="До курсу"
      >
        <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
        <span className="task-sticky-pill-label">До курсу</span>
      </Link>
      <button
        type="button"
        onClick={handlePreviewClick}
        disabled={previewPending}
        className="task-sticky-outline-pill"
        aria-label="Переглянути як студент"
        title="Переглянути як студент"
      >
        <Eye size={17} strokeWidth={2.4} aria-hidden="true" />
        <span className="task-sticky-pill-label">Переглянути як студент</span>
      </button>
    </div>
  );
}
