"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { SAVE_PILL_CLASS } from "../../save-pill-style";
import { waitForFormSubmit } from "../../multi-form-submit";

// Задача "merge the two top cards into one" — updateSceneTitle і
// updateSceneThumbnail лишаються ДВОМА окремими діями (кожна торкається
// лише своїх колонок, жодних змін тут, задача явно каже лишити так, якщо
// "Зберегти все" вже покриває обидві — додано в scene-sticky-actions.tsx),
// тож ОДНА видима кнопка картки "Основна інформація" мусить сабмітити ОБИДВІ
// форми (scene-title-form/scene-thumbnail-form, обидві рендеряться з
// hideActionBar — їхній власний нижній бар прихований) і показати один
// спільний pending/saved/error стан — той самий принцип requestSubmit()+
// подія "saveform:done", що вже SceneStickyActions "Зберегти все".
export function SceneBasicInfoSave() {
  const [saving, setSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setShowSaved(false);
    setError(null);

    const pending: Promise<{ ok: boolean; error?: string }>[] = [];
    for (const id of ["scene-title-form", "scene-thumbnail-form"]) {
      const form = document.getElementById(id);
      if (form instanceof HTMLFormElement) {
        pending.push(waitForFormSubmit(form));
        form.requestSubmit();
      }
    }
    const results = await Promise.all(pending);

    setSaving(false);
    const failed = results.find((r) => !r.ok);
    if (failed) {
      setError(failed.error ?? "Не вдалося зберегти");
      return;
    }
    setShowSaved(true);
    setTimeout(() => setShowSaved(false), 1500);
  }

  return (
    <div className="mt-4 flex items-center gap-3">
      <button type="button" onClick={handleSave} disabled={saving} className={SAVE_PILL_CLASS}>
        <Save size={18} strokeWidth={2.4} aria-hidden="true" />
        {saving ? "Зберігаю..." : "Зберегти"}
      </button>
      {showSaved && <span className="text-sm font-bold text-[#1F8F72]">Збережено ✓</span>}
      {error && <span className="text-sm text-red-600">{error}</span>}
    </div>
  );
}
