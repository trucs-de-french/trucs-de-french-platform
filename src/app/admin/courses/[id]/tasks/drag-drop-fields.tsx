"use client";

import { ICON_BTN_DANGER_CLASS } from "../icon-button-style";
import { forwardRef, useImperativeHandle, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import type { DragDropConfig, DragDropSentence } from "@/lib/exercises/types";
import type { ImportableFieldsHandle } from "./importable-fields";
import type { TypeSwitchHandle } from "./type-switch-handle";
import { InstructionsRichTextField } from "./instructions-rich-text-field";
import { HintLegendField } from "./hint-legend-field";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT, HINT_TEXT } from "@/lib/typography-styles";
import { FIELD_LABEL_CLASS, FIELD_HELPER_CLASS, FIELD_HELPER_CODE_CLASS } from "../gold-field-styles";
import { ConstructorBlock, ConstructorInnerPanel } from "./constructor-block";

function emptySentence(): DragDropSentence {
  return { id: crypto.randomUUID(), template: "" };
}

export const DragDropFields = forwardRef<
  ImportableFieldsHandle & TypeSwitchHandle<DragDropConfig>,
  {
    initialConfig?: Partial<DragDropConfig>;
    isNewTask?: boolean;
    pointsVisibilityCheckbox?: ReactNode;
    importVocabPanel?: ReactNode;
  }
>(function DragDropFields({ initialConfig, isNewTask, pointsVisibilityCheckbox, importVocabPanel }, ref) {
  const [sentences, setSentences] = useState<DragDropSentence[]>(
    initialConfig?.sentences?.length ? initialConfig.sentences : [emptySentence()]
  );
  const [bank, setBank] = useState<string[]>(
    initialConfig?.bank?.length ? initialConfig.bank : [""]
  );

  useImperativeHandle(ref, () => ({
    // Банк спільний на всю вправу — імпортовані слова просто додаються в
    // кінець, без питання "куди саме" (на відміну від reorder).
    importWords(words) {
      setBank((prev) => {
        const withoutEmpty = prev.filter((w) => w.trim());
        return [...withoutEmpty, ...words.map((w) => w.word)];
      });
    },
    getValue: () => ({
      instructions: initialConfig?.instructions,
      subInstructions: initialConfig?.subInstructions,
      subInstructionsEn: initialConfig?.subInstructionsEn,
      sentences,
      bank,
    }),
  }));

  function addSentence() {
    setSentences((prev) => [...prev, emptySentence()]);
  }

  function removeSentence(id: string) {
    setSentences((prev) => prev.filter((s) => s.id !== id));
  }

  function updateSentence(id: string, template: string) {
    setSentences((prev) => prev.map((s) => (s.id === id ? { ...s, template } : s)));
  }

  function updateSentencePoints(id: string, points: number) {
    setSentences((prev) => prev.map((s) => (s.id === id ? { ...s, points } : s)));
  }

  function addWord() {
    setBank((prev) => [...prev, ""]);
  }

  function removeWord(i: number) {
    setBank((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateWord(i: number, value: string) {
    setBank((prev) => prev.map((v, idx) => (idx === i ? value : v)));
  }

  return (
    <>
      <input type="hidden" name="drag_drop_sentences" value={JSON.stringify(sentences)} readOnly />
      <input type="hidden" name="drag_drop_bank" value={JSON.stringify(bank)} readOnly />

      <ConstructorBlock
        n={2}
        title="Інструкція для студента"
        description="Французькою, українською та англійською"
        tone="instruction"
      >
        <InstructionsRichTextField
          name="drag_drop_instructions"
          label="Інструкція для студента"
          initialValue={initialConfig?.instructions ?? ""}
        />

        <InstructionsRichTextField
          name="drag_drop_sub_instructions"
          label="Додаткові інструкції (опційно)"
          initialValue={initialConfig?.subInstructions ?? ""}
          compact
        />

        <InstructionsRichTextField
          name="drag_drop_sub_instructions_en"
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
            name="drag_drop_hints_reduce_points"
            value="true"
            defaultChecked={
              initialConfig?.hintsReducePoints !== undefined
                ? Boolean(initialConfig.hintsReducePoints)
                : !!isNewTask
            }
          />
          Підказки зменшують бали (50% за елемент, де використана підказка)
        </label>

        <ConstructorInnerPanel>
          <HintLegendField
            taskType="drag_drop"
            fieldNamePrefix="drag_drop"
            initialValue={initialConfig?.hintLegend}
          />
        </ConstructorInnerPanel>
      </ConstructorBlock>

      {importVocabPanel}

      <ConstructorBlock
        n={4}
        title="Варіанти вправи"
        description="Речення з пропусками та банк слів"
        tone="content"
      >
      <div className="flex flex-col gap-[10px]">
        <label className={FIELD_LABEL_CLASS}>Речення з пропусками</label>
        <p className={FIELD_HELPER_CLASS}>
          Правильне слово пишіть прямо у <code className={FIELD_HELPER_CODE_CLASS}>{"{{ }}"}</code>,
          напр. Je <code className={FIELD_HELPER_CODE_CLASS}>{"{{vais}}"}</code> au cinéma (один
          варіант на пропуск, бо це фіксоване слово з банку). Підказка-переклад (опційно):{" "}
          <code className={FIELD_HELPER_CODE_CLASS}>{"{{la vache::корова}}"}</code>.
        </p>
        {sentences.map((s, si) => (
          <div key={s.id} className="flex items-start gap-2">
            <span className={`mt-1.5 w-5 ${HINT_TEXT}`}>
              {si + 1}.
            </span>
            <textarea
              value={s.template}
              onChange={(e) => updateSentence(s.id, e.target.value)}
              rows={2}
              className={`${INPUT_BORDER} flex-1 px-2 py-1.5 text-base font-medium font-content`}
            />
            <span className={`mt-1.5 ${HINT_TEXT}`}>Бали</span>
            <input
              type="number"
              min={0}
              step={0.5}
              value={s.points ?? 1}
              onChange={(e) => updateSentencePoints(s.id, Number(e.target.value))}
              title="Бали за все речення (зараховуються, лише якщо воно повністю правильне)"
              className={`${INPUT_BORDER} mt-1.5 w-16 px-2 py-2 text-sm`}
            />
            <button
              type="button"
              onClick={() => removeSentence(s.id)}
              aria-label="Видалити речення"
              title="Видалити"
              className={`mt-1.5 ${ICON_BTN_DANGER_CLASS}`}
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addSentence}
          className="self-start text-xs text-blue-700 hover:underline dark:text-blue-400"
        >
          + речення
        </button>
      </div>

      <div className="flex flex-col gap-[10px]">
        <label className={FIELD_LABEL_CLASS}>Банк слів</label>
        <p className={FIELD_HELPER_CLASS}>
          Спільний на всі речення вище: додайте всі правильні слова, за бажанням зайві
          слова-дистрактори.
        </p>
        {bank.map((word, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              value={word}
              onChange={(e) => updateWord(i, e.target.value)}
              placeholder="Слово"
              className={`${INPUT_BORDER} flex-1 px-2 py-2 text-sm font-content`}
            />
            <button
              type="button"
              onClick={() => removeWord(i)}
              aria-label="Видалити слово"
              title="Видалити"
              className={ICON_BTN_DANGER_CLASS}
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addWord}
          className="self-start text-xs text-blue-700 hover:underline dark:text-blue-400"
        >
          + слово
        </button>
      </div>
      </ConstructorBlock>
    </>
  );
});
