"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import {
  type AdminNoteRow,
  type NoteGroup,
  NOTE_GROUP_ORDER,
  NOTE_GROUP_CHIP_LABEL,
  NOTE_GROUP_LONG_LABEL,
  filterNotes,
  countByGroup,
} from "@/lib/admin-notes-filter";
import { FIELD_LABEL_CLASS, FIELD_HELPER_CLASS } from "../courses/[id]/gold-field-styles";
import { SAVE_PILL_CLASS } from "../courses/[id]/save-pill-style";
import { NoteCard } from "./note-card";
import { NoteForm, type NoteFormValues } from "./note-form";
import { createAdminNote, updateAdminNote, deleteAdminNote, seedStarterAdminNotes } from "./actions";
import {
  SEARCH_INPUT_CLASS,
  GROUP_CHIP_CLASS,
  GROUP_CHIP_ACTIVE_CLASS,
  GROUP_CHIP_COUNT_CLASS,
  DASHED_TILE_CLASS,
} from "./notes-style";

const FORM_ID = "admin-note-form";

type FormTarget = { mode: "create" } | { mode: "edit"; note: AdminNoteRow };

export function NotesPageClient({ notes }: { notes: AdminNoteRow[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<NoteGroup | "all">("all");
  const [formTarget, setFormTarget] = useState<FormTarget | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const counts = useMemo(() => countByGroup(notes), [notes]);
  const visibleGroups = activeGroup === "all" ? NOTE_GROUP_ORDER : [activeGroup];

  function openCreateForm() {
    setSaveError(null);
    setFormTarget({ mode: "create" });
  }

  function openEditForm(note: AdminNoteRow) {
    setSaveError(null);
    setFormTarget({ mode: "edit", note });
  }

  function closeForm() {
    setFormTarget(null);
    setSaveError(null);
  }

  async function handleSubmit(values: NoteFormValues) {
    setSaving(true);
    setSaveError(null);
    const warning = values.warning.trim() || null;
    const result =
      formTarget?.mode === "edit"
        ? await updateAdminNote(formTarget.note.id, { ...values, warning })
        : await createAdminNote({ ...values, warning });
    setSaving(false);

    if (!result.ok) {
      setSaveError(
        result.error === "unavailable"
          ? "Таблиця нотаток ще не створена. Застосуйте міграцію 0080 в Supabase SQL Editor."
          : result.error
      );
      return;
    }
    closeForm();
    router.refresh();
  }

  async function handleDelete(id: string) {
    await deleteAdminNote(id);
    router.refresh();
  }

  async function handleSeed() {
    setSeeding(true);
    await seedStarterAdminNotes();
    setSeeding(false);
    router.refresh();
  }

  const defaultGroupForNewNote = activeGroup === "all" ? "video" : activeGroup;

  if (notes.length === 0 && !formTarget) {
    return (
      <div className="mt-6 flex flex-col items-center gap-4 rounded-[16px] border-[0.5px] border-[#E8D9A6] bg-[#FFFCF2] px-6 py-10 text-center">
        <div>
          <p className="text-[16px] font-bold text-[#1A1747]">Нотатки ще не створені</p>
          <p className={`${FIELD_HELPER_CLASS} !mt-1`}>
            Додайте першу нотатку вручну або скористайтесь набором стартових нотаток про відео, субтитри й типові
            граблі.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={openCreateForm} className={DASHED_TILE_CLASS} style={{ width: "auto", padding: "0 20px" }}>
            + Нова нотатка
          </button>
          <button type="button" onClick={handleSeed} disabled={seeding} className={SAVE_PILL_CLASS}>
            {seeding ? "Додаємо…" : "Додати стартові нотатки"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Пошук за назвою або текстом"
          className={SEARCH_INPUT_CLASS}
        />
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveGroup("all")}
            className={activeGroup === "all" ? GROUP_CHIP_ACTIVE_CLASS : GROUP_CHIP_CLASS}
          >
            Усі
            <span className={GROUP_CHIP_COUNT_CLASS}>{notes.length}</span>
          </button>
          {NOTE_GROUP_ORDER.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setActiveGroup(g)}
              className={activeGroup === g ? GROUP_CHIP_ACTIVE_CLASS : GROUP_CHIP_CLASS}
            >
              {NOTE_GROUP_CHIP_LABEL[g]}
              <span className={GROUP_CHIP_COUNT_CLASS}>{counts[g]}</span>
            </button>
          ))}
        </div>
      </div>

      {!formTarget && (
        <button type="button" onClick={openCreateForm} className={DASHED_TILE_CLASS}>
          + Нова нотатка
        </button>
      )}

      {formTarget && (
        <div className="flex flex-col gap-2">
          <p className={`${FIELD_LABEL_CLASS} !mt-0`}>
            {formTarget.mode === "edit" ? "Редагувати нотатку" : "Нова нотатка"}
          </p>
          <NoteForm
            formId={FORM_ID}
            initial={formTarget.mode === "edit" ? formTarget.note : undefined}
            defaultGroup={defaultGroupForNewNote}
            onSubmit={handleSubmit}
          />
          {saveError && <p className={FIELD_HELPER_CLASS}>{saveError}</p>}
        </div>
      )}

      {visibleGroups.map((group) => {
        const groupNotes = filterNotes(notes, group, search).filter((n) => n.note_group === group);
        return (
          <section key={group} className="flex flex-col gap-2">
            <p className={FIELD_LABEL_CLASS}>{NOTE_GROUP_LONG_LABEL[group]}</p>
            {groupNotes.length === 0 ? (
              <p className={`${FIELD_HELPER_CLASS} !mt-0`}>
                Тут поки порожньо. Додайте першу нотатку.
                {group === "image_prompts" ? " Текст промпту копіюється одним натисканням." : ""}
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {groupNotes.map((note) => (
                  <NoteCard key={note.id} note={note} onEdit={() => openEditForm(note)} onDelete={() => handleDelete(note.id)} />
                ))}
              </div>
            )}
          </section>
        );
      })}

      {formTarget && (
        <div className="task-sticky-bar">
          <button type="submit" form={FORM_ID} disabled={saving} className={SAVE_PILL_CLASS}>
            {saving ? "Зберігаємо…" : "Зберегти"}
          </button>
          <button type="button" onClick={closeForm} className="task-sticky-outline-pill" aria-label="Скасувати" title="Скасувати">
            <X size={17} strokeWidth={2.4} aria-hidden="true" />
            <span className="task-sticky-pill-label">Скасувати</span>
          </button>
        </div>
      )}
    </div>
  );
}
