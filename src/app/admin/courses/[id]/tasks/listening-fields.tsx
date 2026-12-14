"use client";

import { forwardRef, useImperativeHandle, useState, type ReactNode } from "react";
import { Trash2, Check, Plus } from "lucide-react";
import type { ListeningConfig, ListeningQuestion, ListeningOption } from "@/lib/exercises/types";
import { InstructionsRichTextField } from "./instructions-rich-text-field";
import type { TypeSwitchHandle } from "./type-switch-handle";
import { useFileOrLink } from "@/components/file-or-link-field";
import { ImageOrPlaceholder } from "@/components/image-or-placeholder";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT } from "@/lib/typography-styles";
import { ConstructorBlock, CONSTRUCTOR_ITEM_CARD } from "./constructor-block";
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
function ListeningOptionRow({
  option,
  questionId,
  onSetCorrect,
  onUpdateText,
  onUpdateImageUrl,
  onRemove,
}: {
  option: ListeningOption;
  questionId: string;
  onSetCorrect: () => void;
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
  const showImageRow = Boolean(option.imageUrl) || input !== null;

  return (
    <div
      className={option.correct ? OPTION_CARD_CORRECT_CLASS : OPTION_CARD_CLASS}
      style={option.correct ? { borderLeftWidth: 4, borderLeftColor: "#4FAE80" } : undefined}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex shrink-0 cursor-pointer items-center">
          <input
            type="radio"
            name={`listening_correct_${questionId}`}
            checked={option.correct}
            onChange={onSetCorrect}
            title="Правильна відповідь"
            className="peer sr-only"
          />
          <span className={option.correct ? OPTION_TOGGLE_ON_CLASS : OPTION_TOGGLE_OFF_CLASS} aria-hidden="true">
            {option.correct && <Check size={14} strokeWidth={3} />}
          </span>
        </label>
        <input
          value={option.text}
          onChange={(e) => onUpdateText(e.target.value)}
          placeholder="Варіант відповіді"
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

function emptyQuestion(): ListeningQuestion {
  return {
    id: crypto.randomUUID(),
    question: "",
    options: [
      { id: crypto.randomUUID(), text: "", correct: true },
      { id: crypto.randomUUID(), text: "", correct: false },
    ],
  };
}

export const ListeningFields = forwardRef<
  TypeSwitchHandle<ListeningConfig>,
  { initialConfig?: Partial<ListeningConfig>; pointsVisibilityCheckbox?: ReactNode }
>(function ListeningFields({ initialConfig, pointsVisibilityCheckbox }, ref) {
  const [questions, setQuestions] = useState<ListeningQuestion[]>(
    initialConfig?.questions?.length ? initialConfig.questions : [emptyQuestion()]
  );
  const [audioUrl, setAudioUrl] = useState(initialConfig?.audioUrl ?? "");
  const audio = useFileOrLink({
    kind: "audio",
    mode: "controlled",
    tone: "tinted",
    value: audioUrl,
    onChange: setAudioUrl,
    placeholder: "Аудіо або відео (пряме посилання на mp3 або YouTube)",
  });

  // audioUrl не переноситься при зміні типу (не в getValue) — той самий
  // компроміс, що instructions у MultipleChoiceFields.
  useImperativeHandle(ref, () => ({
    getValue: () => ({
      instructions: initialConfig?.instructions,
      subInstructions: initialConfig?.subInstructions,
      subInstructionsEn: initialConfig?.subInstructionsEn,
      questions,
    }),
  }));

  function addQuestion() {
    setQuestions((prev) => [...prev, emptyQuestion()]);
  }

  function removeQuestion(id: string) {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  }

  function updateQuestionText(id: string, text: string) {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, question: text } : q)));
  }

  function updateQuestionPoints(id: string, points: number) {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, points } : q)));
  }

  function addOption(qId: string) {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === qId
          ? { ...q, options: [...q.options, { id: crypto.randomUUID(), text: "", correct: false }] }
          : q
      )
    );
  }

  function removeOption(qId: string, oId: string) {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === qId ? { ...q, options: q.options.filter((o) => o.id !== oId) } : q
      )
    );
  }

  function updateOptionText(qId: string, oId: string, text: string) {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === qId
          ? { ...q, options: q.options.map((o) => (o.id === oId ? { ...o, text } : o)) }
          : q
      )
    );
  }

  function updateOptionImageUrl(qId: string, oId: string, imageUrl: string) {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === qId
          ? { ...q, options: q.options.map((o) => (o.id === oId ? { ...o, imageUrl } : o)) }
          : q
      )
    );
  }

  function setCorrectOption(qId: string, oId: string) {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === qId
          ? { ...q, options: q.options.map((o) => ({ ...o, correct: o.id === oId })) }
          : q
      )
    );
  }

  return (
    <>
      <input type="hidden" name="listening_questions" value={JSON.stringify(questions)} readOnly />

      <ConstructorBlock
        n={2}
        title="Інструкція для студента"
        description="Французькою, українською та англійською"
        tone="instruction"
      >
        <InstructionsRichTextField
          name="listening_instructions"
          label="Інструкція для студента"
          initialValue={initialConfig?.instructions ?? ""}
        />

        <InstructionsRichTextField
          name="listening_sub_instructions"
          label="Додаткові інструкції (опційно)"
          initialValue={initialConfig?.subInstructions ?? ""}
          compact
        />

        <InstructionsRichTextField
          name="listening_sub_instructions_en"
          label="Переклад завдання англійською (для англомовного інтерфейсу)"
          initialValue={initialConfig?.subInstructionsEn ?? ""}
          compact
        />
      </ConstructorBlock>

      {pointsVisibilityCheckbox && (
        <ConstructorBlock n={3} title="Бали та підказки" description="Оцінювання" tone="points">
          {pointsVisibilityCheckbox}
        </ConstructorBlock>
      )}

      <ConstructorBlock
        n={4}
        title="Варіанти вправи"
        description="Аудіозапис і питання з варіантами відповідей"
        tone="content"
      >
      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>Аудіо/відео запису</label>
        <input type="hidden" name="listening_audio_url" value={audioUrl} readOnly />
        <div className="flex items-center gap-2">{audio.icons}</div>
        {audio.input}
      </div>

      <div className="flex flex-col gap-3">
        {questions.map((q, qi) => (
          <div key={q.id} className={`${CONSTRUCTOR_ITEM_CARD} p-2`}>
            <div className="flex items-center gap-3">
              <div className={`flex-1 ${FIELD_LABEL_CLASS}`}>Питання {qi + 1}</div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={POINTS_LABEL_CLASS}>Бали</span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={q.points ?? 1}
                  onChange={(e) => updateQuestionPoints(q.id, Number(e.target.value))}
                  title="Бали за це питання"
                  className={POINTS_INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={() => removeQuestion(q.id)}
                  aria-label="Видалити питання"
                  title="Видалити питання"
                  className={ICON_BTN_DANGER_CLASS}
                >
                  <Trash2 size={16} strokeWidth={2.2} />
                </button>
              </div>
            </div>
            <input
              value={q.question}
              onChange={(e) => updateQuestionText(q.id, e.target.value)}
              placeholder="Текст питання"
              className={`${INPUT_BORDER} mt-2 w-full px-2 py-2 text-base font-medium font-content`}
            />
            <div className="mt-2 flex flex-col gap-2">
              <div className={FIELD_LABEL_CLASS}>
                Варіанти
                <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>позначте правильну</span>
              </div>
              {q.options.map((o) => (
                <ListeningOptionRow
                  key={o.id}
                  option={o}
                  questionId={q.id}
                  onSetCorrect={() => setCorrectOption(q.id, o.id)}
                  onUpdateText={(text) => updateOptionText(q.id, o.id, text)}
                  onUpdateImageUrl={(url) => updateOptionImageUrl(q.id, o.id, url)}
                  onRemove={() => removeOption(q.id, o.id)}
                />
              ))}
              <button type="button" onClick={() => addOption(q.id)} className={OPTION_ADD_TILE_CLASS}>
                <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
                Варіант
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={addQuestion}
          className="self-start text-xs text-blue-700 hover:underline dark:text-blue-400"
        >
          + питання
        </button>
      </div>
      </ConstructorBlock>
    </>
  );
});
