"use client";

import { forwardRef, useImperativeHandle, useState, type ReactNode } from "react";
import { Trash2, Check, Plus } from "lucide-react";
import type { MultipleChoiceConfig, MultipleChoiceItem, MultipleChoiceOption } from "@/lib/exercises/types";
import { InstructionsRichTextField } from "./instructions-rich-text-field";
import { HintLegendField } from "./hint-legend-field";
import type { TypeSwitchHandle } from "./type-switch-handle";
import { useFileOrLink } from "@/components/file-or-link-field";
import { ImageOrPlaceholder } from "@/components/image-or-placeholder";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT } from "@/lib/typography-styles";
import { ConstructorBlock, ConstructorInnerPanel, CONSTRUCTOR_ITEM_CARD } from "./constructor-block";
import { FIELD_LABEL_CLASS } from "../gold-field-styles";
import { CONTENT_FIELD_HINT_CLASS } from "../scenes/[sceneId]/scene-edit-styles";
import { ICON_BTN_DANGER_CLASS } from "../icon-button-style";
import {
  OPTION_CARD_CLASS,
  OPTION_CARD_CORRECT_CLASS,
  OPTION_TOGGLE_OFF_CLASS,
  OPTION_TOGGLE_ON_CLASS,
  CORRECT_PILL_CLASS,
  OPTION_TEXT_INPUT_CLASS,
  IMAGE_TAG_CLASS,
  IMAGE_PREVIEW_CLASS,
  OPTION_ADD_TILE_CLASS,
  POINTS_LABEL_CLASS,
  POINTS_INPUT_CLASS,
} from "./option-row-style";

// Окремий компонент (не інлайн у .map()) — useFileOrLink це хук, викликати
// його всередині callback .map() було б порушенням правил хуків.
function MultipleChoiceOptionRow({
  option,
  onToggleCorrect,
  onUpdateText,
  onUpdateImageUrl,
  onRemove,
}: {
  option: MultipleChoiceOption;
  onToggleCorrect: () => void;
  onUpdateText: (value: string) => void;
  onUpdateImageUrl: (url: string) => void;
  onRemove: () => void;
}) {
  const { icons, input } = useFileOrLink({
    kind: "image",
    mode: "controlled",
    tone: "tinted",
    value: option.imageUrl ?? "",
    onChange: onUpdateImageUrl,
    placeholder: "URL картинки",
    allowFocus: true,
    focusAlwaysVisible: true,
  });
  // Друга лінія (тег "Картинка" + URL + прев'ю) — лише коли картинка вже є
  // АБО поле URL зараз відкрите (useFileOrLink сам вирішує showUrl, тут
  // лише читаємо результат: input !== null означає "поле відкрите").
  const showImageRow = Boolean(option.imageUrl) || input !== null;

  return (
    <div
      className={option.correct ? OPTION_CARD_CORRECT_CLASS : OPTION_CARD_CLASS}
      style={option.correct ? { borderLeftWidth: 4, borderLeftColor: "#4FAE80" } : undefined}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex shrink-0 cursor-pointer items-center">
          <input
            type="checkbox"
            checked={option.correct}
            onChange={onToggleCorrect}
            title="Правильний варіант"
            className="peer sr-only"
          />
          <span className={option.correct ? OPTION_TOGGLE_ON_CLASS : OPTION_TOGGLE_OFF_CLASS} aria-hidden="true">
            {option.correct && <Check size={14} strokeWidth={3} />}
          </span>
        </label>
        <input
          value={option.text}
          onChange={(e) => onUpdateText(e.target.value)}
          placeholder="Текст варіанту"
          className={`${OPTION_TEXT_INPUT_CLASS} font-content`}
        />
        {option.correct && <span className={CORRECT_PILL_CLASS}>Правильна</span>}
        {icons}
        <button
          type="button"
          onClick={onRemove}
          aria-label="Видалити варіант"
          title="Видалити"
          className={ICON_BTN_DANGER_CLASS}
        >
          <Trash2 size={16} strokeWidth={2.2} />
        </button>
      </div>
      {showImageRow && (
        <div className="flex items-center gap-2 pl-8">
          <span className={IMAGE_TAG_CLASS}>Картинка</span>
          <div className="min-w-0 flex-1 [&>input]:w-full [&>input]:min-w-0">{input}</div>
          <ImageOrPlaceholder src={option.imageUrl} alt="Прев'ю" className={IMAGE_PREVIEW_CLASS} />
        </div>
      )}
    </div>
  );
}

