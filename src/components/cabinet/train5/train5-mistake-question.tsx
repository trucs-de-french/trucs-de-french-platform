"use client";

// Рендер ОДНОГО kind:"mistake"-питання "Тренування 5 хв" (крок 3) — та
// сама flat-практика "Робота над помилками" (error-review-block.tsx,
// ErrorReviewPractice, рядки ~209-526), звужена на РІВНО один itemId
// (practice.onlyItemIds=[itemId]): той самий props-контракт (taskId,
// повний config, pointsVisible false, hidePoints, practice.failedAttempts),
// плюс два нових необов'язкові поля (refreshAfterCheck:false, onItemChecked
// — use-practice-check.ts/fill-blank.tsx тощо, задача, крок 3), на error
// review вони не впливають (там не передаються). Власний check-кнопка
// кожного компонента лишається — футер train5-play-view.tsx дає лише
// "Далі" (secondary/primary за mistakeAnyChecked).
//
// showWrapperHeader — ТОЙ САМИЙ shouldRenderWrapperHeader, що
// ErrorReviewPractice: fill_blank сам малює TaskPanelHeader (flow="flat"
// тут завжди, той самий OWN_HEADER_ALWAYS_TASK_TYPES-набір), multiple_
// choice/true_false/word_choice — ні, тож тут (а не всередині компонента)
// додається той самий зовнішній TaskPanelHeader, що ErrorReviewPractice
// дає їм у "Роботі над помилками" — без цього три з чотирьох "легких"
// типів лишились би без жодного рядка інструкції в train5.
import { shouldRenderWrapperHeader } from "@/lib/exercises/error-review";
import { DEFAULT_INSTRUCTIONS, DEFAULT_TRANSLATION_EN, taskTranslationLine } from "@/lib/exercises/default-instructions";
import type { TaskTypeKey } from "@/lib/exercises/default-task-labels";
import { EXERCISE_STACK } from "@/lib/spacing";
import { TaskPanelHeader } from "@/components/exercises/task-panel-header";
import { MultipleChoiceExercise } from "@/components/exercises/multiple-choice";
import { FillBlankExercise } from "@/components/exercises/fill-blank";
import { TrueFalseExercise } from "@/components/exercises/true-false";
import { WordChoiceExercise } from "@/components/exercises/word-choice";
import type { MultipleChoicePublic, FillBlankPublic, TrueFalsePublic, WordChoicePublic } from "@/lib/exercises/types";
import type { UiLang } from "@/lib/ui/product-lang";
import type { Train5MistakeCandidate } from "@/lib/cabinet/train5-session";

export function Train5MistakeQuestion({
  lang,
  candidate,
  config,
  onItemChecked,
}: {
  lang: UiLang;
  candidate: Train5MistakeCandidate;
  // Санітизований config (train5-loader.ts: sanitizeConfigForStudent) —
  // undefined лише якщо щось розійшлось між loader і builder (не повинно
  // траплятись: taskConfigs несе рівно ті taskId, що дали бодай один
  // remainingItemId, той самий taskId, що candidate.taskId); рендерим
  // null замість падіння сторінки.
  config: Record<string, unknown> | undefined;
  onItemChecked: (itemId: string, correct: boolean) => void;
}) {
  if (!config) return null;

  const practice = { onlyItemIds: [candidate.itemId], failedAttempts: {}, refreshAfterCheck: false, onItemChecked };
  const exerciseNode = (() => {
    switch (candidate.taskType) {
      case "multiple_choice":
        return (
          <MultipleChoiceExercise
            taskId={candidate.taskId}
            config={config as unknown as MultipleChoicePublic}
            pointsVisible={false}
            hidePoints
            practice={practice}
          />
        );
      case "fill_blank":
        return (
          <FillBlankExercise
            taskId={candidate.taskId}
            config={config as unknown as FillBlankPublic}
            pointsVisible={false}
            hidePoints
            practice={practice}
          />
        );
      case "true_false":
        return (
          <TrueFalseExercise
            taskId={candidate.taskId}
            config={config as unknown as TrueFalsePublic}
            pointsVisible={false}
            hidePoints
            practice={practice}
          />
        );
      case "word_choice":
        return (
          <WordChoiceExercise
            taskId={candidate.taskId}
            config={config as unknown as WordChoicePublic}
            pointsVisible={false}
            hidePoints
            practice={practice}
          />
        );
    }
  })();

  const showWrapperHeader = shouldRenderWrapperHeader(candidate.taskType, "flat");
  if (!showWrapperHeader) return exerciseNode;

  const instructionDefaults = DEFAULT_INSTRUCTIONS[candidate.taskType];
  const configForHeader = config as { instructions?: string; subInstructions?: string; subInstructionsEn?: string };

  return (
    <div className={EXERCISE_STACK}>
      <TaskPanelHeader
        instructionText={configForHeader.instructions ?? instructionDefaults?.instruction}
        subInstructionText={taskTranslationLine(
          { uk: configForHeader.subInstructions, en: configForHeader.subInstructionsEn },
          lang,
          {
            uk: instructionDefaults?.subInstruction ?? "",
            en: DEFAULT_TRANSLATION_EN[candidate.taskType as TaskTypeKey],
          }
        )}
      />
      {exerciseNode}
    </div>
  );
}
