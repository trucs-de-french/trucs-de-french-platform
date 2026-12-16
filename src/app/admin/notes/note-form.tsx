"use client";

import { useState } from "react";
import type { AdminNoteRow, NoteGroup, NoteKind } from "@/lib/admin-notes-filter";
import { NOTE_GROUP_ORDER, NOTE_GROUP_CHIP_LABEL } from "@/lib/admin-notes-filter";
import { FIELD_LABEL_CLASS, FIELD_HELPER_CLASS, GOLD_INPUT_CLASS } from "../courses/[id]/gold-field-styles";
import {
  NOTE_FORM_CARD_CLASS,
  GROUP_CHIP_CLASS,
  GROUP_CHIP_ACTIVE_CLASS,
  SEGMENT_CLASS,
  SEGMENT_OPTION_CLASS,
  SEGMENT_OPTION_ACTIVE_CLASS,
  FIELD_ERROR_CLASS,
} from "./notes-style";

export type NoteFormValues = {
  note_group: NoteGroup;
  kind: NoteKind;
  title: string;
  body: string;
  warning: string;
};

export function NoteForm({
  formId,
  initial,
  defaultGroup,
  onSubmit,
}: {
  formId: string;
  initial?: AdminNoteRow;
  // Дефолтна група нової нотатки — поточний обраний чип, чи "Відео", коли
  // обрано "Усі" (задача: "default = the currently selected group chip or
  // «Відео»"). Для редагування — лише initial.note_group (defaultGroup не
  // читається нижче, коли initial заданий).
  defaultGroup: NoteGroup;
  onSubmit: (values: NoteFormValues) => void;
}) {
  const [noteGroup, setNoteGroup] = useState<NoteGroup>(initial?.note_group ?? defaultGroup);
  const [kind, setKind] = useState<NoteKind>(initial?.kind ?? "note");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [warning, setWarning] = useState(initial?.warning ?? "");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [bodyError, setBodyError] = useState<string | null>(null);

  function validateAndSubmit() {
    const trimmedTitle = title.trim();
    let hasError = false;
    if (!trimmedTitle) {
      setTitleError("Вкажіть назву нотатки");
      hasError = true;
    } else {
      setTitleError(null);
    }
    if (!body.trim()) {
      setBodyError("Текст не може бути порожнім");
      hasError = true;
    } else {
      setBodyError(null);
    }
    if (hasError) return;

    onSubmit({ note_group: noteGroup, kind, title: trimmedTitle, body, warning });
  }

  return (
    <form
      id={formId}
      onSubmit={(e) => {
        e.preventDefault();
        validateAndSubmit();
      }}
      className={NOTE_FORM_CARD_CLASS}
    >
      <div>
        <p className={FIELD_LABEL_CLASS}>Назва</p>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={GOLD_INPUT_CLASS}
          placeholder="Напр. CapCut: експорт відео для платформи"
        />
        {titleError && <p className={FIELD_ERROR_CLASS}>{titleError}</p>}
      </div>

      <div>
        <p className={FIELD_LABEL_CLASS}>Група</p>
        <div className="flex flex-wrap gap-1.5">
          {NOTE_GROUP_ORDER.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setNoteGroup(g)}
              className={noteGroup === g ? GROUP_CHIP_ACTIVE_CLASS : GROUP_CHIP_CLASS}
            >
              {NOTE_GROUP_CHIP_LABEL[g]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className={FIELD_LABEL_CLASS}>Тип</p>
        <div className={SEGMENT_CLASS}>
          <button
            type="button"
            onClick={() => setKind("note")}
            className={`${SEGMENT_OPTION_CLASS} ${kind === "note" ? SEGMENT_OPTION_ACTIVE_CLASS : ""}`}
          >
            Нотатка
          </button>
          <button
            type="button"
            onClick={() => setKind("prompt")}
            className={`${SEGMENT_OPTION_CLASS} ${kind === "prompt" ? SEGMENT_OPTION_ACTIVE_CLASS : ""}`}
          >
            Промпт
          </button>
        </div>
      </div>

      <div>
        <p className={FIELD_LABEL_CLASS}>Текст</p>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={`${GOLD_INPUT_CLASS} h-auto resize-y py-[10px]`}
          style={{ minHeight: 160 }}
        />
        {bodyError && <p className={FIELD_ERROR_CLASS}>{bodyError}</p>}
      </div>

      <div>
        <p className={FIELD_LABEL_CLASS}>Попередження</p>
        <input
          value={warning}
          onChange={(e) => setWarning(e.target.value)}
          className={GOLD_INPUT_CLASS}
          placeholder="Напр. «Застаріло»"
        />
        <p className={FIELD_HELPER_CLASS}>Показується жовтою плашкою над текстом, наприклад «Застаріло».</p>
      </div>
    </form>
  );
}
