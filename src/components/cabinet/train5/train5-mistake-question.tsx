"use client";

// Рендер ОДНОГО kind:"mistake"-питання "Тренування 5 хв" (крок 3,
// задача-відкат "mistake questions too big for 5 min") — та сама flat-
// практика "Робота над помилками" (error-review-block.tsx,
// ErrorReviewPractice), звужена на РІВНО один itemId
// (practice.onlyItemIds=[itemId]), але тепер ЛИШЕ для двох "слово-
// рівневих" типів (letter_gaps/letter_rearrangement, train5-session.ts)
// — один remainingItemId у них рівно одне слово, на відміну від
// попередньої версії (commit 44a763e, multiple_choice/fill_blank/
// true_false/word_choice), де "один елемент" усе ще означав ціле
// речення/абзац із повним пулом слів навколо, занадто велике для 5-хв
// сесії. Той самий props-контракт, що ErrorReviewPractice (taskId,
// повний config, pointsVisible false, hidePoints, practice.
// failedAttempts), плюс два необов'язкові поля (refreshAfterCheck:false,
// onItemChecked — letter-gaps.tsx/letter-rearrangement.tsx/use-practice-
// check.ts, задача, крок 3), на error review вони не впливають (там не
// передаються). Власна check-кнопка кожного компонента лишається —
// футер train5-play-view.tsx дає лише "Далі" (secondary/primary за
// mistakeAnyChecked).
//
// showWrapperHeader — ТОЙ САМИЙ shouldRenderWrapperHeader, що
// ErrorReviewPractice: letter_gaps/letter_rearrangement — "sceneOnly"
// (OWN_HEADER_SCENE_ONLY_TASK_TYPES, error-review.ts) — власного
// заголовка в НИХ самих немає, коли немає plaqueText (isSceneMode
// false, завжди так у train5), тож повертає true для flow="flat" (тут
// завжди) — той самий зовнішній TaskPanelHeader, що ErrorReviewPractice
// дає їм у "Роботі над помилками", додається тут.
import { shouldRenderWrapperHeader } from "@/lib/exercises/error-review";
import { DEFAULT_INSTRUCTIONS, DEFAULT_TRANSLATION_EN, taskTranslationLine } from "@/lib/exercises/default-instructions";
import type { TaskTypeKey } from "@/lib/exercises/default-task-labels";
import { taskVariantLabel } from "@/lib/exercises/task-type-meta";
import { EXERCISE_STACK } from "@/lib/spacing";
import { TaskPanelHeader } from "@/components/exercises/task-panel-header";
import { LetterGapsExercise } from "@/components/exercises/letter-gaps";
import { LetterRearrangementExercise } from "@/components/exercises/letter-rearrangement";
import type { LetterGapsPublic, LetterRearrangementPublic } from "@/lib/exercises/types";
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
  const exerciseNode =
    candidate.taskType === "letter_gaps" ? (
      <LetterGapsExercise
        taskId={candidate.taskId}
        config={config as unknown as LetterGapsPublic}
        pointsVisible={false}
        hidePoints
        practice={practice}
      />
    ) : (
      <LetterRearrangementExercise
        taskId={candidate.taskId}
        config={config as unknown as LetterRearrangementPublic}
        pointsVisible={false}
        hidePoints
        practice={practice}
      />
    );

  const showWrapperHeader = shouldRenderWrapperHeader(candidate.taskType, "flat");
  const instructionDefaults = DEFAULT_INSTRUCTIONS[candidate.taskType];
  const configForHeader = config as { instructions?: string; subInstructions?: string; subInstructionsEn?: string };

  // Той самий .train-type-chip/.train-card.train-play-card, що
  // TrainWordQuestionCard (train-question-block.tsx) — задача, п.5:
  // одна компактна картка-питання, та сама ширина/відступи, що слова-
  // картки "Тренувати мої слова", замість повнорозмірної обгортки
  // вправи. pointsVisible:false/hidePoints вище вже ховають бали/пілюлі
  // самого компонента — цей рівень лише додає чип типу й card-рамку.
  return (
    <>
      <span className="train-type-chip">{taskVariantLabel(candidate.taskType, config)}</span>
      <div className="train-card train-play-card">
        {showWrapperHeader ? (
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
        ) : (
          exerciseNode
        )}
      </div>
    </>
  );
}
