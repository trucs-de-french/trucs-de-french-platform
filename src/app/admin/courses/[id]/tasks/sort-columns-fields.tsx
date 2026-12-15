"use client";

import { ICON_BTN_DANGER_CLASS } from "../icon-button-style";
import { forwardRef, useImperativeHandle, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import type { SortColumnsConfig, SortColumn, SortColumnsItem } from "@/lib/exercises/types";
import type { ImportableFieldsHandle } from "./importable-fields";
import type { TypeSwitchHandle } from "./type-switch-handle";
import { InstructionsRichTextField } from "./instructions-rich-text-field";
import { HintLegendField } from "./hint-legend-field";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT } from "@/lib/typography-styles";
import { FIELD_LABEL_CLASS, FIELD_HELPER_CLASS } from "../gold-field-styles";
import { CONTENT_FIELD_HINT_CLASS } from "../scenes/[sceneId]/scene-edit-styles";
import { ConstructorBlock, ConstructorInnerPanel } from "./constructor-block";

export const SortColumnsFields = forwardRef<
  ImportableFieldsHandle & TypeSwitchHandle<SortColumnsConfig>,
  {
    initialConfig?: Partial<SortColumnsConfig>;
    // true лише для справді нової задачі (task-config-fields.tsx: немає ні
    // initialConfig, ні initialType) — на відміну від інших hintsReducePoints
    // чекбоксів (дефолт ВИМКНЕНО), тут за задачею дефолт для нових вправ
    // УВІМКНЕНО; наявні вправи без поля (включно з тими, що просто
    // редагуються, а не створюються) лишаються вимкненими.
    defaultHintsEnabled?: boolean;
    pointsVisibilityCheckbox?: ReactNode;
    importVocabPanel?: ReactNode;
  }
