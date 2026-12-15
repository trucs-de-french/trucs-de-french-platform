"use client";

import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { firstVocabVariant, type VocabItem } from "@/lib/vocab";
import { PART_OF_SPEECH_LABELS_FR, PART_OF_SPEECH_COLORS, normalizePartOfSpeech } from "@/lib/vocab-categories";
import { BUTTON_SECONDARY } from "@/lib/button-styles";
import { FIELD_LABEL_CLASS, FIELD_HELPER_CLASS, FIELD_HELPER_CODE_CLASS } from "../gold-field-styles";
import { INDIGO_CHIP_CLASS, TAG_MIN_WIDTH_CLASS } from "../scenes/[sceneId]/scene-edit-styles";

type ImportedWord = {
  word: string;
  translation: string;
  image_url?: string;
  partOfSpeech?: string | null;
};

const CHECK_BASE = "flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[6px] border-[1.5px]";
const CHECK_OFF = `${CHECK_BASE} border-[#B9B5D6] bg-white text-transparent`;
const CHECK_ON = `${CHECK_BASE} border-[#2E2A8F] bg-[#2E2A8F] text-white`;

// Тег частини мови — крапка-колір + FR-підпис, ОБИДВА з vocab-
// categories.ts (задача прямо просить "labels/colors from
// src/lib/vocab-categories.ts", не CATEGORY_PILL_STYLE/categoryPillStyle
// із scene-edit-styles.ts — та мапа колір пілюлі-select конструктора,
// інший домен). Відсутня/нерозпізнана категорія — тег не рендериться.
function PosTag({ value }: { value?: string | null }) {
  const pos = normalizePartOfSpeech(value);
  if (!pos) return null;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 ${TAG_MIN_WIDTH_CLASS} text-[11px] font-semibold text-[#5B5978]`}>
      <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${PART_OF_SPEECH_COLORS[pos].dot}`} aria-hidden="true" />
      {PART_OF_SPEECH_LABELS_FR[pos]}
    </span>
  );
}

// onImport відсутній -> "довідковий" режим (напр. fill_blank): показує
// обрані терміни текстом для ручного копіювання в шаблон, без кнопки
// імпорту й без зміни конфігу.
//
// pairMode — для типів, де ціль імпорту очікує ПАРУ word+translation разом
// (matching/table_fill/flip_cards): раніше дозволяв позначити лише одну
// колонку (окремі чекбокси фр/укр) — задача "one checkbox per word pair"
// прибрала цю асиметрію: тепер один чекбокс завжди веде пару цілком,
// pairMode більше нічого не змінює й лишається лише заради сумісності
// сигнатури викликачів (жоден з них насправді більше не читає різницю).
//
// showTranslationColumn=false — для типів, де в конфігурації елемента
// узагалі немає поля під переклад/підказку (drag_drop/sort_columns/reorder/
// image_match/checkbox_grid/chronological_order): переклад у рядку НЕ
// показується (muted текст сховано), щоб позначений рядок не створював
// враження, ніби переклад кудись збережеться, хоча насправді importWords
// цього типу його просто не читає.
export function ImportVocabPanel({
  sceneVocab,
  onImport,
  onSelectionChange,
  showTranslationColumn = true,
}: {
  sceneVocab: VocabItem[];
  onImport?: (words: ImportedWord[]) => void;
  // Опційний "живий" колбек — викликається з ПОТОЧНИМ вибором щоразу, як
  // він змінюється (незалежно від onImport/кнопки "Імпортувати"). Потрібен
  // майстру "Створити вправи зі словника" (bulk-from-vocab) — там вибір
  // слів триває протягом усієї форми, без окремого кроку "Імпортувати"
  // (сам вибір і є частиною форми, що сабмітиться одним кліком наприкінці).
  onSelectionChange?: (words: ImportedWord[]) => void;
  pairMode?: boolean;
  showTranslationColumn?: boolean;
}) {
  const [checked, setChecked] = useState<Set<string>>(new Set());

  function selectAll() {
    setChecked(new Set(sceneVocab.map((v) => v.word)));
  }

  function deselectAll() {
    setChecked(new Set());
  }

  function toggle(word: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(word)) next.delete(word);
      else next.add(word);
      return next;
    });
  }

  // Один чекбокс -> вся пара (word+translation) разом, завжди — задача
  // "one checkbox per word pair" прибирає колишню можливість позначити
  // лише одну сторону (checkedFr/checkedUk незалежно). image_url/
  // partOfSpeech переносяться так само, як і раніше.
  const selected: ImportedWord[] = useMemo(
    () =>
      sceneVocab
        .filter((v) => checked.has(v.word))
        .map((v) => ({
          word: firstVocabVariant(v.word),
          translation: v.translation,
          image_url: v.image_url,
          partOfSpeech: v.partOfSpeech,
        })),
    [sceneVocab, checked]
  );

  useEffect(() => {
    onSelectionChange?.(selected);
  }, [selected, onSelectionChange]);

  function handleImport() {
    if (selected.length === 0 || !onImport) return;
    onImport(selected);
    setChecked(new Set());
  }

  return (
    // Задача "Constructor: move the scene-script vocabulary import panel
    // above block 4" — панель тепер завжди ПОЗА чотирма блоками (між
    // блоком 3 і 4, чи між блоком 2 і 4, якщо в типу нема блоку 3): без
    // номерного гуртка, нейтральна біла картка з пунктирною рамкою
    // (відрізняється від суцільних рамок самих блоків і від CONSTRUCTOR_ITEM_CARD
    // карток-елементів усередині блоку 4) на всю ширину.
    <div className="flex w-full flex-col gap-2 rounded-2xl border-[1.5px] border-dashed border-[#cfd3e4] bg-white px-5 py-[18px]">
      <p className={FIELD_LABEL_CLASS}>Імпортувати лексику зі скрипту сцени</p>

      {sceneVocab.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={selectAll} className={INDIGO_CHIP_CLASS}>
            Обрати всі
          </button>
          <button type="button" onClick={deselectAll} className={INDIGO_CHIP_CLASS}>
            Зняти всі
          </button>
          <span className="ml-auto shrink-0 text-[12px] font-bold text-[#7A789A]">
            Обрано {checked.size} з {sceneVocab.length}
          </span>
        </div>
      )}

      {sceneVocab.length > 0 ? (
        // Задача "remove the nested scroll on this page" — без max-h-48/
        // overflow-y-auto: список тепер тече разом зі скролом сторінки,
        // той самий принцип, що решта панелей курс-конструктора (жоден
        // із трьох викликачів ImportVocabPanel не рендерить її у вузькому/
        // модальному контейнері, де внутрішній скрол був би потрібен).
        <div className="flex flex-col">
          {sceneVocab.map((v) => {
            const isChecked = checked.has(v.word);
            return (
              <label
                key={v.word}
                className="flex cursor-pointer items-center gap-2 border-b-[0.5px] border-[#F1E8C8] py-[8px] last:border-b-0"
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggle(v.word)}
                  className="sr-only"
                />
                <span className={isChecked ? CHECK_ON : CHECK_OFF} aria-hidden="true">
                  <Check size={14} strokeWidth={3} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[#1A1747]">
                  {firstVocabVariant(v.word)}
                </span>
                {showTranslationColumn && (
                  <span className="min-w-0 flex-[1.2] truncate text-[14px] text-[#5B5978]">{v.translation}</span>
                )}
                <PosTag value={v.partOfSpeech} />
              </label>
            );
          })}
        </div>
      ) : (
        <p className={FIELD_HELPER_CLASS}>
          У скрипті цієї сцени ще немає позначеної лексики.
        </p>
      )}

      {onImport ? (
        <button
          type="button"
          onClick={handleImport}
          disabled={selected.length === 0}
          className={`self-start ${BUTTON_SECONDARY}`}
        >
          Імпортувати {selected.length > 0 ? `(${selected.length})` : ""}
        </button>
      ) : (
        selected.length > 0 && (
          <div className="rounded-[14px] border-[0.5px] border-[#E8D9A6] bg-[#FFFCF2] p-[12px_14px]">
            <p className={`${FIELD_HELPER_CLASS} !mt-0`}>Довідка — впишіть потрібне в шаблон вручну:</p>
            {selected.map((v, i) => (
              <p key={i} className={`${FIELD_HELPER_CLASS} !mt-1`}>
                <span className={FIELD_HELPER_CODE_CLASS}>{v.word}</span> — {v.translation}
              </p>
            ))}
          </div>
        )
      )}
    </div>
  );
}
