"use client";

import { ArrowRight, Trash2 } from "lucide-react";
import { useFileOrLink } from "@/components/file-or-link-field";
import { ImageOrPlaceholder } from "@/components/image-or-placeholder";
import { PART_OF_SPEECH_ORDER, PART_OF_SPEECH_LABELS_FR, normalizePartOfSpeech } from "@/lib/vocab-categories";
import { useDialogueState } from "./dialogue-state";
import {
  VOCAB_INPUT_CLASS,
  TAKE_SELECTION_PILL_CLASS,
  VOCAB_DELETE_BTN_CLASS,
  VOCAB_ROW_CLASS,
  VOCAB_ACTIONS_WRAP_CLASS,
  VOCAB_AREA,
  categoryPillStyle,
} from "./scene-edit-styles";

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4540C8]";

// Спільні поля одного VocabItem — раніше буквально задубльовані в
// dialogue-editor.tsx (підредактор словника при репліці) і vocab-table.tsx
// (плоска таблиця "Вокабуляр"), обидва й так читають/пишуть той самий
// lines-стан через useDialogueState(). Без власного зовнішнього
// border/padding-обгортки — кожен викликач додає свою (у dialogue-editor.tsx
// це прозора рамка навколо одного vocab-запису репліки, у vocab-table.tsx —
// видима рамка + рядок контексту "спікер: текст" над полями).
//
// onTakeTranslationSelection — опційний: доступний лише там, де поруч є
// textarea перекладу репліки, з якої можна прочитати виділення
// (dialogue-editor.tsx). У плоскій таблиці такої textarea немає — кнопка
// просто не рендериться.
export function VocabItemRow({
  lineIndex,
  vocabIndex,
  onTakeTranslationSelection,
}: {
  lineIndex: number;
  vocabIndex: number;
  onTakeTranslationSelection?: () => void;
}) {
  const { lines, updateVocab, removeVocab } = useDialogueState();
  const line = lines[lineIndex];
  const v = line.vocab[vocabIndex];
  const { icons, input } = useFileOrLink({
    kind: "image",
    mode: "controlled",
    value: v.image_url ?? "",
    onChange: (url) => updateVocab(lineIndex, vocabIndex, "image_url", url),
    placeholder: "Посилання на картинку",
    tone: "tinted",
  });
  const categoryTone = categoryPillStyle(normalizePartOfSpeech(v.partOfSpeech) ?? "");

  return (
    <>
      {/* Grid >=880px контейнера (globals.css, .admin-course-page .vocab-row
          + @container "vocab-panel") — 7 названих областей (grid-area, не
          DOM-порядок: "example"/"Взяти виділене" умовно не рендеряться без
          перекладу репліки, решта колонок не повинні зсуватись через це).
          <880px — звичайний flex-wrap (та сама .vocab-row CSS-обгортка):
          поля переносяться самі (min-width у CSS), .vocab-actions-wrap —
          один flex-елемент (flex-basis:100%), завжди падає на новий рядок
          і вирівняний праворуч усередині себе. */}
      <div className={VOCAB_ROW_CLASS}>
        <input
          placeholder="Слово/фраза"
          value={v.word}
          onChange={(e) => updateVocab(lineIndex, vocabIndex, "word", e.target.value)}
          className={`${VOCAB_AREA.word} ${VOCAB_INPUT_CLASS} font-content`}
        />
        <ArrowRight size={14} className={`${VOCAB_AREA.arrow} shrink-0 text-[#B9B3D6]`} aria-hidden="true" />
        <input
          placeholder="Переклад"
          value={v.translation}
          onChange={(e) => updateVocab(lineIndex, vocabIndex, "translation", e.target.value)}
          className={`${VOCAB_AREA.translation} ${VOCAB_INPUT_CLASS} font-content`}
        />
        <select
          // normalizePartOfSpeech — легасі "adverbe_locution" (ще не
          // перейменований у даних до міграції 0050) показує тут "Adverbes"
          // обраним, а не порожній вибір. Опції select нижче містять лише
          // нові 8 ключів, тож будь-яка зміна вчителькою одразу пише новий
          // ключ, старий у записувану сторону більше ніколи не потрапляє.
          value={normalizePartOfSpeech(v.partOfSpeech) ?? ""}
          onChange={(e) => updateVocab(lineIndex, vocabIndex, "partOfSpeech", e.target.value)}
          title="Частина мови"
          // Пілюля-select — "a colored pill, keep it a real select with
          // the same options": кольори inline-style (вони залежать від
          // поточного значення, Tailwind-клас тут не підійде), решта —
          // звичайні arbitrary-утиліти. w-[124px] фіксована — задача-фікс
          // "compact sizes" (ширина сітки має збігатись з реальною шириною
          // елемента); truncate+ellipsis — довгі підписи ("Prépositions /
          // Conjonctions") не ламають рядок.
          style={{ background: categoryTone.bg, borderColor: categoryTone.border, color: categoryTone.color }}
          className={`${VOCAB_AREA.category} h-[28px] w-[124px] shrink-0 overflow-hidden text-ellipsis whitespace-nowrap rounded-full border px-2 text-center text-[12px] font-extrabold focus:outline-none ${FOCUS_RING}`}
        >
          <option value="">—</option>
          {PART_OF_SPEECH_ORDER.map((pos) => (
            <option key={pos} value={pos}>
              {PART_OF_SPEECH_LABELS_FR[pos]}
            </option>
          ))}
        </select>
        {line.translationUk && (
          <input
            placeholder="Форма(и) в перекладі, через кому"
            title="Кілька форм того самого слова (напр. для скрипту й субтитрів) — через кому"
            // Відображення — СИРИЙ масив (translatedForms, якщо непорожній,
            // інакше одноелементний з translatedForm), а не через
            // getTranslatedForms (та фільтрує порожні токени) — інакше
            // щойно вчителька набирає кому для другої форми, порожній
            // "хвіст" одразу відфільтрувався б і onChange перезаписав
            // value БЕЗ щойно введеної коми, не даючи її набрати взагалі.
            // Порожні токени відсіюються лише на читанні (getTranslatedForms,
            // vocab.ts), не тут.
            value={(v.translatedForms && v.translatedForms.length > 0 ? v.translatedForms : v.translatedForm ? [v.translatedForm] : []).join(", ")}
            onChange={(e) => {
              const forms = e.target.value.split(",").map((f) => f.trim());
              updateVocab(lineIndex, vocabIndex, "translatedForms", forms);
              updateVocab(lineIndex, vocabIndex, "translatedForm", forms.find((f) => f.length > 0) ?? "");
            }}
            className={`${VOCAB_AREA.example} ${VOCAB_INPUT_CLASS} text-[13px]`}
          />
        )}
        <div className={VOCAB_ACTIONS_WRAP_CLASS}>
          {line.translationUk && onTakeTranslationSelection && (
            <button
              type="button"
              onClick={onTakeTranslationSelection}
              className={`${VOCAB_AREA.take} ${TAKE_SELECTION_PILL_CLASS}`}
            >
              Взяти виділене
            </button>
          )}
          <div className={`${VOCAB_AREA.icons} flex items-center gap-1`}>
            {icons}
            <button
              type="button"
              onClick={() => removeVocab(lineIndex, vocabIndex)}
              aria-label="Видалити слово"
              title="Видалити"
              className={VOCAB_DELETE_BTN_CLASS}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      </div>
      <div className="flex items-start gap-1">
        {input}
        <ImageOrPlaceholder
          src={v.image_url}
          alt="Прев'ю"
          className="h-12 w-12 shrink-0 rounded object-cover"
        />
      </div>
    </>
  );
}
