"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Copy, Check, Pencil, Trash2 } from "lucide-react";
import type { AdminNoteRow } from "@/lib/admin-notes-filter";
import { ICON_BTN_DANGER_PILL_CLASS } from "../courses/[id]/icon-button-style";
import { TAG_MIN_WIDTH_CLASS } from "../courses/[id]/scenes/[sceneId]/scene-edit-styles";
import { Z_MODAL } from "@/lib/z-layers";
import {
  NOTE_CARD_BASE_CLASS,
  NOTE_CARD_STRIPE_COLOR,
  NOTE_CARD_HEADER_CLASS,
  NOTE_TYPE_TAG_CLASS,
  NOTE_WARNING_PLATE_CLASS,
  NOTE_BODY_BOX_CLASS,
  COPY_PILL_DEFAULT_CLASS,
  COPY_PILL_SUCCESS_CLASS,
  EDIT_ICON_BTN_CLASS,
} from "./notes-style";

const COPY_RESET_MS = 3000;

// Копіювання тіла нотатки — navigator.clipboard з текстарея-фолбеком
// (задача: "Copy uses navigator.clipboard with a textarea fallback").
async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // падаємо на фолбек нижче
    }
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function NoteCard({
  note,
  onEdit,
  onDelete,
}: {
  note: AdminNoteRow;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "success" | "error">("idle");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    const ok = await copyToClipboard(note.body);
    setCopyState(ok ? "success" : "error");
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopyState("idle"), COPY_RESET_MS);
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    await onDelete();
    setDeleting(false);
    setConfirmOpen(false);
  }

  return (
    <div className={NOTE_CARD_BASE_CLASS} style={{ borderLeft: `4px solid ${NOTE_CARD_STRIPE_COLOR[note.kind]}` }}>
      <button type="button" onClick={() => setOpen((v) => !v)} className={NOTE_CARD_HEADER_CLASS} aria-expanded={open}>
        <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-[#1A1747]">{note.title}</span>
        <span className={`${NOTE_TYPE_TAG_CLASS[note.kind]} ${TAG_MIN_WIDTH_CLASS}`}>
          {note.kind === "prompt" ? "Промпт" : "Нотатка"}
        </span>
        {open ? (
          <ChevronDown size={18} className="shrink-0 text-[#9A98B5]" aria-hidden="true" />
        ) : (
          <ChevronRight size={18} className="shrink-0 text-[#9A98B5]" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="flex flex-col gap-2.5 px-[14px] pb-[14px]">
          {note.warning && <p className={NOTE_WARNING_PLATE_CLASS}>{note.warning}</p>}

          <p className={NOTE_BODY_BOX_CLASS} style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {note.body}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className={copyState === "success" ? COPY_PILL_SUCCESS_CLASS : COPY_PILL_DEFAULT_CLASS}
            >
              {copyState === "success" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {copyState === "success" ? "Скопійовано" : copyState === "error" ? "Не вдалося скопіювати" : "Копіювати"}
            </button>
            <button
              type="button"
              onClick={onEdit}
              aria-label="Редагувати нотатку"
              title="Редагувати"
              className={EDIT_ICON_BTN_CLASS}
            >
              <Pencil size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              aria-label="Видалити нотатку"
              title="Видалити"
              className={ICON_BTN_DANGER_PILL_CLASS}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div
          className={`fixed inset-0 ${Z_MODAL} flex items-center justify-center bg-black/50 p-4`}
          onClick={() => !deleting && setConfirmOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Видалити нотатку"
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-sm flex-col gap-3 rounded-[16px] bg-white p-5"
          >
            <p className="text-[15px] text-[#1A1747]">
              Видалити нотатку «{note.title}»? Цю дію не можна скасувати.
            </p>
            <div className="mt-1 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={deleting}
                className="flex h-10 items-center justify-center rounded-full border border-[#D7D4F0] bg-white px-4 text-[14px] font-bold text-[#2E2A8F] hover:bg-[#F6F5FD] disabled:opacity-60"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="flex h-10 items-center justify-center rounded-full border border-[#F0CFC7] bg-[#FBEAE6] px-4 text-[14px] font-bold text-[#9A3A25] hover:bg-[#F7DDD6] disabled:opacity-60"
              >
                Видалити
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
