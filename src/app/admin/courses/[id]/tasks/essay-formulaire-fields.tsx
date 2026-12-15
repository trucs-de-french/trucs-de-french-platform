"use client";

import { ICON_BTN_DANGER_CLASS } from "../icon-button-style";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { EssayFormulaireConfig, EssayFormulaireField } from "@/lib/exercises/types";
import { INPUT_BORDER } from "@/lib/input-styles";
import { FIELD_LABEL_CLASS } from "../gold-field-styles";
import { CONTENT_FIELD_HINT_CLASS } from "../scenes/[sceneId]/scene-edit-styles";

export function EssayFormulaireFields({
  initialConfig,
}: {
  initialConfig?: Partial<EssayFormulaireConfig>;
}) {
  const [fields, setFields] = useState<EssayFormulaireField[]>(
    initialConfig?.fields?.length ? initialConfig.fields : [{ id: crypto.randomUUID(), label: "" }]
  );

  function addField() {
    setFields((prev) => [...prev, { id: crypto.randomUUID(), label: "" }]);
  }

  function removeField(id: string) {
    setFields((prev) => prev.filter((f) => f.id !== id));
  }

  function updateLabel(id: string, label: string) {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, label } : f)));
  }

  return (
    <>
      <input type="hidden" name="essay_formulaire_fields" value={JSON.stringify(fields)} readOnly />

      <div className="flex flex-col gap-1">
        <label className={FIELD_LABEL_CLASS}>
          Інструкція для студента
        </label>
        <textarea
          name="essay_formulaire_instructions"
          rows={2}
          defaultValue={initialConfig?.instructions ?? ""}
          placeholder="напр. Заповніть формуляр реєстрації"
          className={`${INPUT_BORDER} px-2 py-1.5 text-sm`}
        />
      </div>

      <div className="flex flex-col gap-[10px]">
        <label className={FIELD_LABEL_CLASS}>
          Пункти консигни
          <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>кожен = 1 бал</span>
        </label>
        {fields.map((f) => (
          <div key={f.id} className="flex items-center gap-2">
            <input
              value={f.label}
              onChange={(e) => updateLabel(f.id, e.target.value)}
              placeholder="напр. Prénom"
              className={`${INPUT_BORDER} flex-1 px-2 py-2 text-base font-medium`}
            />
            <button
              type="button"
              onClick={() => removeField(f.id)}
              aria-label="Видалити пункт"
              title="Видалити"
              className={ICON_BTN_DANGER_CLASS}
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addField}
          className="mt-1 self-start text-xs text-blue-700 hover:underline dark:text-blue-400"
        >
          + пункт
        </button>
      </div>
    </>
  );
}
