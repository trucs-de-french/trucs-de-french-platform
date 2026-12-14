"use client";

import { forwardRef, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { Trash2, Check, Plus } from "lucide-react";
import type { WordChoiceConfig, WordChoiceSentence, WordChoiceOption } from "@/lib/exercises/types";
import { InstructionsRichTextField } from "./instructions-rich-text-field";
import { HintLegendField } from "./hint-legend-field";
import type { TypeSwitchHandle } from "./type-switch-handle";
import { WORD_CHOICE_DEFAULT_INSTRUCTIONS, WORD_CHOICE_TRANSLATION_EN } from "@/lib/exercises/default-instructions";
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
  OPTION_ADD_TILE_CLASS,
} from "./option-row-style";

// Чекбокс, як MultipleChoiceOptionRow — кількість правильних на речення не
// фіксована окремим полем, а лише тим, скільки options позначено correct
// (0/1/кілька); "multiple" на клієнті визначається похідно в sanitize.ts.
function WordChoiceOptionRow({
  option,
  onToggleCorrect,
  onUpdateText,
  onRemove,
}: {
  option: WordChoiceOption;
  onToggleCorrect: () => void;
  onUpdateText: (value: string) => void;
  onRemove: () => void;
}) {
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
    </div>
  );
}

function emptySentence(): WordChoiceSentence {
  return {
    id: crypto.randomUUID(),
    sentence: "",
    options: [
      { id: crypto.randomUUID(), text: "", correct: true },
      { id: crypto.randomUUID(), text: "", correct: false },
    ],
  };
}

export const WordChoiceFields = forwardRef<
  TypeSwitchHandle<WordChoiceConfig>,
  { initialConfig?: Partial<WordChoiceConfig>; isNewTask?: boolean; pointsVisibilityCheckbox?: ReactNode }
