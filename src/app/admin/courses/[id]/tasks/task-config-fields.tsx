"use client";

import { useRef, useState, type RefObject } from "react";
import { Sparkles, AlertTriangle, Trash2 } from "lucide-react";
import { ICON_BTN_DANGER_CLASS } from "../icon-button-style";
import { summarizeCriteriaForTeacher, type DelfLevel } from "@/lib/delf/evaluation-grids";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS } from "@/lib/delf/exam-structure";
import type {
  MultipleChoiceConfig,
  WordChoiceConfig,
  WordSearchConfig,
  TrueFalseConfig,
  MatchingConfig,
  ListeningConfig,
  ReorderConfig,
  DragDropConfig,
  SortColumnsConfig,
  FlipCardsConfig,
  VocabQuizConfig,
  OpenAnswerConfig,
  CalloutConfig,
  PhoneticsConfig,
  TableFillConfig,
  ImageMatchConfig,
  CheckboxGridConfig,
  ChronologicalOrderConfig,
  LetterGapsConfig,
  LetterRearrangementConfig,
  CrosswordConfig,
  KaraokeConfig,
} from "@/lib/exercises/types";
import type { VocabItem } from "@/lib/vocab";
import { LinkCard } from "@/components/link-card";
import { LINK_TASK_ICON_OPTIONS, resolveLinkTaskIcon, linkTaskDefaultSubtitle } from "@/lib/link-task-icon";
import type { EssayFormulaireConfig } from "@/lib/exercises/types";
import { MultipleChoiceFields } from "./multiple-choice-fields";
import { WordChoiceFields } from "./word-choice-fields";
import { WordSearchFields } from "./word-search-fields";
import { EssayFormulaireFields } from "./essay-formulaire-fields";
import { TrueFalseFields } from "./true-false-fields";
import { MatchingFields } from "./matching-fields";
import { ListeningFields } from "./listening-fields";
import { ReorderFields } from "./reorder-fields";
import { DragDropFields } from "./drag-drop-fields";
import { SortColumnsFields } from "./sort-columns-fields";
import { FlipCardsFields } from "./flip-cards-fields";
import { VocabQuizFields } from "./vocab-quiz-fields";
import { OpenAnswerFields } from "./open-answer-fields";
import { CalloutFields } from "./callout-fields";
import { PhoneticsFields } from "./phonetics-fields";
import { TableFillFields } from "./table-fill-fields";
import { ImageMatchFields } from "./image-match-fields";
import { CheckboxGridFields } from "./checkbox-grid-fields";
import { ChronologicalOrderFields } from "./chronological-order-fields";
import { LetterGapsFields } from "./letter-gaps-fields";
import { LetterRearrangementFields } from "./letter-rearrangement-fields";
import { CrosswordFields } from "./crossword-fields";
import { KaraokeFields } from "./karaoke-fields";
import { ImportVocabPanel } from "./import-vocab-panel";
import { TaskTypeCombobox } from "./task-type-combobox";
import { InstructionsRichTextField } from "./instructions-rich-text-field";
import { HintLegendField } from "./hint-legend-field";
import type { ImportableFieldsHandle } from "./importable-fields";
import type { TypeSwitchHandle } from "./type-switch-handle";
import { getTypeTransform, type LinkEmbedFields } from "./type-compatibility";
import {
  CATEGORY_LABELS,
  getTaskTypeCategory,
  TASK_TYPE_LABELS,
  TASK_TYPES_WITH_VISIBLE_TITLE,
} from "@/lib/exercises/task-type-meta";
import { generateTaskTitle } from "@/lib/exercises/task-title";
import { buildTaskConfig } from "@/lib/exercises/task-config-builder";
import { validateTaskConfig, type ConfigProblem } from "@/lib/exercises/task-validation";
import {
  DEFAULT_INSTRUCTIONS,
  DEFAULT_TRANSLATION_EN,
  WORD_CHOICE_DEFAULT_INSTRUCTIONS,
  WORD_CHOICE_TRANSLATION_EN,
  FILL_BLANK_WORD_BANK_SUBINSTRUCTION,
  type InstructionDefault,
} from "@/lib/exercises/default-instructions";
import { TaskTypeIconBadge } from "@/lib/exercises/task-type-icon-badge";
import { isPointsSupportedTaskType } from "@/lib/exercises/gradable-types";
import { FileOrLinkField } from "@/components/file-or-link-field";
import { FileUpload } from "@/components/file-upload";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT, HINT_TEXT } from "@/lib/typography-styles";
import { FIELD_LABEL_CLASS, FIELD_HELPER_CLASS, FIELD_HELPER_CODE_CLASS } from "../gold-field-styles";
import { CONTENT_FIELD_HINT_CLASS } from "../scenes/[sceneId]/scene-edit-styles";
import { getDefaultTaskName, type TaskTypeKey } from "@/lib/exercises/default-task-labels";
import { ConstructorBlock, ConstructorInnerPanel } from "./constructor-block";

// vocab_quiz виключений навмисно — має власний, архітектурно правильніший
// механізм вибору цілих сцен-джерел (VocabQuizFields), а не окремих слів.
const IMPORT_ENABLED_TYPES = [
  "matching",
  "flip_cards",
  "drag_drop",
  "sort_columns",
  "reorder",
  "table_fill",
  "image_match",
  "checkbox_grid",
  "chronological_order",
  "letter_gaps",
  "letter_rearrangement",
  "word_search",
  "crossword",
];

// Типи, де ціль імпорту очікує ПАРУ word+translation разом (не просто
// плаский список слів) — ImportVocabPanel дозволяє позначити фр/укр
// незалежно лише для цих трьох.
const PAIR_TYPES = ["matching", "table_fill", "flip_cards"];

// Типи, де в конфігурації ЕЛЕМЕНТА взагалі немає поля під переклад/підказку
// (на відміну від letter_gaps/letter_rearrangement — hintText, і word_search/
// crossword — translation/clue) — колонці "Переклад" в ImportVocabPanel
// нічого записувати, тож ховаємо її зовсім, щоб позначена галочка не
// створювала враження, ніби переклад кудись збережеться.
const NO_TRANSLATION_TYPES = [
  "drag_drop",
  "sort_columns",
  "reorder",
  "checkbox_grid",
  "chronological_order",
  "image_match",
];

// Префікс імені form-поля instructions/sub_instructions на кожен тип — той
// самий `name=` рядок, що й на InstructionsRichTextField усередині
// відповідного *-fields.tsx (чи прямо тут, для fill_blank). Типи, чия
// конфігурація не має цих двох полів узагалі (essay_check — має prompt/
// criteria замість generic-інструкції; vocab_quiz/callout/embed/link/
// error_correction/game/ai_examiner — своя форма чи немає форми взагалі),
// у мапі відсутні НАВМИСНО: без запису тут дефолт-автозаповнення (п.2) і
// перенесення при зміні типу просто не застосовуються до них, той самий
// список, що "без автоматичних інструкцій" у default-instructions.ts.
const INSTRUCTION_FIELD_PREFIX: Partial<Record<string, string>> = {
  fill_blank: "fill_blank",
  letter_gaps: "letter_gaps",
  letter_rearrangement: "letter_rearrangement",
  multiple_choice: "mc",
  word_choice: "word_choice",
  word_search: "word_search",
  crossword: "crossword",
  true_false: "tf",
  matching: "matching",
  listening: "listening",
  reorder: "reorder",
  drag_drop: "drag_drop",
  sort_columns: "sort_columns",
  flip_cards: "flip_cards",
  phonetics: "phonetics",
  open_answer: "open_answer",
  table_fill: "table_fill",
  image_match: "image_match",
  checkbox_grid: "checkbox_grid",
  chronological_order: "chronological_order",
  karaoke: "karaoke",
};

// Дефолт для типу — word_choice єдиний залежить ще й від режиму (окрема
// мапа WORD_CHOICE_DEFAULT_INSTRUCTIONS, default-instructions.ts). null —
// тип без цих полів узагалі (INSTRUCTION_FIELD_PREFIX не має запису).
function defaultInstructionsFor(
  targetType: string,
  wordChoiceMode: "select" | "cross_out"
): (InstructionDefault & { subInstructionEn?: string }) | null {
  if (!INSTRUCTION_FIELD_PREFIX[targetType]) return null;
  if (targetType === "word_choice") {
    return {
      ...WORD_CHOICE_DEFAULT_INSTRUCTIONS[wordChoiceMode],
      subInstructionEn: WORD_CHOICE_TRANSLATION_EN[wordChoiceMode],
    };
  }
  const def = DEFAULT_INSTRUCTIONS[targetType];
  return def ? { ...def, subInstructionEn: DEFAULT_TRANSLATION_EN[targetType as TaskTypeKey] } : null;
}

