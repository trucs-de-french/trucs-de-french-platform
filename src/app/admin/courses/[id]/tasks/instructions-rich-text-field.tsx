"use client";

import { useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { sanitizeInstructionsHtml } from "@/lib/sanitize-instructions-html";
import { FIELD_LABEL_CLASS } from "../gold-field-styles";
import { CONTENT_FIELD_HINT_CLASS } from "../scenes/[sceneId]/scene-edit-styles";
import { ICON_BUTTON_ACTIVE } from "@/lib/button-styles";

const HIGHLIGHT_COLORS: { value: string; label: string }[] = [
  { value: "#fef08a", label: "Жовтий" },
  { value: "#bbf7d0", label: "Зелений" },
  { value: "#fbcfe8", label: "Рожевий" },
  { value: "#bfdbfe", label: "Синій" },
];

// Задача "task editor density" — тулбар цього редактора має окремий,
// менший розмір кнопки (28px/6px gap), ніж спільний ICON_BUTTON (36/44px
// на мобільних) — той лишається незмінним для решти сайту, тут окремий
// локальний клас, щоб не чіпати ICON_BUTTON ніде більше.
const TOOLBAR_BTN_CLASS =
  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-transparent text-[#3b36c4] transition-colors hover:bg-[#e8eafc] hover:text-[#2f2c6b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4b46da] disabled:opacity-35 disabled:pointer-events-none dark:text-[#a8a4ff] dark:hover:bg-[rgba(168,164,255,0.16)] dark:hover:text-[#c7c4ff]";

// Той самий TipTap+Highlight+sanitize патерн, що вже є в CalloutFields/
// MaterialArticleFields — окремий компонент (не спільний з ними), той
// самий принцип навмисної дуплікації, що вже задокументовано в
// material-article-fields.tsx: незалежна еволюція важливіша за DRY тут.
//
// Панель НАВМИСНО вужча за callout (лише B/I/підсвітка, без H2/H3/шрифту)
// — коротке поле інструкції, не стаття. Розширення StarterKit, для яких
// немає кнопки (heading/списки/blockquote/code/hr/strike), явно вимкнені
// в конфізі редактора, а не просто приховані з панелі — інакше
// markdown-шорткати TipTap (напр. "- " -> список) дозволили б вчителю
// побачити список у полі, який санітайзер тихо вирізав би при збереженні
// (WYSIWYG, що бреше про те, що реально збережеться).
//
// Немає плейсхолдер-тексту — ні callout, ні MaterialArticleFields його не
// мають (@tiptap/extension-placeholder не встановлено), не додаю нову
// залежність заради вужчого поля.
export function InstructionsRichTextField({
  name,
  label,
  hint,
  initialValue,
  compact = false,
}: {
  name: string;
  label?: string;
  // Задача "split long gold-caps labels" — короткий приглушений підпис
  // ПІСЛЯ лейбла, на тому самому рядку (той самий CONTENT_FIELD_HINT_
  // CLASS, що "необов'язково" біля Картинки/Аудіо) — колишній довгий
  // "(для англомовного інтерфейсу)" усередині самого лейбла розтягувався
  // в gold-caps на весь рядок.
  hint?: string;
  initialValue?: string;
  // Менша висота/шрифт редактора — для subInstructions (додаткові, менш
  // важливі пояснення), на відміну від основного instructions.
  compact?: boolean;
}) {
  const [html, setHtml] = useState(initialValue ?? "");

  const editor = useEditor({
    // Обов'язково false у Next.js — інакше редактор рендериться на сервері
    // й на клієнті по-різному, і React лається на hydration mismatch.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        code: false,
      }),
      Highlight.configure({ multicolor: true }),
    ],
    content: initialValue ?? "",
    onUpdate({ editor }) {
      // Клієнтська санітизація — лише для швидкого відгуку; остаточна,
      // обов'язкова санітизація — на сервері в actions.ts при збереженні.
      setHtml(sanitizeInstructionsHtml(editor.getHTML()));
    },
    editorProps: {
      attributes: {
        // Задача "task editor density" — font-heading (не font-body/Lora):
        // це НЕ <input>/<textarea>/<label>, а звичайний
        // <div contenteditable>, тож сайт-широке tag-правило button,input,
        // textarea,select,label,...{font-family:heading} (globals.css) його
        // взагалі не зачіпає — explicit font-heading тут і є причина, чому
        // текст у редакторі раніше рендерився серифом (успадкованим
        // body{font-family:var(--font-body)}). Рамка/радіус/фон — усі
        // перенесені на зовнішню обгортку нижче (ОДНА суцільна рамка
        // навколо тулбару+поля, а не дві окремі), тут лише падинг/шрифт/
        // міні-висота.
        class: `rich-text px-[14px] py-[10px] font-heading text-[#1C1A5E] focus:outline-none ${
          compact ? "min-h-12 text-xs" : "min-h-16 text-[14px]"
        }`,
      },
    },
  });

  return (
    <div className="flex flex-col">
      {label && (
        <label className={FIELD_LABEL_CLASS}>
          {label}
          {hint && <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>{hint}</span>}
        </label>
      )}
      <input type="hidden" name={name} value={html} readOnly />

      {/* Задача "task editor density" — ОДНА суцільна коробка (border
          1px #DDD9EE, radius 12px, overflow-clip, НЕ overflow-hidden —
          правило задачі), тулбар і поле редагування всередині розділяє
          лише 1px волосяна лінія (border-b на тулбарі), без gap і без
          власних рамок у кожного. focus-within — бо справжній фокус
          отримує внутрішній contenteditable (EditorContent), не ця
          обгортка. */}
      <div className="flex flex-col overflow-clip rounded-[12px] border border-[#DDD9EE] bg-white focus-within:border-[#3E3BB5] focus-within:ring-[3px] focus-within:ring-[rgba(62,59,181,0.15)] dark:border-neutral-700 dark:bg-neutral-950">
        {editor && (
          <div className="flex h-10 items-center gap-[6px] border-b border-[#ECEAF6] px-2 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBold().run()}
              aria-label="Жирний"
              title="Жирний"
              className={`${TOOLBAR_BTN_CLASS} text-sm font-bold ${editor.isActive("bold") ? ICON_BUTTON_ACTIVE : ""}`}
            >
              B
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleItalic().run()}
              aria-label="Курсив"
              title="Курсив"
              className={`${TOOLBAR_BTN_CLASS} text-sm italic ${editor.isActive("italic") ? ICON_BUTTON_ACTIVE : ""}`}
            >
              I
            </button>
            <span className="mx-1 h-4 w-px bg-neutral-300 dark:bg-neutral-700" aria-hidden />
            {HIGHLIGHT_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={c.label}
                title={c.label}
                onClick={() => editor.chain().focus().setHighlight({ color: c.value }).run()}
                className={TOOLBAR_BTN_CLASS}
              >
                <span
                  aria-hidden
                  style={{ backgroundColor: c.value }}
                  className={`h-5 w-5 rounded-[4px] border-2 ${
                    editor.isActive("highlight", { color: c.value })
                      ? "border-black dark:border-white"
                      : "border-transparent"
                  }`}
                />
              </button>
            ))}
            <button
              type="button"
              aria-label="Прибрати підсвітку"
              title="Прибрати підсвітку"
              className={`${TOOLBAR_BTN_CLASS} text-sm`}
              onClick={() => editor.chain().focus().unsetHighlight().run()}
            >
              ✕
            </button>
          </div>
        )}

        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