function emptyItem(): MultipleChoiceItem {
  return {
    id: crypto.randomUUID(),
    sentence: "",
    options: [
      { id: crypto.randomUUID(), text: "", correct: true },
      { id: crypto.randomUUID(), text: "", correct: false },
    ],
  };
}

export const MultipleChoiceFields = forwardRef<
  TypeSwitchHandle<MultipleChoiceConfig>,
  { initialConfig?: Partial<MultipleChoiceConfig>; isNewTask?: boolean; pointsVisibilityCheckbox?: ReactNode }
>(function MultipleChoiceFields({ initialConfig, isNewTask, pointsVisibilityCheckbox }, ref) {
  const [display, setDisplay] = useState<"buttons" | "dropdown">(
    initialConfig?.display ?? "buttons"
  );
  const [items, setItems] = useState<MultipleChoiceItem[]>(
    initialConfig?.items?.length ? initialConfig.items : [emptyItem()]
  );
  const [hintsReducePoints, setHintsReducePoints] = useState(
    initialConfig?.hintsReducePoints ?? isNewTask ?? false
  );

  // Для переносу сумісних даних при зміні типу (напр. → listening) —
  // читається в task-config-fields.tsx ПЕРЕД розмонтуванням цього
  // компонента, той самий принцип, що ImportableFieldsHandle. instructions/
  // subInstructions беруться з initialConfig (не живий стан) —
  // InstructionsRichTextField не віддає своє поточне значення назовні, тож
  // тут переноситься те, що було в БД до відкриття форми, а не щойно
  // введені редагування — прийнятний компроміс, головна цінність цього
  // переносу — масив items/questions, не текст інструкції.
  useImperativeHandle(ref, () => ({
    getValue: () => ({
      instructions: initialConfig?.instructions,
      subInstructions: initialConfig?.subInstructions,
      subInstructionsEn: initialConfig?.subInstructionsEn,
      display,
      items,
      hintsReducePoints,
    }),
  }));

  function addItem() {
    setItems((prev) => [...prev, emptyItem()]);
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  function updateSentence(id: string, sentence: string) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, sentence } : it)));
  }

  function addOption(itemId: string) {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? { ...it, options: [...it.options, { id: crypto.randomUUID(), text: "", correct: false }] }
          : it
      )
    );
  }

  function removeOption(itemId: string, optId: string) {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, options: it.options.filter((o) => o.id !== optId) } : it
      )
    );
  }

  function updateOptionText(itemId: string, optId: string, text: string) {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? { ...it, options: it.options.map((o) => (o.id === optId ? { ...o, text } : o)) }
          : it
      )
    );
  }

  function updateOptionImageUrl(itemId: string, optId: string, imageUrl: string) {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? { ...it, options: it.options.map((o) => (o.id === optId ? { ...o, imageUrl } : o)) }
          : it
      )
    );
  }

  function updatePoints(itemId: string, points: number) {
    setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, points } : it)));
  }

  function updateHint(itemId: string, hint: string) {
    setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, hint } : it)));
  }

  function toggleCorrect(itemId: string, optId: string) {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? {
              ...it,
              options: it.options.map((o) => (o.id === optId ? { ...o, correct: !o.correct } : o)),
            }
          : it
      )
    );
  }

  return (
    <>
      <input type="hidden" name="mc_items" value={JSON.stringify(items)} readOnly />
      <input
        type="hidden"
        name="mc_hints_reduce_points"
        value={hintsReducePoints ? "true" : ""}
        readOnly
      />

      <ConstructorBlock
        n={2}
        title="Інструкція для студента"
        description="Французькою, українською та англійською"
        tone="instruction"
      >
        <InstructionsRichTextField
          name="mc_instructions"
          label="Інструкція для студента"
          initialValue={initialConfig?.instructions ?? ""}
        />

        <InstructionsRichTextField
          name="mc_sub_instructions"
          label="Додаткові інструкції (опційно)"
          initialValue={initialConfig?.subInstructions ?? ""}
          compact
        />

        <InstructionsRichTextField
          name="mc_sub_instructions_en"
          label="Переклад завдання англійською (для англомовного інтерфейсу)"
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
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={hintsReducePoints}
            onChange={(e) => setHintsReducePoints(e.target.checked)}
          />
          Підказка зменшує бали (питання з показаною підказкою дає 50% балів)
        </label>

        <ConstructorInnerPanel>
          <HintLegendField taskType="multiple_choice" fieldNamePrefix="mc" initialValue={initialConfig?.hintLegend} />
        </ConstructorInnerPanel>
      </ConstructorBlock>

      <ConstructorBlock
        n={4}
        title="Варіанти вправи"
        description="Речення з варіантами відповідей"
        tone="content"
      >
      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>Подання</label>
        <select
          name="mc_display"
          value={display}
          onChange={(e) => setDisplay(e.target.value as "buttons" | "dropdown")}
          className={`${INPUT_BORDER} px-2 py-2 text-sm`}
        >
          <option value="buttons">Варіанти видно одразу</option>
          <option value="dropdown">Випадаючий список</option>
        </select>
      </div>

      <div className="flex flex-col gap-3">
        {items.map((item, ii) => (
          <div key={item.id} className={`${CONSTRUCTOR_ITEM_CARD} p-2`}>
            <div className="flex items-center gap-3">
              <div className={`flex-1 ${FIELD_LABEL_CLASS}`}>Речення {ii + 1}</div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={POINTS_LABEL_CLASS}>Бали</span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={item.points ?? 1}
                  onChange={(e) => updatePoints(item.id, Number(e.target.value))}
                  title="Бали за це речення"
                  className={POINTS_INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  aria-label="Видалити речення"
                  title="Видалити речення"
                  className={ICON_BTN_DANGER_CLASS}
                >
                  <Trash2 size={16} strokeWidth={2.2} />
                </button>
              </div>
            </div>
            <textarea
              value={item.sentence}
              onChange={(e) => updateSentence(item.id, e.target.value)}
              rows={2}
              placeholder={
                display === "dropdown"
                  ? "напр. Je {{}} au cinéma. — {{}} позначає, де буде випадаючий список"
                  : "Текст речення"
              }
              className={`${INPUT_BORDER} mt-2 w-full px-2 py-1 text-base font-medium font-content`}
            />
            <div className="mt-2 flex flex-col gap-1">
              <div className={FIELD_LABEL_CLASS}>
                Підказка
                <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>
                  необов&apos;язково, лампочка покаже текст біля питання
                </span>
              </div>
              <input
                value={item.hint ?? ""}
                onChange={(e) => updateHint(item.id, e.target.value)}
                placeholder="Текст підказки"
                className={`${INPUT_BORDER} px-2 py-2 text-sm`}
              />
            </div>
            <div className="mt-2 flex flex-col gap-2">
              <div className={FIELD_LABEL_CLASS}>
                Варіанти
                <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>позначте правильні</span>
              </div>
              {item.options.map((o) => (
                <MultipleChoiceOptionRow
                  key={o.id}
                  option={o}
                  onToggleCorrect={() => toggleCorrect(item.id, o.id)}
                  onUpdateText={(text) => updateOptionText(item.id, o.id, text)}
                  onUpdateImageUrl={(url) => updateOptionImageUrl(item.id, o.id, url)}
                  onRemove={() => removeOption(item.id, o.id)}
                />
              ))}
              <button type="button" onClick={() => addOption(item.id)} className={OPTION_ADD_TILE_CLASS}>
                <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
                Варіант
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={addItem}
          className="self-start text-xs text-blue-700 hover:underline dark:text-blue-400"
        >
          + речення
        </button>
      </div>
      </ConstructorBlock>
    </>
  );
});
