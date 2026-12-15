"use client";

import { useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { sanitizeInstructionsHtml } from "@/lib/sanitize-instructions-html";
import { FIELD_LABEL_CLASS } from "../gold-field-styles";
import { CONTENT_FIELD_HINT_CLASS } from "../scenes/[sceneId]/scene-edit-styles";
import { ICON_BUTTON, ICON_BUTTON_ACTIVE } from "@/lib/button-styles";

const HIGHLIGHT_COLORS: { value: string; label: string }[] = [
  { value: "#fef08a", label: "Жовтий" },
  { value: "#bbf7d0", label: "Зелений" },
  { value: "#fbcfe8", label: "Рожевий" },
  { value: "#bfdbfe", label: "Синій" },
];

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
        class: `rich-text rounded-md border bg-white px-2 py-1.5 focus:outline-none dark:bg-neutral-900 ${
          compact ? "min-h-12 text-xs" : "min-h-16 text-sm"
        }`,
      },
    },
  });

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className={FIELD_LABEL_CLASS}>
          {label}
          {hint && <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>{hint}</span>}
        </label>
      )}
      <input type="hidden" name={name} value={html} readOnly />

      {editor && (
        <div className="flex flex-wrap items-center gap-1 rounded-t-md border border-b-0 bg-white p-1 dark:bg-neutral-950">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            aria-label="Жирний"
            title="Жирний"
            className={`${ICON_BUTTON} text-sm font-bold ${editor.isActive("bold") ? ICON_BUTTON_ACTIVE : ""}`}
          >
            B
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            aria-label="Курсив"
            title="Курсив"
            className={`${ICON_BUTTON} text-sm italic ${editor.isActive("italic") ? ICON_BUTTON_ACTIVE : ""}`}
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
              className={`${ICON_BUTTON}`}
            >
              <span
                aria-hidden
                style={{ backgroundColor: c.value }}
                className={`h-4 w-4 rounded border-2 ${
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
            className={`${ICON_BUTTON} text-sm`}
            onClick={() => editor.chain().focus().unsetHighlight().run()}
          >
            ✕
          </button>
        </div>
      )}

      <EditorContent editor={editor} className="rounded-b-md" />
    </div>
  );
}