// fill_blank subInstruction має ДВА дефолти залежно від того, чи вправа
// матиме банк слів (default-instructions.ts) — на відміну від word_choice,
// це не окрема мапа в тому файлі (вирішується тут, лише для живого
// перемикання в конструкторі; студентський fill-blank.tsx рахує те саме
// незалежно, за config.wordBank).
function fillBlankSubInstructionFor(hasWordBank: boolean): string {
  return hasWordBank ? FILL_BLANK_WORD_BANK_SUBINSTRUCTION : DEFAULT_INSTRUCTIONS.fill_blank.subInstruction;
}

// TipTap (InstructionsRichTextField) завжди огортає вміст у <p>, щойно
// onUpdate хоч раз спрацював (навіть без реальної зміни тексту) — порівняння
// з "голим" дефолтом (без тегів) інакше не впізнало б уже раз відкритий і
// закритий без правок редактор. Знімає РІВНО один зовнішній <p>...</p>, не
// рекурсивно — підзаголовок завжди один абзац.
function unwrapSingleParagraph(html: string): string {
  const m = html.match(/^<p>([\s\S]*)<\/p>$/);
  return m ? m[1] : html;
}

// "game" свідомо ВІДСУТНІЙ тут — нові ігри цього типу більше не створюються
// (тип замінений на embed із можливістю вставити .html-гру), але вже наявні
// 3 задачі з type="game" і далі мусять відкриватись/редагуватись — див.
// typeOptions нижче, де запис повертається в список лише для them.
// Дефолтний тип нової задачі — явно, а не TYPE_OPTIONS[0] (той порядок
// тепер лише "порядок оголошення", реальний порядок у комбоксі задає
// TASK_TYPE_GROUPS/TaskTypeCombobox; був би випадковим, якби й далі залежав
// від позиції в цьому масиві). Лишила поточний фактичний дефолт (open_answer,
// раніше — перший елемент TYPE_OPTIONS), не змінюючи звичну поведінку.
const DEFAULT_TASK_TYPE = "open_answer";

// Порядок оголошення тут ні на що вже не впливає (реальний порядок у
// комбоксі задає TASK_TYPE_GROUPS/TaskTypeCombobox) — лишається лише як
// перелік доступних для вибору значень; label береться з TASK_TYPE_LABELS
// (task-type-meta.ts), єдиного джерела, спільного з generateTaskTitle.
const TYPE_OPTION_VALUES = [
  "open_answer",
  "essay_check",
  "listening",
  "error_correction",
  "vocab_quiz",
  "embed",
  "link",
  "fill_blank",
  "letter_gaps",
  "letter_rearrangement",
  "multiple_choice",
  "word_choice",
  "word_search",
  "crossword",
  "true_false",
  "matching",
  "reorder",
  "drag_drop",
  "sort_columns",
  "flip_cards",
  "callout",
  "phonetics",
  "table_fill",
  "image_match",
  "checkbox_grid",
  "chronological_order",
  "karaoke",
];
const TYPE_OPTIONS = TYPE_OPTION_VALUES.map((value) => ({ value, label: TASK_TYPE_LABELS[value] }));

type Props = {
  initialTitle?: string;
  initialType?: string;
  initialConfig?: Record<string, unknown>;
  initialGame?: { provider?: string; embed_url?: string | null; game_type?: string | null };
  initialImageUrl?: string | null;
  initialAudioUrl?: string | null;
  scenes?: { id: string; title: string }[];
  sceneVocab?: VocabItem[];
  /** Тип батьківського продукту — коли 'delf', показуємо секцію/номер тесту DELF. */
  productType?: string;
  initialDelfSection?: string | null;
  initialDelfTestNumber?: number | null;
  /** "test" / "examen_blanc" / "trial" — задає сторінка-викликач за тим,
   * звідки прийшли (tests/new?kind=examen_blanc чи ?kind=trial тощо), не
   * редагується тут напряму. Дефолт "test". */
  initialDelfKind?: string | null;
  /**
   * Задача вбудована в матеріал (нова чи вже існуюча) — ховає секцію/номер
   * тесту DELF (вправа не належить конкретному CO/CE/PE/PO тесту).
   */
  materialId?: string | null;
  /**
   * Задача вбудована в блок (task_groups) — так само ховає секцію/номер
   * тесту DELF, той самий принцип, що materialId (успадковує їх від блоку,
   * не задає власних).
   */
  taskGroupId?: string | null;
  /** Пілот системи балів — лише для типів із POINTS_SUPPORTED_TASK_TYPES. */
  initialPointsVisible?: boolean;
};