>(function SortColumnsFields(
  { initialConfig, defaultHintsEnabled, pointsVisibilityCheckbox, importVocabPanel },
  ref
) {
  const [columns, setColumns] = useState<SortColumn[]>(
    initialConfig?.columns?.length
      ? initialConfig.columns
      : [
          { id: crypto.randomUUID(), label: "" },
          { id: crypto.randomUUID(), label: "" },
        ]
  );
  const [items, setItems] = useState<SortColumnsItem[]>(
    initialConfig?.items?.length ? initialConfig.items : []
  );

  useImperativeHandle(ref, () => ({
    // columnId навмисно порожній — колонку призначає вчитель уже наявним
    // dropdown-ом на кожному елементі нижче ("— колонка —").
    importWords(words) {
      setItems((prev) => [
        ...prev,
        ...words.map((w) => ({ id: crypto.randomUUID(), text: w.word, columnId: "" })),
      ]);
    },
    getValue: () => ({
      instructions: initialConfig?.instructions,
      subInstructions: initialConfig?.subInstructions,
      subInstructionsEn: initialConfig?.subInstructionsEn,
      columns,
      items,
    }),
  }));

  function addColumn() {
    setColumns((prev) => [...prev, { id: crypto.randomUUID(), label: "" }]);
  }

  function removeColumn(id: string) {
    setColumns((prev) => prev.filter((c) => c.id !== id));
    setItems((prev) => prev.map((i) => (i.columnId === id ? { ...i, columnId: "" } : i)));
  }

  function updateColumnLabel(id: string, label: string) {
    setColumns((prev) => prev.map((c) => (c.id === id ? { ...c, label } : c)));
  }

  function addItem() {
    setItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), text: "", columnId: columns[0]?.id ?? "" },
    ]);
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  function updateItemText(id: string, text: string) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, text } : i)));
  }

  function updateItemColumn(id: string, columnId: string) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, columnId } : i)));
  }

  function updateItemPoints(id: string, points: number) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, points } : i)));
  }

  return (
    <>
      <input type="hidden" name="sort_columns_columns" value={JSON.stringify(columns)} readOnly />
      <input type="hidden" name="sort_columns_items" value={JSON.stringify(items)} readOnly />

      <ConstructorBlock
        n={2}
        title="Інструкція для студента"
        description="Французькою, українською та англійською"
        tone="instruction"
      >
        <InstructionsRichTextField
          name="sort_columns_instructions"
          label="Інструкція для студента"
          initialValue={initialConfig?.instructions ?? ""}
        />

        <InstructionsRichTextField
          name="sort_columns_sub_instructions"
          label="Додаткові інструкції (опційно)"
          initialValue={initialConfig?.subInstructions ?? ""}
          compact
        />

        <InstructionsRichTextField
          name="sort_columns_sub_instructions_en"
          label="Переклад англійською"
          hint="для англомовного інтерфейсу"
          initialValue={initialConfig?.subInstructionsEn ?? ""}
          compact
        />
      </ConstructorBlock>

      <ConstructorBlock
        n={3}
        title="Бали та підказки"
        description="Оцінювання і пояснення до лампочки"
        tone="points"
      >
        {pointsVisibilityCheckbox}
        <label className={`flex items-center gap-2 ${LABEL_TEXT}`}>
          <input
            type="checkbox"
            name="sort_columns_hints_enabled"
            value="true"
            defaultChecked={
              initialConfig?.hintsEnabled !== undefined ? Boolean(initialConfig.hintsEnabled) : !!defaultHintsEnabled
            }
          />
          Дозволити підказки (лампочка підсвічує колонку, слово з підказкою дає 50% балів)
        </label>

        <ConstructorInnerPanel>
          <HintLegendField
            taskType="sort_columns"
            fieldNamePrefix="sort_columns"
            initialValue={initialConfig?.hintLegend}
          />
        </ConstructorInnerPanel>
      </ConstructorBlock>

      {importVocabPanel}

      <ConstructorBlock
        n={4}
        title="Варіанти вправи"
        description="Колонки та елементи для розкладання"
        tone="content"
      >
      <div className="flex flex-col gap-[10px]">
        <label className={FIELD_LABEL_CLASS}>Колонки</label>
        {columns.map((c) => (
          <div key={c.id} className="flex items-center gap-2">
            <input
              value={c.label}
              onChange={(e) => updateColumnLabel(c.id, e.target.value)}
              placeholder="Назва колонки"
              className={`${INPUT_BORDER} flex-1 px-2 py-2 text-base font-medium`}
            />
            <button
              type="button"
              onClick={() => removeColumn(c.id)}
              aria-label="Видалити колонку"
              title="Видалити"
              className={ICON_BTN_DANGER_CLASS}
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addColumn}
          className="self-start text-xs text-blue-700 hover:underline dark:text-blue-400"
        >
          + колонка
        </button>
      </div>

      <div className="flex flex-col gap-[10px]">
        <label className={FIELD_LABEL_CLASS}>
          Елементи
          <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>з правильною колонкою</span>
        </label>
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-2">
            <input
              value={item.text}
              onChange={(e) => updateItemText(item.id, e.target.value)}
              placeholder="Текст елементу"
              className={`${INPUT_BORDER} flex-1 px-2 py-2 text-base font-medium font-content`}
            />
            <select
              value={item.columnId}
              onChange={(e) => updateItemColumn(item.id, e.target.value)}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            >
              <option value="">— колонка —</option>
              {columns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label || "(без назви)"}
                </option>
              ))}
            </select>
            <span className={FIELD_HELPER_CLASS}>Бали</span>
            <input
              type="number"
              min={0}
              step={0.5}
              value={item.points ?? 1}
              onChange={(e) => updateItemPoints(item.id, Number(e.target.value))}
              title="Бали за цей елемент"
              className={`${INPUT_BORDER} w-16 px-2 py-2 text-sm`}
            />
            <button
              type="button"
              onClick={() => removeItem(item.id)}
              aria-label="Видалити елемент"
              title="Видалити"
              className={ICON_BTN_DANGER_CLASS}
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addItem}
          className="self-start text-xs text-blue-700 hover:underline dark:text-blue-400"
        >
          + елемент
        </button>
      </div>
      </ConstructorBlock>
    </>
  );
});
