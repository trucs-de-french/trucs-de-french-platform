"use client";

import { ICON_BTN_DANGER_CLASS } from "../icon-button-style";
import { forwardRef, useImperativeHandle, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import type { LetterRearrangementConfig, LetterRearrangementWord } from "@/lib/exercises/types";
import { InstructionsRichTextField } from "./instructions-rich-text-field";
import { HintLegendField } from "./hint-legend-field";
import type { ImportableFieldsHandle } from "./importable-fields";
import type { TypeSwitchHandle } from "./type-switch-handle";
import { useFileOrLink } from "@/components/file-or-link-field";
import { buildConfigFromVocab, STRIP_ARTICLES_DEFAULT } from "@/lib/exercises/task-config-builder";
import { StripArticlesToggle } from "./strip-articles-toggle";
import { INPUT_BORDER, INPUT_BORDER_WARNING } from "@/lib/input-styles";
import { LABEL_TEXT } from "@/lib/typography-styles";
import { FIELD_LABEL_CLASS } from "../gold-field-styles";
import { ConstructorBlock, ConstructorInnerPanel, CONSTRUCTOR_ITEM_CARD } from "./constructor-block";

type EditableWord = LetterRearrangementWord & { id: string };

function emptyWord(): EditableWord {
  return { id: crypto.randomUUID(), word: "", hintType: "definition", hintText: "", imageUrl: "", audioUrl: "" };
}

function stripId(w: EditableWord): LetterRearrangementWord {
  return {
    word: w.word,
    hintType: w.hintType,
    hintText: w.hintText,
    imageUrl: w.imageUrl,
    audioUrl: w.audioUrl,
  };
}

// Окремий компонент на рядок-слово (не інлайн у .map()) — useFileOrLink це
// хук, викликати його всередині callback .map() було б порушенням правил
// хуків. Простіший за LetterGapsWordRow: переставляється ВСЕ слово, тож
// клікабельних символів/hiddenIndices тут нема взагалі.
function LetterRearrangementWordRow({
  wordItem,
  onUpdateWord,
  onUpdateHintType,
  onUpdateHintText,
  onUpdateImageUrl,
  onUpdateAudioUrl,
  onRemove,
}: {
  wordItem: EditableWord;
  onUpdateWord: (value: string) => void;
  onUpdateHintType: (value: "definition" | "sentence") => void;
  onUpdateHintText: (value: string) => void;
  onUpdateImageUrl: (url: string) => void;
  onUpdateAudioUrl: (url: string) => void;
  onRemove: () => void;
}) {
  const image = useFileOrLink({
    kind: "image",
    mode: "controlled",
    tone: "tinted",
    value: wordItem.imageUrl ?? "",
    onChange: onUpdateImageUrl,
    placeholder: "Картинка (URL, необов'язково)",
    allowFocus: true,
  });
  const audio = useFileOrLink({
    kind: "audio",
    mode: "controlled",
    tone: "tinted",
    value: wordItem.audioUrl ?? "",
    onChange: onUpdateAudioUrl,
    placeholder: "Аудіо (URL, необов'язково)",
  });

  return (
    <div className={`flex flex-col gap-2 p-2 ${CONSTRUCTOR_ITEM_CARD}`}>
      <div className="flex items-center gap-2">
        <input
          value={wordItem.word}
          onChange={(e) => onUpdateWord(e.target.value)}
          placeholder="Слово"
          title={wordItem.word.trim().length === 1 ? "Закоротке — потрібно мінімум 2 літери" : undefined}
          className={`${
            wordItem.word.trim().length >= 2 ? INPUT_BORDER : INPUT_BORDER_WARNING
          } flex-1 px-2 py-2 text-base font-medium font-content`}
        />
        {image.icons}
        {audio.icons}
        <button
          type="button"
          onClick={onRemove}
          aria-label="Видалити слово"
          title="Видалити"
          className={ICON_BTN_DANGER_CLASS}
        >
          <Trash2 size={20} />
        </button>
      </div>

      {(image.input || audio.input) && (
        <div className="flex flex-wrap items-start gap-2">
          {image.input && <div className="flex-1">{image.input}</div>}
          {audio.input && <div className="flex-1">{audio.input}</div>}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label className={FIELD_LABEL_CLASS}>Підказка</label>
          <select
            value={wordItem.hintType}
            onChange={(e) => onUpdateHintType(e.target.value as "definition" | "sentence")}
            className={`${INPUT_BORDER} h-10 px-2 text-sm`}
          >
            <option value="definition">Визначення</option>
            <option value="sentence">Речення</option>
          </select>
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <label className={FIELD_LABEL_CLASS}>Текст підказки</label>
          <textarea
            value={wordItem.hintText}
            onChange={(e) => onUpdateHintText(e.target.value)}
            rows={2}
            className={`${INPUT_BORDER} px-2 py-2 text-sm`}
          />
        </div>
      </div>
    </div>
  );
}

export const LetterRearrangementFields = forwardRef<
  ImportableFieldsHandle & TypeSwitchHandle<LetterRearrangementConfig>,
  {
    initialConfig?: Partial<LetterRearrangementConfig>;
    isNewTask?: boolean;
    pointsVisibilityCheckbox?: ReactNode;
    importVocabPanel?: ReactNode;
  }
>(function LetterRearrangementFields(
  { initialConfig, isNewTask, pointsVisibilityCheckbox, importVocabPanel },
  ref
) {
  const [words, setWords] = useState<EditableWord[]>(
    initialConfig?.words?.length
      ? initialConfig.words.map((w) => ({ ...w, id: crypto.randomUUID() }))
      : [emptyWord()]
  );
  const [stripArticles, setStripArticles] = useState(STRIP_ARTICLES_DEFAULT.letter_rearrangement ?? false);

  useImperativeHandle(ref, () => ({
    // buildConfigFromVocab (task-config-builder.ts) — те саме мапування
    // word/translation->word/hintText, що раніше було inline тут, тепер
    // спільне з масовим створювачем "Створити вправи зі словника".
    importWords(imported) {
      const { words: newWords } = buildConfigFromVocab("letter_rearrangement", imported, {
        stripArticles,
      }) as {
        words: LetterRearrangementWord[];
      };
      setWords((prev) => {
        const withoutEmpty = prev.filter((w) => w.word.trim());
        return [...withoutEmpty, ...newWords.map((w) => ({ ...w, id: crypto.randomUUID() }))];
      });
    },
    getValue: () => ({
      instructions: initialConfig?.instructions,
      subInstructions: initialConfig?.subInstructions,
      subInstructionsEn: initialConfig?.subInstructionsEn,
      words: words.map(stripId),
      points: initialConfig?.points,
      hintsReducePoints: initialConfig?.hintsReducePoints,
    }),
  }));

  function addWord() {
    setWords((prev) => [...prev, emptyWord()]);
  }

  function removeWord(id: string) {
    setWords((prev) => prev.filter((w) => w.id !== id));
  }

  function updateWord(id: string, value: string) {
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, word: value } : w)));
  }

  function updateHintType(id: string, value: "definition" | "sentence") {
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, hintType: value } : w)));
  }

  function updateHintText(id: string, value: string) {
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, hintText: value } : w)));
  }

  function updateImageUrl(id: string, value: string) {
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, imageUrl: value } : w)));
  }

  function updateAudioUrl(id: string, value: string) {
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, audioUrl: value } : w)));
  }

  return (
    <>
      <input
        type="hidden"
        name="letter_rearrangement_words"
        value={JSON.stringify(words.map(stripId))}
        readOnly
      />

      <ConstructorBlock
        n={2}
        title="Інструкція для студента"
        description="Французькою, українською та англійською"
        tone="instruction"
      >
        <InstructionsRichTextField
          name="letter_rearrangement_instructions"
          label="Інструкція для студента"
          initialValue={initialConfig?.instructions ?? ""}
        />

        <InstructionsRichTextField
          name="letter_rearrangement_sub_instructions"
          label="Додаткові інструкції (опційно)"
          initialValue={initialConfig?.subInstructions ?? ""}
          compact
        />

        <InstructionsRichTextField
          name="letter_rearrangement_sub_instructions_en"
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
        <div className="flex flex-col gap-1">
          <label className={FIELD_LABEL_CLASS}>Бали за завдання</label>
          <input
            type="number"
            min={0}
            step={0.5}
            name="letter_rearrangement_points"
            defaultValue={initialConfig?.points ?? 1}
            className={`${INPUT_BORDER} w-24 px-2 py-2 text-sm`}
          />
        </div>

        {pointsVisibilityCheckbox}

        <label className={`flex items-center gap-2 ${LABEL_TEXT}`}>
          <input
            type="checkbox"
            name="letter_rearrangement_hints_reduce_points"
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
            taskType="letter_rearrangement"
            fieldNamePrefix="letter_rearrangement"
            initialValue={initialConfig?.hintLegend}
          />
        </ConstructorInnerPanel>
      </ConstructorBlock>

      {importVocabPanel}

      <ConstructorBlock
        n={4}
        title="Варіанти вправи"
        description="Слова для переставляння літер і підказки до кожного слова"
        tone="content"
      >
        <StripArticlesToggle checked={stripArticles} onChange={setStripArticles} />

        <div className="flex flex-col gap-[10px]">
          {words.map((w) => (
            <LetterRearrangementWordRow
              key={w.id}
              wordItem={w}
              onUpdateWord={(value) => updateWord(w.id, value)}
              onUpdateHintType={(value) => updateHintType(w.id, value)}
              onUpdateHintText={(value) => updateHintText(w.id, value)}
              onUpdateImageUrl={(value) => updateImageUrl(w.id, value)}
              onUpdateAudioUrl={(value) => updateAudioUrl(w.id, value)}
              onRemove={() => removeWord(w.id)}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={addWord}
          className="self-start text-xs text-blue-700 hover:underline dark:text-blue-400"
        >
          + слово
        </button>
      </ConstructorBlock>
    </>
  );
});