export function TaskConfigFields({
  initialTitle,
  initialType,
  initialConfig,
  initialGame,
  initialImageUrl,
  initialAudioUrl,
  scenes,
  sceneVocab,
  productType,
  initialDelfSection,
  initialDelfTestNumber,
  initialDelfKind,
  materialId,
  taskGroupId,
  initialPointsVisible,
}: Props) {
  const delfKind =
    initialDelfKind === "examen_blanc" ? "examen_blanc" : initialDelfKind === "trial" ? "trial" : "test";
  const [type, setType] = useState(initialType ?? DEFAULT_TASK_TYPE);
  // "game" прибрано з TYPE_OPTIONS (нові ігри цього типу більше не
  // створюються), але вже наявну задачу з type="game" мусимо і далі
  // показувати коректно вибраною в комбобоксі (не "Оберіть тип") — додаємо
  // пункт назад лише для цього єдиного випадку.
  const typeOptions =
    initialType === "game" ? [{ value: "game", label: TASK_TYPE_LABELS.game }, ...TYPE_OPTIONS] : TYPE_OPTIONS;

  // Той самий критерій "справді нова задача", що й instructionsSeed нижче —
  // лише для нього дефолт чекбокса "Дозволити підказки" у SortColumnsFields
  // увімкнений; наявну задачу (навіть без цього поля) не чіпаємо.
  const isNewTask = !initialConfig && !initialType;

  // Автозаповнення інструкцій (instruction FR + subInstruction UA) дефолтом
  // типу — instructionsSeed підставляється замість initialConfig.instructions/
  // subInstructions ЛИШЕ для типу, у який щойно перемкнулись (forType), той
  // самий принцип, що pendingSeed нижче (structural-переноси). Початкове
  // значення — ЛИШЕ для справді НОВОЇ задачі (немає ні initialConfig, ні
  // initialType): існуючу задачу при відкритті на редагування не чіпаємо,
  // навіть якщо instructions порожнє (п.4) — дефолт з'являється лише як
  // результат ЖИВОЇ дії в цій сесії (зміна типу/режиму), не сам по собі при
  // завантаженні сторінки.
  const [instructionsSeed, setInstructionsSeed] = useState<{
    forType: string;
    instruction: string;
    subInstruction: string;
    subInstructionEn: string;
  } | null>(() => {
    if (initialConfig || initialType) return null;
    const def = defaultInstructionsFor(DEFAULT_TASK_TYPE, "select");
    return def
      ? {
          forType: DEFAULT_TASK_TYPE,
          instruction: def.instruction,
          subInstruction: def.subInstruction,
          subInstructionEn: def.subInstructionEn ?? "",
        }
      : null;
  });

  // Конфіг для конкретного XFields — pendingSeed (structural-перенос при
  // сумісній парі типів) АБО initialConfig, з накладеним зверху
  // instructionsSeed (якщо він саме для targetType) — єдина точка, звідки
  // всі ~20 підкомпонентів типів читають свій initialConfig.instructions/
  // subInstructions.
  function configForType(targetType: string): Record<string, unknown> {
    const base = ((pendingSeed?.forType === targetType ? pendingSeed.config : initialConfig) ?? {}) as Record<
      string,
      unknown
    >;
    const withInstructionsSeed =
      instructionsSeed?.forType === targetType
        ? {
            ...base,
            instructions: instructionsSeed.instruction,
            subInstructions: instructionsSeed.subInstruction,
            subInstructionsEn: instructionsSeed.subInstructionEn,
          }
        : base;
    // Override — ЗАВЖДИ останній (вище за instructionsSeed), бо
    // відображає подію, що сталась ПІЗНІШЕ за будь-яке перемикання типу:
    // додавання/прибирання слова з банку вже ПІСЛЯ того, як тип fill_blank
    // був обраний (і, можливо, instructionsSeed для нього вже встановлено).
    if (targetType === "fill_blank" && fillBlankSubInstructionOverride) {
      return { ...withInstructionsSeed, subInstructions: fillBlankSubInstructionOverride.value };
    }
    return withInstructionsSeed;
  }

  // Поле "Назва" живе тут (не в батьківській сторінці), бо лише тут відомий
  // type — потрібен і для авто-плейсхолдера (яка автоназва вийшла б), і щоб
  // сховати сам плейсхолдер/кнопку "Згенерувати" для типів, чия назва видна
  // студенту (TASK_TYPES_WITH_VISIBLE_TITLE — там назва лишається
  // обов'язковим полем без автогенерації, як і раніше).
  const titleInputRef = useRef<HTMLInputElement>(null);
  // display:contents — обгортка потрібна лише як DOM-вузол для делегованого
  // onChange/onInput (рахує ЖИВИЙ прев'ю автоназви, поки вчителька заповнює
  // конкретний тип), сама по собі в розкладку не втручається.
  const rootRef = useRef<HTMLDivElement>(null);
  const [previewTitle, setPreviewTitle] = useState(() =>
    generateTaskTitle(initialType ?? DEFAULT_TASK_TYPE, initialConfig ?? {})
  );
  // Список неповних елементів вправи — рахується з тієї самої ЖИВОЇ
  // FormData, що й previewTitle нижче (одна rAF-затримка на обидва),
  // показується жовтою панеллю над полями вправи. Ніколи не блокує
  // збереження тут — лише підтвердження при сабміті (SaveForm/
  // TaskCreateForm, validateBeforeSubmit="task-config").
  const [problems, setProblems] = useState<ConfigProblem[]>(() =>
    validateTaskConfig(initialType ?? DEFAULT_TASK_TYPE, initialConfig ?? {})
  );

  // rAF, не одразу — дочекатись, поки React застосує onChange дочірнього
  // поля (те, що й спричинило подію) і синхронізує його прихований
  // JSON-інпут з новим станом, перш ніж читати FormData цієї форми;
  // синхронне читання в тому самому обробнику бачило б ще СТАРЕ значення
  // (React застосовує стан після завершення поточного обробника).
  function scheduleTitlePreviewUpdate(currentType: string) {
    requestAnimationFrame(() => {
      const form = rootRef.current?.closest("form");
      if (!form) return;
      const formData = new FormData(form);
      const liveConfig = buildTaskConfig(currentType, formData);
      setPreviewTitle(generateTaskTitle(currentType, liveConfig));
      setProblems(validateTaskConfig(currentType, liveConfig));
      if (currentType === "link") {
        setLinkPreview({
          title: (formData.get("title") as string) || "",
          config: liveConfig as LinkEmbedFields,
        });
      }
    });
  }

  // Прев'ю картки LinkCard для типу "link" — та сама liveConfig, що вище
  // (одна rAF-затримка на previewTitle/problems/прев'ю картки разом),
  // оновлюється на кожну зміну в формі через делеговані onChange/onInput.
  const [linkPreview, setLinkPreview] = useState<{ title: string; config: LinkEmbedFields } | null>(
    () =>
      (initialType ?? DEFAULT_TASK_TYPE) === "link"
        ? { title: initialTitle ?? "", config: (initialConfig ?? {}) as LinkEmbedFields }
        : null
  );
  // Контрольований чекбокс, синхронізований з пропом від сервера
  // (points_visible оновлюється через revalidatePath в updateTask) — не
  // через useEffect (react-hooks/set-state-in-effect), а через "adjust
  // state during render" (react.dev/learn/you-might-not-need-an-effect).
  // SaveForm сабмітить через onSubmit (не <form action>), тож React 19 тут
  // ніколи не викликає нативний form.reset() — жодного reset-listener на
  // цьому чи будь-якому іншому полі форми не потрібно.
  const [pointsVisible, setPointsVisible] = useState(initialPointsVisible ?? isNewTask);
  const [prevInitialPointsVisible, setPrevInitialPointsVisible] = useState(initialPointsVisible);
  if (initialPointsVisible !== prevInitialPointsVisible) {
    setPrevInitialPointsVisible(initialPointsVisible);
    setPointsVisible(initialPointsVisible ?? false);
  }
  // Опційний банк слів-підказок для fill_blank — суто довідковий UI,
  // жодного зв'язку з gradeFillBlank. Порожній за замовчуванням (не
  // "[""]") — банк не показується студенту взагалі, поки вчитель не додав
  // хоч одне слово.
  const [fillBlankWordBank, setFillBlankWordBank] = useState<string[]>(
    (initialConfig?.wordBank as string[] | undefined) ?? []
  );
  // Живе перемикання дефолту subInstruction, коли банк слів увімкнули/
  // вимкнули (addFillBlankWord/removeFillBlankWord нижче), а текст у полі
  // все ще дорівнює одному з двох дефолтів (не редагований вручну) —
  // InstructionsRichTextField не підхоплює новий initialValue сам (той
  // самий принцип, що pendingSeed/instructionsSeed для зміни типу), тож
  // ремонтуємо його через key. version — лише щоб key міняв значення й
  // гарантовано перемонтовував навіть якщо value випадково збігся з
  // попереднім (теоретично неможливо тут, але дешевше, ніж думати, чи
  // можливо).
  const [fillBlankSubInstructionOverride, setFillBlankSubInstructionOverride] = useState<{
    version: number;
    value: string;
  } | null>(null);
  // essay_check за визначенням завжди PE — розумний дефолт, який лишається
  // редагованим.
  const [delfSection, setDelfSection] = useState(
    initialDelfSection ?? (initialType === "essay_check" || initialType === "ai_examiner" ? "PE" : "")
  );
  const [delfTestNumber, setDelfTestNumber] = useState(
    initialDelfTestNumber ? String(initialDelfTestNumber) : ""
  );
  // Єдине місце, де в конструкторі визначається "ця задача належить
  // DELF-тесту" — звідси прокидається в *-fields.tsx для приховування
  // "Підказки зменшують бали" (задача підказок, п.6): DELF-тести самі не
  // мають підказок узагалі. delfSection/delfTestNumber тут коректні і для
  // прямої DELF-задачі (обирається вище), і для задачі-члена блоку
  // (initialDelfSection/initialDelfTestNumber підставляються сторінкою-
  // викликачем із самої групи — new/page.tsx, [taskId]/page.tsx).
  const isDelfTask = Boolean(delfSection) && Boolean(delfTestNumber);
  const [essayLevel, setEssayLevel] = useState((initialConfig?.level as string) ?? "B1");
  const [essayExerciseNumber, setEssayExerciseNumber] = useState(
    initialConfig?.exerciseNumber ? String(initialConfig.exerciseNumber) : ""
  );
  const initialCriteria = (initialConfig?.criteria as string) ?? "";
  const [criteria, setCriteria] = useState(() => {
    if (initialCriteria) return initialCriteria;
    // Нове завдання (нічого не збережено) — одразу підставляємо шаблон для
    // вже обраного дефолтного рівня, якщо він не формуляр/неоднозначний.
    if (essayLevel === "A1" && essayExerciseNumber === "1") return "";
    if (essayLevel === "A2" && essayExerciseNumber === "") return "";
    const exerciseNumber = essayExerciseNumber ? (Number(essayExerciseNumber) as 1 | 2) : undefined;
    return summarizeCriteriaForTeacher(essayLevel as DelfLevel, exerciseNumber);
  });
  // true, якщо збережений текст НЕ збігається з шаблоном для поточного
  // рівня/вправи — захищає вже існуючі essay_check-завдання зі своїм
  // текстом критеріїв від мовчазного перезапису (без потреби в міграції:
  // якщо текст ніколи не був автопідставленим шаблоном, він завжди
  // вважається "кастомним").
  const [criteriaDirty, setCriteriaDirty] = useState(() => {
    if (!initialCriteria) return false;
    const exerciseNumber = essayExerciseNumber ? (Number(essayExerciseNumber) as 1 | 2) : undefined;
    return initialCriteria !== summarizeCriteriaForTeacher(essayLevel as DelfLevel, exerciseNumber);
  });
  // A2 з ще не обраною вправою — шаблон неоднозначний (Ex.1 і Ex.2 мають
  // різні дескриптори "Réalisation de la tâche"), тож чекаємо на вибір.
  const criteriaTemplateAmbiguous = essayLevel === "A2" && essayExerciseNumber === "";

  // Викликається з onChange селекторів рівня/вправи (не з ефекту — та сама
  // подія, що й міняє essayLevel/essayExerciseNumber), щоб не чіпати
  // криитерії, які вчитель уже відредагував вручну (criteriaDirty).
  function maybeAutofillCriteria(level: string, exerciseNumberStr: string) {
    if (level === "A1" && exerciseNumberStr === "1") return; // формуляр, поля критеріїв нема
    if (level === "A2" && exerciseNumberStr === "") return; // неоднозначно, чекаємо на вибір вправи
    if (criteriaDirty) return;
    const exerciseNumber = exerciseNumberStr ? (Number(exerciseNumberStr) as 1 | 2) : undefined;
    setCriteria(summarizeCriteriaForTeacher(level as DelfLevel, exerciseNumber));
  }

  function applyCriteriaTemplate() {
    const exerciseNumber = essayExerciseNumber ? (Number(essayExerciseNumber) as 1 | 2) : undefined;
    setCriteria(summarizeCriteriaForTeacher(essayLevel as DelfLevel, exerciseNumber));
    setCriteriaDirty(false);
  }

  // Перемикає дефолт subInstruction на протилежний, ЛИШЕ якщо живий текст у
  // полі зараз порожній або дорівнює (після знятого <p>) одному з двох
  // дефолтів — власний текст вчительки (що б вона туди не написала) не
  // чіпаємо. toHasWordBank — стан банку ПІСЛЯ зміни, що викликала перемикання.
  function maybeSwitchFillBlankSubInstruction(toHasWordBank: boolean) {
    const live = readLiveInstructionsFor("fill_blank")?.subInstruction ?? "";
    const current = unwrapSingleParagraph(live).trim();
    if (
      current !== "" &&
      current !== DEFAULT_INSTRUCTIONS.fill_blank.subInstruction &&
      current !== FILL_BLANK_WORD_BANK_SUBINSTRUCTION
    ) {
      return;
    }
    setFillBlankSubInstructionOverride((prev) => ({
      version: (prev?.version ?? 0) + 1,
      value: fillBlankSubInstructionFor(toHasWordBank),
    }));
  }

  function addFillBlankWord() {
    if (fillBlankWordBank.length === 0) maybeSwitchFillBlankSubInstruction(true);
    setFillBlankWordBank((prev) => [...prev, ""]);
  }

  function removeFillBlankWord(i: number) {
    if (fillBlankWordBank.length === 1) maybeSwitchFillBlankSubInstruction(false);
    setFillBlankWordBank((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateFillBlankWord(i: number, value: string) {
    setFillBlankWordBank((prev) => prev.map((w, idx) => (idx === i ? value : w)));
  }
  // Лише ОДНА з форм нижче реально змонтована одночасно (залежно від type),
  // тож один спільний ref завжди вказує саме на активну. getValue —
  // опційний (Partial), бо не всі типи, що ділять цей ref, задіяні в
  // переносі даних при зміні типу (лише ті, що мають пару в
  // type-compatibility.ts: reorder, sort_columns, matching, table_fill,
  // drag_drop, flip_cards — image_match лишається без пари).
  const importRef = useRef<ImportableFieldsHandle & Partial<TypeSwitchHandle<unknown>>>(null);
  // Окремий ref для типів без імпорту лексики, задіяних у переносі даних
  // при зміні типу (multiple_choice, listening, chronological_order,
  // checkbox_grid, phonetics) — той самий принцип поділу ОДНОГО ref між
  // кількома взаємовиключними типами, що вже importRef.
  const typeSwitchRef = useRef<TypeSwitchHandle<unknown>>(null);
  // link/embed/fill_blank — неконтрольовані поля прямо в цьому файлі (не
  // окремий *-fields.tsx компонент), тож для переносу даних при зміні типу
  // читаємо їх напряму з DOM через звичайні DOM-ref-и, а не через getValue().
  // fill_blank_word_bank — виняток: це вже стан батька (fillBlankWordBank),
  // ref для нього не потрібен.
  const linkUrlRef = useRef<HTMLInputElement>(null);
  const linkLabelRef = useRef<HTMLInputElement>(null);
  const linkPlatformRef = useRef<HTMLSelectElement>(null);
  const linkDownloadRef = useRef<HTMLInputElement>(null);
  const linkDescriptionRef = useRef<HTMLInputElement>(null);
  const linkIconRef = useRef<HTMLSelectElement>(null);
  const embedUrlRef = useRef<HTMLInputElement>(null);
  const embedHeightRef = useRef<HTMLInputElement>(null);
  const fillBlankTemplateRef = useRef<HTMLTextAreaElement>(null);
  const fillBlankPointsRef = useRef<HTMLInputElement>(null);

  // Перенос сумісних даних при зміні типу (усі 7 пар — див.
  // type-compatibility.ts) — pendingSeed підставляється замість initialConfig
  // ЛИШЕ для типу, у який щойно перемкнулись (forType), і лише один раз:
  // наступна зміна типу або перезаписує його заново, або скидає в null,
  // якщо пари нема — жодного "залипання" застарілого seed між кількома
  // перемиканнями.
  const [pendingSeed, setPendingSeed] = useState<{ forType: string; config: Record<string, unknown> } | null>(
    null
  );
  const [transferWarning, setTransferWarning] = useState<string | null>(null);

  function getCurrentValueForTransform(): unknown {
    if (
      type === "reorder" ||
      type === "sort_columns" ||
      type === "matching" ||
      type === "table_fill" ||
      type === "drag_drop" ||
      type === "flip_cards" ||
      type === "checkbox_grid" ||
      type === "chronological_order"
    ) {
      return importRef.current?.getValue?.();
    }
    if (
      type === "multiple_choice" ||
      type === "listening" ||
      type === "phonetics"
    ) {
      return typeSwitchRef.current?.getValue?.();
    }
    if (type === "link") {
      const value: LinkEmbedFields = {
        url: linkUrlRef.current?.value,
        label: linkLabelRef.current?.value,
        platform: linkPlatformRef.current?.value,
        download: linkDownloadRef.current?.checked,
        description: linkDescriptionRef.current?.value,
        icon: linkIconRef.current?.value,
      };
      return value;
    }
    if (type === "embed") {
      const value: LinkEmbedFields = {
        url: embedUrlRef.current?.value,
        height: embedHeightRef.current?.value ? Number(embedHeightRef.current.value) : undefined,
      };
      return value;
    }
    if (type === "fill_blank") {
      return {
        template: fillBlankTemplateRef.current?.value ?? "",
        points: fillBlankPointsRef.current?.value ? Number(fillBlankPointsRef.current.value) : undefined,
        wordBank: fillBlankWordBank,
      };
    }
    return undefined;
  }

  // Живе значення instructions/subInstructions поточного (ще ДО зміни) типу
  // — читається напряму з DOM (прихований input, куди InstructionsRichTextField
  // пише через onUpdate), бо React-стан цих полів живе ВСЕРЕДИНІ дочірнього
  // *Fields-компонента, недоступний тут напряму. null — тип без цих полів
  // узагалі (INSTRUCTION_FIELD_PREFIX).
  function readLiveInstructionsFor(
    t: string
  ): { instruction: string; subInstruction: string; subInstructionEn: string } | null {
    const prefix = INSTRUCTION_FIELD_PREFIX[t];
    if (!prefix) return null;
    const form = rootRef.current?.closest("form");
    if (!form) return null;
    const instrEl = form.elements.namedItem(`${prefix}_instructions`) as HTMLInputElement | null;
    const subEl = form.elements.namedItem(`${prefix}_sub_instructions`) as HTMLInputElement | null;
    const subEnEl = form.elements.namedItem(`${prefix}_sub_instructions_en`) as HTMLInputElement | null;
    return {
      instruction: instrEl?.value ?? "",
      subInstruction: subEl?.value ?? "",
      subInstructionEn: subEnEl?.value ?? "",
    };
  }

  // word_choice_mode — звичайний <select>, не прихований input, але той
  // самий принцип читання напряму з DOM (mode — внутрішній стан WordChoiceFields).
  function readCurrentWordChoiceMode(): "select" | "cross_out" {
    const form = rootRef.current?.closest("form");
    const el = form?.elements.namedItem("word_choice_mode") as HTMLSelectElement | null;
    return el?.value === "cross_out" ? "cross_out" : "select";
  }

  function handleTypeChange(newType: string) {
    const transform = getTypeTransform(type, newType);
    const currentValue = transform ? getCurrentValueForTransform() : undefined;
    // Банк слів НОВОГО fill_blank — з результату трансформації (напр.
    // drag_drop -> fill_blank: type-compatibility.ts переносить bank
    // РЕАЛЬНИМ банком), а якщо трансформації не було (перемикання з
    // типу без пари) — поточний fillBlankWordBank, той самий стан, що й
    // так лишається між перемиканнями типу (нічого тут не змінюється).
    let newFillBlankWordBank = fillBlankWordBank;
    if (transform && currentValue !== undefined) {
      const result = transform(currentValue as never);
      const config = result.config as Record<string, unknown>;
      setPendingSeed({ forType: newType, config });
      setTransferWarning(result.warning ?? null);
      // fillBlankWordBank — стан САМОГО цього батьківського компонента (не
      // дочірнього, що перемонтовується), тож на відміну від template/points
      // (неконтрольовані defaultValue, підхоплюють pendingSeed автоматично
      // при перемонтуванні fill_blank-блоку) його потрібно оновити явно.
      if (newType === "fill_blank" && Array.isArray(config.wordBank)) {
        newFillBlankWordBank = config.wordBank as string[];
        setFillBlankWordBank(newFillBlankWordBank);
      }
    } else {
      setPendingSeed(null);
      setTransferWarning(null);
    }
    // Нова подія (зміна типу) скасовує попереднє живе перемикання — інакше
    // застарілий override (з попередньої сесії редагування fill_blank)
    // міг би перебити щойно обчислений нижче instructionsSeed.
    setFillBlankSubInstructionOverride(null);

    // Автозаповнення інструкцій дефолтом НОВОГО типу — лише якщо поле (FR
    // instruction чи UA subInstruction, НЕЗАЛЕЖНО одне від одного) ще НЕ
    // редагували вручну: дорівнює дефолту СТАРОГО типу (звідки щойно
    // перемкнулись) або порожнє. Якщо редагували — переносимо ЖИВИЙ
    // введений текст у новий тип (не втрачаємо, не перезаписуємо дефолтом),
    // той самий принцип "не чіпати", що й для структурних pendingSeed-полів
    // вище, лише на рівні кожного з двох полів окремо.
    // newType word_choice завжди монтується зі свіжим mode="select" (немає
    // жодного type-compatibility transform, що переносив би mode) — дефолт
    // рахуємо саме для нього, не для поточного mode СТАРОГО типу.
    const oldDefault = defaultInstructionsFor(type, type === "word_choice" ? readCurrentWordChoiceMode() : "select");
    const rawNewDefault = defaultInstructionsFor(newType, "select");
    // fill_blank — єдиний тип, де субінструкція залежить ще й від банку
    // слів (не лише від типу/режиму): якщо перемикання принесло з собою
    // непорожній банк (drag_drop -> fill_blank) чи він уже був — підставляємо
    // варіант "з банком", а не загальний дефолт типу.
    const newDefault =
      newType === "fill_blank" && rawNewDefault
        ? { ...rawNewDefault, subInstruction: fillBlankSubInstructionFor(newFillBlankWordBank.length > 0) }
        : rawNewDefault;
    if (newDefault) {
      const live = readLiveInstructionsFor(type);
      const instruction =
        live && live.instruction !== "" && live.instruction !== oldDefault?.instruction
          ? live.instruction
          : newDefault.instruction;
      const subInstruction =
        live && live.subInstruction !== "" && live.subInstruction !== oldDefault?.subInstruction
          ? live.subInstruction
          : newDefault.subInstruction;
      const subInstructionEn =
        live && live.subInstructionEn !== "" && live.subInstructionEn !== (oldDefault?.subInstructionEn ?? "")
          ? live.subInstructionEn
          : newDefault.subInstructionEn ?? "";
      setInstructionsSeed({ forType: newType, instruction, subInstruction, subInstructionEn });
    } else {
      setInstructionsSeed(null);
    }

    setType(newType);
    // Новий тип -> інший набір полів у DOM (інші імена, інший config) —
    // прев'ю рахуємо для НОВОГО типу, не старого.
    scheduleTitlePreviewUpdate(newType);
  }

  const taskTypeCategory = getTaskTypeCategory(type);
  const titleIsVisibleToStudent = TASK_TYPES_WITH_VISIBLE_TITLE.includes(type);
  const errorProblems = problems.filter((p) => p.severity === "error");
  const hintProblems = problems.filter((p) => p.severity === "hint");

  // Задача "Constructor: points-visibility checkbox inside block 3" —
  // чекбокс тепер рендериться ВСЕРЕДИНІ блоку 3 ("Бали та підказки")
  // кожного *-fields.tsx (одразу після поля "Бали за завдання", перед
  // "Підказки зменшують бали"), а не окремо після всіх чотирьох блоків —
  // сам JSX-вузол будується тут ОДИН раз (checked/onChange — той самий
  // pointsVisible/setPointsVisible стан, що й раніше) і передається вниз
  // пропом pointsVisibilityCheckbox у кожен компонент типу з
  // POINTS_SUPPORTED_TASK_TYPES. null — тип без пілоту балів узагалі,
  // прийнятий компонентами як "нічого не рендерити".
  const pointsVisibilityCheckbox = isPointsSupportedTaskType(type) ? (
    <div className="flex items-center gap-2">
      <input
        type="checkbox"
        name="points_visible"
        value="true"
        id="points_visible"
        checked={pointsVisible}
        onChange={(e) => setPointsVisible(e.target.checked)}
      />
      <label htmlFor="points_visible" className="text-sm font-medium text-gray-700 dark:text-neutral-300">
        Показувати бали студенту заздалегідь (до виконання)
      </label>
    </div>
  ) : null;

  // Задача "Constructor: move the scene-script vocabulary import panel
  // above block 4" — сама панель (стан обраних слів, "Обрати всі"/"Зняти
  // всі", кнопка "Імпортувати") і раніше, і тепер будується ОДИН раз тут
  // (onImport читає importRef.current?.importWords — той самий ref, що
  // кожен *-fields.tsx нижче віддає через forwardRef) — єдине, що
  // змінилось: цей JSX-вузол тепер передається ВНИЗ пропом
  // importVocabPanel у потрібний компонент типу (замість рендеритись тут
  // одним блоком ПІСЛЯ всього перемикача типів), щоб кожен *-fields.tsx міг
  // вставити його між власним блоком 3 і блоком 4 — так само, що вже
  // зроблено для pointsVisibilityCheckbox вище.
  const importVocabPanel = IMPORT_ENABLED_TYPES.includes(type) ? (
    <ImportVocabPanel
      // image_match раніше звужував sceneVocab до слів із уже заповненим
      // image_url — відфільтровувало ВСЮ позначену лексику, якщо картинки
      // ще не додані в скрипті (звичний робочий стан: картинку зручніше
      // додавати тут, в ImageMatchFields, після імпорту, а не заздалегідь у
      // скрипті). Імпорт тепер підтягує всі позначені слова, як і для решти
      // типів — image_url кожного елемента лишається порожнім, доки
      // вчителька не додасть його вручну (ImageMatchFields/FileOrLinkField).
      sceneVocab={sceneVocab ?? []}
      onImport={(words) => importRef.current?.importWords(words)}
      pairMode={PAIR_TYPES.includes(type)}
      showTranslationColumn={!NO_TRANSLATION_TYPES.includes(type)}
    />
  ) : null;

  return (
    <div
      ref={rootRef}
      className="contents"
      onChange={() => scheduleTitlePreviewUpdate(type)}
      onInput={() => scheduleTitlePreviewUpdate(type)}
    >
      <div className="flex flex-col gap-[14px]">
      <ConstructorBlock
        n={1}
        title="Основне"
        description="Назва, тип і короткий напис над завданням"
        tone="basic"
      >
      <div className="flex flex-wrap gap-4">
        <div className="flex min-w-[220px] flex-1 flex-col gap-1">
          <label className={FIELD_LABEL_CLASS}>Назва</label>
          <input
            ref={titleInputRef}
            name="title"
            defaultValue={initialTitle ?? ""}
            required={titleIsVisibleToStudent}
            placeholder={titleIsVisibleToStudent ? undefined : previewTitle}
            className={`${INPUT_BORDER} px-3 py-2 text-base font-medium`}
          />
          {!titleIsVisibleToStudent && (
            <div className="flex items-center gap-2">
              <p className={FIELD_HELPER_CLASS}>Якщо лишити порожнім — назва створиться автоматично.</p>
              <button
                type="button"
                onClick={() => {
                  if (titleInputRef.current) titleInputRef.current.value = previewTitle;
                }}
                className="inline-flex h-[26px] shrink-0 items-center gap-1 rounded-full border border-[#D7D4F0] bg-white px-[10px] text-[12px] font-bold text-[#2E2A8F] hover:bg-[#F7F7FD]"
              >
                <Sparkles size={13} strokeWidth={2.2} aria-hidden="true" />
                Згенерувати
              </button>
            </div>
          )}
        </div>

        {/* Назва типу (FR) — показується студенту в компактному барі над
            панеллю задачі (GlassBlock, getTaskBarText) замість старої
            французької інструкції. Окреме поле від "Назва" вище (та —
            технічна/адмінська, не студентська) і від instructions/
            subInstructions (ті — per-тип поля нижче, інструкція в заголовку
            панелі). Порожнє — дефолтна назва типу (default-task-labels.ts),
            показана тут плейсхолдером. */}
        <div className="flex min-w-[220px] flex-1 flex-col gap-1">
          <label className={FIELD_LABEL_CLASS}>Назва типу (FR)</label>
          <input
            name="card_title"
            defaultValue={(initialConfig?.cardTitle as string) ?? ""}
            placeholder={getDefaultTaskName(type, configForType(type))}
            className={`${INPUT_BORDER} px-3 py-2 text-base`}
          />
          <p className={FIELD_HELPER_CLASS}>
            Коротка назва типу вправи у плашці над завданням для студента. Порожнє — назва за типом.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <label className={FIELD_LABEL_CLASS}>Тип завдання</label>
          <TaskTypeIconBadge type={type} size="xs" />
          {taskTypeCategory && (
            <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[#E8E8FD] px-[10px] text-[12px] font-bold text-[#3B3BB8]">
              {CATEGORY_LABELS[taskTypeCategory]}
            </span>
          )}
        </div>
        <input type="hidden" name="type" value={type} readOnly />
        <TaskTypeCombobox options={typeOptions} value={type} onChange={handleTypeChange} />
      </div>

      {transferWarning && (
        <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          ⚠ {transferWarning}
        </p>
      )}

      {/* Жива панель неповноти вправи (task-validation.ts) — оновлюється тим
          самим механізмом, що previewTitle вище (delegated onChange/onInput
          на кореневому div + rAF-читання FormData). Ніколи не блокує саме
          редагування, лише інформує — підтвердження при спробі зберегти
          окремо (SaveForm/TaskCreateForm), і лише для severity "error".
          "hint" (порожня інструкція, рекомендована кількість слів тощо) —
          окремий, тихий сірий блок нижче: без жовтого фону, без іконки, не
          впливає на підтвердження чи ⚠ у списках задач. */}
      {errorProblems.length > 0 && (
        <div className="flex gap-[10px] rounded-[12px] bg-[#FAF1D6] p-[10px_14px] text-[#7A5E10]">
          <AlertTriangle size={18} strokeWidth={2.2} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Не заповнено ({errorProblems.length})</p>
            <ul className="mt-1 list-disc pl-4 text-[13px]">
              {errorProblems.map((p, i) => (
                <li key={`${p.path}-${i}`}>{p.message}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {hintProblems.length > 0 && (
        <ul className={`flex flex-col gap-0.5 ${HINT_TEXT}`}>
          {hintProblems.map((p, i) => (
            <li key={`${p.path}-${i}`}>{p.message}</li>
          ))}
        </ul>
      )}

      {productType === "delf" && !materialId && !taskGroupId && (
        <div className="flex gap-4">
          {/* Вид (звичайний тест/examen blanc) — заданий сторінкою-
              викликачем (звідки прийшли), не редагується тут: вчителька не
              обирає його в цій формі, лише бачить наслідок (підпис/діапазон
              поля № нижче). */}
          <input type="hidden" name="delf_kind" value={delfKind} />
          <div className="flex flex-1 flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Секція іспиту</label>
            <select
              name="delf_section"
              required
              value={delfSection}
              onChange={(e) => setDelfSection(e.target.value)}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            >
              <option value="">—</option>
              {EXAM_SECTIONS.map((s) => (
                <option key={s} value={s}>
                  {s} — {EXAM_SECTION_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>
              {delfKind === "examen_blanc" ? "№ examen blanc (1-5)" : delfKind === "trial" ? "№ пробного тесту" : "№ тесту (1-30)"}
            </label>
            <input
              name="delf_test_number"
              type="number"
              min={1}
              max={delfKind === "examen_blanc" ? 5 : delfKind === "trial" ? 1 : 30}
              required
              value={delfTestNumber}
              onChange={(e) => setDelfTestNumber(e.target.value)}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-4">
        <div className="flex min-w-[220px] flex-1 flex-col gap-1">
          <div className={FIELD_LABEL_CLASS}>
            Картинка
            <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>необов&apos;язково</span>
          </div>
          <FileOrLinkField
            kind="image"
            mode="name"
            urlName="task_image_url"
            uploadName="task_image_file_url"
            defaultValue={initialImageUrl ?? ""}
            placeholder="показується над завданням, якщо заповнено"
            tone="tinted"
          />
          <p className={FIELD_HELPER_CLASS}>Показується над завданням, якщо заповнено</p>
        </div>
        <div className="flex min-w-[220px] flex-1 flex-col gap-1">
          <div className={FIELD_LABEL_CLASS}>
            Аудіо
            <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>необов&apos;язково</span>
          </div>
          <FileOrLinkField
            kind="audio"
            mode="name"
            urlName="task_audio_url"
            uploadName="task_audio_file_url"
            defaultValue={initialAudioUrl ?? ""}
            placeholder="показується над завданням, якщо заповнено"
            tone="tinted"
          />
          <p className={FIELD_HELPER_CLASS}>Показується над завданням, якщо заповнено</p>
        </div>
      </div>
      </ConstructorBlock>

      {type === "game" && (
        <ConstructorBlock n={4} title="Варіанти вправи" description="Зміст і налаштування вправи" tone="content">
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Платформа гри</label>
            <select
              name="game_provider"
              defaultValue={initialGame?.provider ?? "wordwall"}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            >
              <option value="wordwall">Wordwall</option>
              <option value="quizlet">Quizlet</option>
              <option value="internal">Власна</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Посилання на гру</label>
            <input
              name="game_embed_url"
              defaultValue={initialGame?.embed_url ?? ""}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Тип гри (довільно)</label>
            <input
              name="game_type"
              defaultValue={initialGame?.game_type ?? ""}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            />
          </div>
        </ConstructorBlock>
      )}

      {type === "essay_check" && (
        <ConstructorBlock n={4} title="Варіанти вправи" description="Рівень DELF, завдання та критерії перевірки" tone="content">
          <div className="flex gap-4">
            <div className="flex flex-1 flex-col gap-1">
              <label className={FIELD_LABEL_CLASS}>
                Рівень DELF (сітка оцінювання)
              </label>
              <select
                name="essay_level"
                value={essayLevel}
                onChange={(e) => {
                  setEssayLevel(e.target.value);
                  setEssayExerciseNumber("");
                  maybeAutofillCriteria(e.target.value, "");
                }}
                className={`${INPUT_BORDER} px-2 py-2 text-sm`}
              >
                <option value="A1">A1</option>
                <option value="A2">A2</option>
                <option value="B1">B1</option>
                <option value="B2">B2</option>
              </select>
            </div>
            {(essayLevel === "A1" || essayLevel === "A2") && (
              <div className="flex flex-1 flex-col gap-1">
                <label className={FIELD_LABEL_CLASS}>Вправа</label>
                <select
                  name="essay_exercise_number"
                  value={essayExerciseNumber}
                  onChange={(e) => {
                    setEssayExerciseNumber(e.target.value);
                    maybeAutofillCriteria(essayLevel, e.target.value);
                  }}
                  className={`${INPUT_BORDER} px-2 py-2 text-sm`}
                >
                  <option value="">—</option>
                  {essayLevel === "A1" ? (
                    <>
                      <option value="1">Ex.1 — Формуляр</option>
                      <option value="2">Ex.2 — Особисте повідомлення</option>
                    </>
                  ) : (
                    <>
                      <option value="1">Ex.1 — Розповідь про подію</option>
                      <option value="2">Ex.2 — Лист-відповідь</option>
                    </>
                  )}
                </select>
              </div>
            )}
          </div>

          {essayLevel === "A1" && essayExerciseNumber === "1" ? (
            <EssayFormulaireFields
              initialConfig={initialConfig as Partial<EssayFormulaireConfig>}
            />
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <label className={FIELD_LABEL_CLASS}>
                  Завдання (prompt)
                </label>
                <textarea
                  name="prompt"
                  rows={2}
                  defaultValue={(initialConfig?.prompt as string) ?? ""}
                  className={`${INPUT_BORDER} px-2 py-1.5 text-base font-medium`}
                />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <label className={FIELD_LABEL_CLASS}>
                    Критерії перевірки
                  </label>
                  {criteriaDirty && !criteriaTemplateAmbiguous && (
                    <button
                      type="button"
                      onClick={applyCriteriaTemplate}
                      className="text-xs text-blue-700 hover:underline dark:text-blue-400"
                    >
                      Оновити з шаблону критеріїв
                    </button>
                  )}
                </div>
                <textarea
                  name="criteria"
                  rows={16}
                  value={criteria}
                  onChange={(e) => {
                    setCriteria(e.target.value);
                    setCriteriaDirty(true);
                  }}
                  className={`${INPUT_BORDER} px-2 py-1.5 text-base font-medium`}
                />
              </div>
            </>
          )}
        </ConstructorBlock>
      )}

      {type === "open_answer" && (
        <OpenAnswerFields
          initialConfig={configForType("open_answer") as Partial<OpenAnswerConfig>}
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
        />
      )}

      {type === "embed" && (
        <ConstructorBlock n={4} title="Варіанти вправи" description="Посилання на вбудований контент" tone="content">
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Посилання на гру</label>
            <p className={FIELD_HELPER_CLASS}>
              Або контент (Wordwall, Quizlet, YouTube…) або завантажте HTML-файл.
            </p>
            <div className="flex items-center gap-1">
              <input
                ref={embedUrlRef}
                name="embed_url"
                defaultValue={
                  (pendingSeed?.forType === "embed"
                    ? (pendingSeed.config as LinkEmbedFields).url
                    : (initialConfig?.url as string)) ?? ""
                }
                className={`${INPUT_BORDER} flex-1 px-2 py-2 text-sm`}
              />
              <FileUpload
                kind="html"
                variant="icon"
                onUploaded={(url) => {
                  if (embedUrlRef.current) embedUrlRef.current.value = url;
                }}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Висота (px)</label>
            <input
              ref={embedHeightRef}
              name="embed_height"
              type="number"
              defaultValue={(initialConfig?.height as number) ?? 480}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            />
          </div>
        </ConstructorBlock>
      )}

      {type === "link" && (
        <ConstructorBlock n={4} title="Варіанти вправи" description="Посилання, кнопка та картка попереднього перегляду" tone="content">
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>URL</label>
            <input
              ref={linkUrlRef}
              name="link_url"
              defaultValue={
                (pendingSeed?.forType === "link"
                  ? (pendingSeed.config as LinkEmbedFields).url
                  : (initialConfig?.url as string)) ?? ""
              }
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Текст кнопки</label>
            <input
              ref={linkLabelRef}
              name="link_label"
              defaultValue={(initialConfig?.label as string) ?? ""}
              className={`${INPUT_BORDER} px-2 py-2 text-base font-medium`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Платформа (іконка)</label>
            <select
              ref={linkPlatformRef}
              name="link_platform"
              defaultValue={(initialConfig?.platform as string) ?? "auto"}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            >
              <option value="auto">Визначити автоматично по URL</option>
              <option value="youtube">YouTube</option>
              <option value="wordwall">Wordwall</option>
              <option value="genially">Genially</option>
              <option value="custom">Інше</option>
            </select>
          </div>
          <label className={`flex items-center gap-2 ${LABEL_TEXT}`}>
            <input
              ref={linkDownloadRef}
              type="checkbox"
              name="link_download"
              value="true"
              defaultChecked={Boolean(initialConfig?.download)}
            />
            Завантажити файл (замість відкриття в новій вкладці)
          </label>
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Короткий опис</label>
            <p className={FIELD_HELPER_CLASS}>
              Необов&apos;язково — показується на картці замість назви платформи чи домену.
            </p>
            <input
              ref={linkDescriptionRef}
              name="link_description"
              maxLength={60}
              defaultValue={(initialConfig?.description as string) ?? ""}
              placeholder="До 60 символів"
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Іконка картки</label>
            <select
              ref={linkIconRef}
              name="link_icon"
              defaultValue={(initialConfig?.icon as string) ?? "auto"}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            >
              {LINK_TASK_ICON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className={FIELD_HELPER_CLASS}>
              &quot;Авто&quot; підбирає іконку за посиланням (YouTube, Wordwall,
              Quizlet, Google Диск тощо).
            </p>
          </div>

          {linkPreview && (
            <div className="flex flex-col gap-1">
              <label className={FIELD_LABEL_CLASS}>Попередній перегляд картки</label>
              {(() => {
                const meta = resolveLinkTaskIcon(linkPreview.config);
                const Icon = meta.icon;
                const description = linkPreview.config.description?.trim();
                return (
                  <div className="link-card-grid">
                    <LinkCard
                      href={linkPreview.config.url || "#"}
                      download={linkPreview.config.download}
                      icon={<Icon size={22} strokeWidth={2} />}
                      title={linkPreview.title || "Без назви"}
                      subtitle={description || linkTaskDefaultSubtitle(linkPreview.config)}
                      className="pointer-events-none"
                    />
                  </div>
                );
              })()}
            </div>
          )}
        </ConstructorBlock>
      )}

      {type === "fill_blank" && (
        <div className="flex flex-col gap-[14px]">
        <ConstructorBlock
          n={2}
          title="Інструкція для студента"
          description="Французькою, українською та англійською"
          tone="instruction"
        >
          <InstructionsRichTextField
            name="fill_blank_instructions"
            label="Інструкція для студента"
            initialValue={(configForType("fill_blank").instructions as string) ?? ""}
          />

          <InstructionsRichTextField
            // key — лише щоб ремонтувати редактор при живому перемиканні
            // дефолту (maybeSwitchFillBlankSubInstruction/fillBlankSubInstructionOverride
            // вище): InstructionsRichTextField — неконтрольований (TipTap),
            // не підхоплює новий initialValue без цього.
            key={`fill_blank_sub_instructions-${fillBlankSubInstructionOverride?.version ?? 0}`}
            name="fill_blank_sub_instructions"
            label="Додаткові інструкції (опційно)"
            initialValue={(configForType("fill_blank").subInstructions as string) ?? ""}
            compact
          />

          <InstructionsRichTextField
            name="fill_blank_sub_instructions_en"
            label="Переклад англійською"
            hint="для англомовного інтерфейсу"
            initialValue={(configForType("fill_blank").subInstructionsEn as string) ?? ""}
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
            <label className={FIELD_LABEL_CLASS}>Бали за всю вправу</label>
            <p className={FIELD_HELPER_CLASS}>
              Зараховуються, лише якщо всі пропуски правильні.
            </p>
            <input
              ref={fillBlankPointsRef}
              type="number"
              name="fill_blank_points"
              min={0}
              step={0.5}
              defaultValue={
                (pendingSeed?.forType === "fill_blank"
                  ? (pendingSeed.config as { points?: number }).points
                  : (initialConfig?.points as number)) ?? 1
              }
              className={`${INPUT_BORDER} w-24 px-2 py-2 text-sm`}
            />
          </div>
          {pointsVisibilityCheckbox}
          {!isDelfTask && (
            <label className={`flex items-center gap-2 ${LABEL_TEXT}`}>
              <input
                type="checkbox"
                name="fill_blank_hints_reduce_points"
                value="true"
                defaultChecked={Boolean(initialConfig?.hintsReducePoints)}
              />
              Підказки зменшують бали (50% за елемент, де використана підказка)
            </label>
          )}
          {!isDelfTask && (
            <ConstructorInnerPanel>
              <HintLegendField
                taskType="fill_blank"
                fieldNamePrefix="fill_blank"
                initialValue={configForType("fill_blank").hintLegend as { uk?: string; fr?: string; en?: string } | undefined}
              />
            </ConstructorInnerPanel>
          )}
        </ConstructorBlock>

        {/* Довідковий режим (без onImport) — тут не можна автоматично
            вписати слово в шаблон, тож просто показуємо список для
            копіювання вручну. Поза чотирма блоками, між блоком 3 і 4 —
            задача "Constructor: move the scene-script vocabulary import
            panel above block 4". */}
        <ImportVocabPanel sceneVocab={sceneVocab ?? []} />

        <ConstructorBlock
          n={4}
          title="Варіанти вправи"
          description="Текст із пропусками та банк слів-підказок"
          tone="content"
        >
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Текст із пропусками</label>
            <p className={FIELD_HELPER_CLASS}>
              Правильні варіанти пишіть прямо у <code className={FIELD_HELPER_CODE_CLASS}>{"{{ }}"}</code>{" "}
              через &quot;|&quot;, напр. Je{" "}
              <code className={FIELD_HELPER_CODE_CLASS}>{"{{vais|vais bien}}"}</code> au cinéma.
              Підказка-переклад (опційно):{" "}
              <code className={FIELD_HELPER_CODE_CLASS}>{"{{chien|chiot::собака}}"}</code>.
            </p>
            <textarea
              ref={fillBlankTemplateRef}
              name="fill_blank_template"
              rows={2}
              defaultValue={
                (pendingSeed?.forType === "fill_blank"
                  ? (pendingSeed.config as { template?: string }).template
                  : (initialConfig?.template as string)) ?? ""
              }
              className={`${INPUT_BORDER} px-2 py-1.5 text-base font-medium`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <input
              type="hidden"
              name="fill_blank_word_bank"
              value={JSON.stringify(fillBlankWordBank)}
              readOnly
            />
            <label className={FIELD_LABEL_CLASS}>Банк слів-підказок</label>
            <p className={FIELD_HELPER_CLASS}>
              Необов&apos;язково — якщо порожній, студент не побачить жодних бульбашок; студент
              і так сам вписує відповідь, це лише підказка.
            </p>
            {fillBlankWordBank.map((word, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  value={word}
                  onChange={(e) => updateFillBlankWord(i, e.target.value)}
                  placeholder="Слово"
                  className={`${INPUT_BORDER} flex-1 px-2 py-2 text-sm`}
                />
                <button
                  type="button"
                  onClick={() => removeFillBlankWord(i)}
                  aria-label="Видалити"
                  title="Видалити"
                  className={ICON_BTN_DANGER_CLASS}
                >
                  <Trash2 size={16} strokeWidth={2.2} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={addFillBlankWord}
              className="self-start text-xs text-blue-700 hover:underline dark:text-blue-400"
            >
              + слово
            </button>
          </div>
        </ConstructorBlock>
        </div>
      )}

      {type === "letter_gaps" && (
        <LetterGapsFields
          ref={importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<LetterGapsConfig>) | null>}
          initialConfig={
            configForType("letter_gaps") as Partial<LetterGapsConfig>
          }
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "letter_rearrangement" && (
        <LetterRearrangementFields
          ref={
            importRef as RefObject<
              (ImportableFieldsHandle & TypeSwitchHandle<LetterRearrangementConfig>) | null
            >
          }
          initialConfig={configForType("letter_rearrangement") as Partial<LetterRearrangementConfig>}
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "multiple_choice" && (
        <MultipleChoiceFields
          ref={typeSwitchRef as RefObject<TypeSwitchHandle<MultipleChoiceConfig> | null>}
          initialConfig={
            configForType("multiple_choice") as Partial<MultipleChoiceConfig>
          }
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
        />
      )}

      {type === "word_choice" && (
        <WordChoiceFields
          ref={typeSwitchRef as RefObject<TypeSwitchHandle<WordChoiceConfig> | null>}
          initialConfig={
            configForType("word_choice") as Partial<WordChoiceConfig>
          }
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
        />
      )}

      {type === "word_search" && (
        <WordSearchFields
          ref={
            importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<WordSearchConfig>) | null>
          }
          initialConfig={
            configForType("word_search") as Partial<WordSearchConfig>
          }
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "crossword" && (
        <CrosswordFields
          ref={
            importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<CrosswordConfig>) | null>
          }
          initialConfig={
            configForType("crossword") as Partial<CrosswordConfig>
          }
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "karaoke" && (
        <KaraokeFields
          ref={typeSwitchRef as RefObject<TypeSwitchHandle<KaraokeConfig> | null>}
          initialConfig={configForType("karaoke") as Partial<KaraokeConfig>}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
        />
      )}

      {type === "true_false" && (
        <TrueFalseFields
          initialConfig={configForType("true_false") as Partial<TrueFalseConfig>}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
        />
      )}

      {type === "matching" && (
        <MatchingFields
          ref={importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<MatchingConfig>) | null>}
          initialConfig={
            configForType("matching") as Partial<MatchingConfig>
          }
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "listening" && (
        <ListeningFields
          ref={typeSwitchRef as RefObject<TypeSwitchHandle<ListeningConfig> | null>}
          initialConfig={
            configForType("listening") as Partial<ListeningConfig>
          }
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
        />
      )}

      {type === "vocab_quiz" && (
        <VocabQuizFields
          initialConfig={initialConfig as Partial<VocabQuizConfig>}
          scenes={scenes ?? []}
        />
      )}

      {type === "error_correction" && (
        <p className="rounded-md bg-neutral-50 p-3 text-sm text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400">
          Нічого заповнювати не треба: студенту автоматично покажуться його неправильні
          відповіді на інші вправи цієї сцени.
        </p>
      )}

      {type === "reorder" && (
        <ReorderFields
          ref={importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<ReorderConfig>) | null>}
          initialConfig={
            configForType("reorder") as Partial<ReorderConfig>
          }
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "drag_drop" && (
        <DragDropFields
          ref={importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<DragDropConfig>) | null>}
          initialConfig={
            configForType("drag_drop") as Partial<DragDropConfig>
          }
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "sort_columns" && (
        <SortColumnsFields
          ref={importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<SortColumnsConfig>) | null>}
          initialConfig={
            configForType("sort_columns") as Partial<SortColumnsConfig>
          }
          defaultHintsEnabled={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "flip_cards" && (
        <FlipCardsFields
          ref={importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<FlipCardsConfig>) | null>}
          initialConfig={
            configForType("flip_cards") as Partial<FlipCardsConfig>
          }
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "callout" && (
        <CalloutFields initialConfig={initialConfig as Partial<CalloutConfig>} />
      )}

      {type === "phonetics" && (
        <PhoneticsFields
          ref={typeSwitchRef as RefObject<TypeSwitchHandle<PhoneticsConfig> | null>}
          initialConfig={
            configForType("phonetics") as Partial<PhoneticsConfig>
          }
        />
      )}

      {type === "table_fill" && (
        <TableFillFields
          ref={importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<TableFillConfig>) | null>}
          initialConfig={
            configForType("table_fill") as Partial<TableFillConfig>
          }
          isDelf={isDelfTask}
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "image_match" && (
        <ImageMatchFields
          ref={importRef}
          initialConfig={configForType("image_match") as Partial<ImageMatchConfig>}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "checkbox_grid" && (
        <CheckboxGridFields
          ref={importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<CheckboxGridConfig>) | null>}
          initialConfig={
            configForType("checkbox_grid") as Partial<CheckboxGridConfig>
          }
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      {type === "chronological_order" && (
        <ChronologicalOrderFields
          ref={importRef as RefObject<(ImportableFieldsHandle & TypeSwitchHandle<ChronologicalOrderConfig>) | null>}
          initialConfig={configForType("chronological_order") as Partial<ChronologicalOrderConfig>}
          isNewTask={isNewTask}
          pointsVisibilityCheckbox={pointsVisibilityCheckbox}
          importVocabPanel={importVocabPanel}
        />
      )}

      </div>
    </div>
  );
}