>(function WordChoiceFields({ initialConfig, isNewTask, pointsVisibilityCheckbox }, ref) {
  const [mode, setMode] = useState<"select" | "cross_out">(initialConfig?.mode ?? "select");
  const [sentences, setSentences] = useState<WordChoiceSentence[]>(
    initialConfig?.sentences?.length ? initialConfig.sentences : [emptySentence()]
  );
  const [hintsReducePoints, setHintsReducePoints] = useState(
    initialConfig?.hintsReducePoints ?? isNewTask ?? false
  );
  const rootRef = useRef<HTMLDivElement>(null);
  // Автозаповнення інструкцій дефолтом при перемиканні РЕЖИМУ (select ↔
  // cross_out) — той самий принцип "не чіпати, якщо редагували", що у
  // task-config-fields.tsx для зміни ТИПУ, лише повністю всередині цього
  // компонента (mode — його ВЛАСНИЙ стан, батько про нього не знає).
  // seedKey форсує ПЕРЕМОНТУВАННЯ InstructionsRichTextField — TipTap бере
  // initialValue лише один раз при монтуванні, іншого API "переписати
  // вміст" зовні немає (той самий прийом, що повне перемонтування *Fields-
  // компонента при зміні типу в батьківському файлі).
  const [instructionsSeed, setInstructionsSeed] = useState<
    { instruction: string; subInstruction: string; subInstructionEn: string } | null
  >(null);
  const [seedKey, setSeedKey] = useState(0);

  function handleModeChange(newMode: "select" | "cross_out") {
    const form = rootRef.current?.closest("form");
    const instrEl = form?.elements.namedItem("word_choice_instructions") as HTMLInputElement | null;
    const subEl = form?.elements.namedItem("word_choice_sub_instructions") as HTMLInputElement | null;
    const subEnEl = form?.elements.namedItem("word_choice_sub_instructions_en") as HTMLInputElement | null;
    const liveInstruction = instrEl?.value ?? "";
    const liveSub = subEl?.value ?? "";
    const liveSubEn = subEnEl?.value ?? "";
    const oldDefault = WORD_CHOICE_DEFAULT_INSTRUCTIONS[mode];
    const newDefault = WORD_CHOICE_DEFAULT_INSTRUCTIONS[newMode];
    const oldDefaultEn = WORD_CHOICE_TRANSLATION_EN[mode];
    const newDefaultEn = WORD_CHOICE_TRANSLATION_EN[newMode];
    setInstructionsSeed({
      instruction: liveInstruction !== "" && liveInstruction !== oldDefault.instruction ? liveInstruction : newDefault.instruction,
      subInstruction:
        liveSub !== "" && liveSub !== oldDefault.subInstruction ? liveSub : newDefault.subInstruction,
      subInstructionEn: liveSubEn !== "" && liveSubEn !== oldDefaultEn ? liveSubEn : newDefaultEn,
    });
    setSeedKey((k) => k + 1);
    setMode(newMode);
  }

  useImperativeHandle(ref, () => ({
    getValue: () => ({
      instructions: initialConfig?.instructions,
      subInstructions: initialConfig?.subInstructions,
      subInstructionsEn: initialConfig?.subInstructionsEn,
      mode,
      sentences,
      points: initialConfig?.points,
      hintsReducePoints,
    }),
  }));

  function addSentence() {
    setSentences((prev) => [...prev, emptySentence()]);
  }

  function removeSentence(id: string) {
    setSentences((prev) => prev.filter((s) => s.id !== id));
  }

  function updateSentenceText(id: string, sentence: string) {
    setSentences((prev) => prev.map((s) => (s.id === id ? { ...s, sentence } : s)));
  }

  function updateSentenceHint(id: string, hint: string) {
    setSentences((prev) => prev.map((s) => (s.id === id ? { ...s, hint } : s)));
  }

  function addOption(sentenceId: string) {
    setSentences((prev) =>
      prev.map((s) =>
        s.id === sentenceId
          ? { ...s, options: [...s.options, { id: crypto.randomUUID(), text: "", correct: false }] }
          : s
      )
    );
  }

  function removeOption(sentenceId: string, optId: string) {
    setSentences((prev) =>
      prev.map((s) =>
        s.id === sentenceId ? { ...s, options: s.options.filter((o) => o.id !== optId) } : s
      )
    );
  }

  function updateOptionText(sentenceId: string, optId: string, text: string) {
    setSentences((prev) =>
      prev.map((s) =>
        s.id === sentenceId
          ? { ...s, options: s.options.map((o) => (o.id === optId ? { ...o, text } : o)) }
          : s
      )
    );
  }

  function toggleCorrect(sentenceId: string, optId: string) {
    setSentences((prev) =>
      prev.map((s) =>
        s.id === sentenceId
          ? {
              ...s,
              options: s.options.map((o) => (o.id === optId ? { ...o, correct: !o.correct } : o)),
            }
          : s
      )
    );
  }

  return (
    <div ref={rootRef} className="contents">
      <input
        type="hidden"
        name="word_choice_sentences"
        value={JSON.stringify(sentences)}
        readOnly
      />
      <input
        type="hidden"
        name="word_choice_hints_reduce_points"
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
          key={`instructions-${seedKey}`}
          name="word_choice_instructions"
          label="Інструкція для студента"
          initialValue={instructionsSeed?.instruction ?? initialConfig?.instructions ?? ""}
        />

        <InstructionsRichTextField
          key={`sub-instructions-${seedKey}`}
          name="word_choice_sub_instructions"
          label="Додаткові інструкції (опційно)"
          initialValue={instructionsSeed?.subInstruction ?? initialConfig?.subInstructions ?? ""}
          compact
        />

        <InstructionsRichTextField
          key={`sub-instructions-en-${seedKey}`}
          name="word_choice_sub_instructions_en"
          label="Переклад завдання англійською (для англомовного інтерфейсу)"
          initialValue={instructionsSeed?.subInstructionEn ?? initialConfig?.subInstructionsEn ?? ""}
          compact
        />
      </ConstructorBlock>

      <ConstructorBlock
        n={3}
        title="Бали та підказки"
        description="Оцінювання і пояснення до лампочки"
        tone="points"
      >
        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>Бали за завдання</label>
          <input
            type="number"
            min={0}
            step={0.5}
            name="word_choice_points"
            defaultValue={initialConfig?.points ?? 1}
            className={`${INPUT_BORDER} w-24 px-2 py-2 text-sm`}
          />
        </div>

        {pointsVisibilityCheckbox}

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={hintsReducePoints}
            onChange={(e) => setHintsReducePoints(e.target.checked)}
          />
          Підказка зменшує бали (речення, де показали підказку, дає 50% своєї частки балів)
        </label>

        <ConstructorInnerPanel>
          <HintLegendField
            taskType="word_choice"
            fieldNamePrefix="word_choice"
            initialValue={initialConfig?.hintLegend}
          />
        </ConstructorInnerPanel>
      </ConstructorBlock>

      <ConstructorBlock
        n={4}
        title="Варіанти вправи"
        description="Речення з варіантами відповідей"
        tone="content"
      >
      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>Спосіб взаємодії</label>
        <select
          name="word_choice_mode"
          value={mode}
          onChange={(e) => handleModeChange(e.target.value as "select" | "cross_out")}
          className={`${INPUT_BORDER} px-2 py-2 text-sm`}
        >
          <option value="select">Вибір правильного варіанта</option>
          <option value="cross_out">Викреслення зайвих варіантів</option>
        </select>
      </div>

      <div className="flex flex-col gap-3">
        {sentences.map((s, si) => (
          <div key={s.id} className={`${CONSTRUCTOR_ITEM_CARD} p-2`}>
            <div className="flex items-center gap-3">
              <div className={`flex-1 ${FIELD_LABEL_CLASS}`}>Речення {si + 1}</div>
              <button
                type="button"
                onClick={() => removeSentence(s.id)}
                aria-label="Видалити речення"
                title="Видалити речення"
                className={`shrink-0 ${ICON_BTN_DANGER_CLASS}`}
              >
                <Trash2 size={16} strokeWidth={2.2} />
              </button>
            </div>
            <textarea
              value={s.sentence}
              onChange={(e) => updateSentenceText(s.id, e.target.value)}
              rows={2}
              placeholder="напр. Il {{}} le bus? — {{}} позначає, де вставляється вибір"
              className={`${INPUT_BORDER} mt-2 w-full px-2 py-1 text-base font-medium font-content`}
            />
            <div className="mt-2 flex flex-col gap-1">
              <div className={FIELD_LABEL_CLASS}>
                Підказка
                <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>
                  необов&apos;язково, лампочка покаже текст біля речення
                </span>
              </div>
              <input
                value={s.hint ?? ""}
                onChange={(e) => updateSentenceHint(s.id, e.target.value)}
                placeholder="Текст підказки"
                className={`${INPUT_BORDER} px-2 py-2 text-sm`}
              />
            </div>
            <div className="mt-2 flex flex-col gap-2">
              <div className={FIELD_LABEL_CLASS}>
                Варіанти
                <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>
                  {mode === "cross_out" ? "позначте правильні, решту студент викреслить" : "позначте правильні, можна кілька"}
                </span>
              </div>
              {s.options.map((o) => (
                <WordChoiceOptionRow
                  key={o.id}
                  option={o}
                  onToggleCorrect={() => toggleCorrect(s.id, o.id)}
                  onUpdateText={(text) => updateOptionText(s.id, o.id, text)}
                  onRemove={() => removeOption(s.id, o.id)}
                />
              ))}
              <button type="button" onClick={() => addOption(s.id)} className={OPTION_ADD_TILE_CLASS}>
                <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
                Варіант
              </button>
            </div>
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
      </ConstructorBlock>
    </div>
  );
});
