"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Pencil, ChevronUp, ChevronDown, Eye, Replace, Trash2, Check } from "lucide-react";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import {
  DELF_RESOURCE_LEVELS,
  DELF_RESOURCE_SKILLS,
  type DelfResourceFile,
  type DelfResourceLevel,
  type DelfResourceSection,
  type DelfResourceSkill,
} from "@/lib/delf/resources-types";
import { levelsFromAndAbove, levelsSummary, levelsDisplayText, formatFileSize } from "./level-helpers";
import { updateFileMeta, moveFileToSection, replaceFileRecord, deleteFile, getFileViewUrl } from "./actions";
import { validatePdfFile, uploadPdfToR2, isPdfUploadError } from "./pdf-upload-client";
import { LABEL_TEXT, HINT_TEXT } from "@/lib/typography-styles";
import { INPUT_BORDER } from "@/lib/input-styles";

const ROSE = "#9b4a44";
const ICON_BTN = "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border";

export function FileRow({
  file,
  sections,
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  file: DelfResourceFile;
  sections: DelfResourceSection[];
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  const router = useRouter();
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [titleUk, setTitleUk] = useState(file.titleUk);
  const [titleFr, setTitleFr] = useState(file.titleFr ?? "");
  const [titleEn, setTitleEn] = useState(file.titleEn ?? "");
  const [skill, setSkill] = useState<DelfResourceSkill | null>(file.skill);
  const [levels, setLevels] = useState<DelfResourceLevel[]>(file.levels);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleLevel(level: DelfResourceLevel) {
    setLevels((prev) => (prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const result = await updateFileMeta(file.id, { titleUk, titleFr: titleFr || null, titleEn: titleEn || null, skill, levels });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setEditing(false);
    router.refresh();
  }

  async function handleView() {
    const result = await getFileViewUrl(file.storagePath, file.fileName);
    if (result.ok) window.open(result.url, "_blank", "noopener,noreferrer");
    else setError(result.error);
  }

  async function handleReplace(newFile: File) {
    setError(null);
    const invalid = await validatePdfFile(newFile);
    if (invalid === "type") {
      setError("Дозволені лише файли PDF");
      return;
    }
    if (invalid === "size") {
      setError("Файл завеликий. Максимум 20 МБ");
      return;
    }
    setSaving(true);
    try {
      const uploaded = await uploadPdfToR2(file.blockId, newFile);
      if (isPdfUploadError(uploaded)) {
        setError(uploaded.message);
        return;
      }
      const result = await replaceFileRecord({
        fileId: file.id,
        blockId: file.blockId,
        newFileId: uploaded.fileId,
        newFileName: newFile.name,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    } finally {
      setSaving(false);
      if (replaceInputRef.current) replaceInputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-[12px] border border-[#ecdfb0] bg-white px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]" style={{ background: "#f6e9e7", color: ROSE }}>
          <FileText size={18} aria-hidden="true" />
        </span>

        <button type="button" onClick={() => setEditing((v) => !v)} className="min-w-0 flex-1 text-left">
          <span className="block truncate text-[14px] font-bold text-[#1a1640]">{file.titleUk}</span>
          <span className="block text-[12px] text-[#55546b]">
            {file.skill ? `${file.skill} · ` : ""}
            {formatFileSize(file.sizeBytes)} · {levelsDisplayText(file.levels)}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-label="Редагувати файл"
            title="Редагувати файл"
            aria-pressed={editing}
            className={`${ICON_BTN} ${editing ? "border-transparent bg-[#4540c8] text-white" : "border-[#c9c7f0] bg-[#eeedfb] text-[#2e2a9a]"}`}
          >
            <Pencil size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onMove(-1)} disabled={!canMoveUp} aria-label="Перемістити вище" title="Вище" className={`${ICON_BTN} border-[#e4cf94] text-[#55546b] disabled:opacity-30`}>
            <ChevronUp size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={!canMoveDown} aria-label="Перемістити нижче" title="Нижче" className={`${ICON_BTN} border-[#e4cf94] text-[#55546b] disabled:opacity-30`}>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={handleView} aria-label="Переглянути" title="Переглянути" className={`${ICON_BTN} border-[#c9c7f0] bg-[#eeedfb] text-[#2e2a9a]`}>
            <Eye size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => replaceInputRef.current?.click()}
            aria-label="Замінити PDF новим файлом"
            title="Замінити PDF новим файлом"
            className={`${ICON_BTN} border-[#c9c7f0] bg-[#eeedfb] text-[#2e2a9a]`}
          >
            <Replace size={16} aria-hidden="true" />
          </button>
          <input
            ref={replaceInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleReplace(f);
            }}
          />
          <ConfirmForm
            action={async () => {
              await deleteFile(file.id);
              router.refresh();
            }}
            message="Файл буде видалено з бібліотеки й зі сховища назавжди. Продовжити?"
          >
            <SubmitButton
              pendingChildren="…"
              aria-label="Видалити файл"
              title="Видалити"
              className={`${ICON_BTN} delf-res-danger-btn`}
            >
              <Trash2 size={16} aria-hidden="true" />
            </SubmitButton>
          </ConfirmForm>
        </div>
      </div>

      {editing && (
        <div className="flex flex-col gap-3 border-t border-[#ecdfb0] pt-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label className={LABEL_TEXT}>Назва (uk)</label>
              <input value={titleUk} onChange={(e) => setTitleUk(e.target.value)} className={`${INPUT_BORDER} px-3 py-1.5 text-sm`} />
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL_TEXT}>Назва (fr)</label>
              <input value={titleFr} onChange={(e) => setTitleFr(e.target.value)} className={`${INPUT_BORDER} px-3 py-1.5 text-sm`} />
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL_TEXT}>Назва (en)</label>
              <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className={`${INPUT_BORDER} px-3 py-1.5 text-sm`} />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className={LABEL_TEXT}>Навичка</label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setSkill(null)} aria-pressed={skill === null} className="admin-pill admin-pill--level">
                <Check size={14} strokeWidth={3.2} className="admin-pill-check" aria-hidden="true" />
                Без навички
              </button>
              {DELF_RESOURCE_SKILLS.map((s) => (
                <button key={s} type="button" onClick={() => setSkill(s)} aria-pressed={skill === s} className="admin-pill admin-pill--level">
                  <Check size={14} strokeWidth={3.2} className="admin-pill-check" aria-hidden="true" />
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className={LABEL_TEXT}>Рівні</label>
            <div className="flex flex-wrap gap-2">
              {DELF_RESOURCE_LEVELS.map((level) => (
                <button key={level} type="button" onClick={() => toggleLevel(level)} aria-pressed={levels.includes(level)} className="admin-pill admin-pill--level">
                  <Check size={14} strokeWidth={3.2} className="admin-pill-check" aria-hidden="true" />
                  {level}
                </button>
              ))}
            </div>
            <div className="mt-1 flex flex-wrap gap-2">
              <button type="button" onClick={() => setLevels([])} className="admin-pill">
                Усі рівні
              </button>
              <button
                type="button"
                disabled={levels.length === 0}
                onClick={() => {
                  const lowest = DELF_RESOURCE_LEVELS.find((l) => levels.includes(l));
                  if (lowest) setLevels(levelsFromAndAbove(lowest));
                }}
                className="admin-pill disabled:opacity-40"
              >
                Від цього рівня й вище
              </button>
            </div>
            <p className={HINT_TEXT}>Поточно: {levelsSummary(levels)}</p>
          </div>

          {sections.length > 0 && (
            <div className="flex flex-col gap-1">
              <label className={LABEL_TEXT}>Підрозділ</label>
              <select
                value={file.sectionId ?? ""}
                onChange={async (e) => {
                  const result = await moveFileToSection(file.id, e.target.value || null);
                  if (result.ok) router.refresh();
                  else setError(result.error);
                }}
                className={`${INPUT_BORDER} px-3 py-1.5 text-sm`}
              >
                <option value="">Без підрозділу</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.titleUk}
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && <p className={HINT_TEXT}>{error}</p>}

          <div className="flex gap-2">
            <button type="button" onClick={handleSave} disabled={saving || !titleUk.trim()} className="admin-primary-pill disabled:opacity-50">
              {saving ? "Зберігаємо…" : "Зберегти"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="admin-pill">
              Скасувати
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
