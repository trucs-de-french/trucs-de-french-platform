"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronUp, ChevronDown, Pencil, Trash2 } from "lucide-react";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import type { ResourceLibraryBlock } from "@/lib/delf/resources";
import type { DelfResourceSection } from "@/lib/delf/resources-types";
import { updateSection, deleteSection, reorderFiles } from "./actions";
import { FileRow } from "./file-row";
import { UploadDropzone } from "./upload-dropzone";
import { LABEL_TEXT } from "@/lib/typography-styles";
import { INPUT_BORDER } from "@/lib/input-styles";

const ICON_BTN = "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border";

export function SectionCard({
  block,
  section,
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  block: ResourceLibraryBlock;
  section: DelfResourceSection;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [titleUk, setTitleUk] = useState(section.titleUk);
  const [titleFr, setTitleFr] = useState(section.titleFr ?? "");
  const [titleEn, setTitleEn] = useState(section.titleEn ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const files = block.files.filter((f) => f.sectionId === section.id);

  async function handleSave() {
    setSaving(true);
    setError(null);
    const result = await updateSection(section.id, { titleUk, titleFr: titleFr || null, titleEn: titleEn || null });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setEditing(false);
    router.refresh();
  }

  async function handleMoveFile(fileId: string, direction: -1 | 1) {
    const ids = files.map((f) => f.id);
    const index = ids.indexOf(fileId);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    const result = await reorderFiles(block.id, section.id, ids);
    if (result.ok) router.refresh();
  }

  return (
    <div className="delf-res-section-card flex flex-col gap-2.5 p-3">
      <div className="flex items-center gap-2">
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => onMove(-1)} disabled={!canMoveUp} aria-label="Перемістити підрозділ вище" title="Вище" className={`${ICON_BTN} border-[#e4cf94] text-[#55546b] disabled:opacity-30`}>
            <ChevronUp size={14} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={!canMoveDown} aria-label="Перемістити підрозділ нижче" title="Нижче" className={`${ICON_BTN} border-[#e4cf94] text-[#55546b] disabled:opacity-30`}>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
        </div>
        <p className="min-w-0 flex-1 truncate text-[13px] font-extrabold uppercase tracking-wide text-[#8a6a1f]">
          {section.titleUk}
        </p>
        <button type="button" onClick={() => setEditing((v) => !v)} aria-label="Перейменувати підрозділ" title="Перейменувати" className={`${ICON_BTN} border-[#c9c7f0] bg-[#eeedfb] text-[#2e2a9a]`}>
          <Pencil size={14} aria-hidden="true" />
        </button>
        <ConfirmForm
          action={async () => {
            await deleteSection(section.id);
            router.refresh();
          }}
          message="Підрозділ буде видалено, а його файли лишаться в блоці без підрозділу. Продовжити?"
        >
          <SubmitButton pendingChildren="…" aria-label="Видалити підрозділ" title="Видалити" className={`${ICON_BTN} delf-res-danger-btn`}>
            <Trash2 size={14} aria-hidden="true" />
          </SubmitButton>
        </ConfirmForm>
      </div>

      {editing && (
        <div className="flex flex-col gap-2 rounded-[10px] border border-[#ecdfb0] bg-white p-2.5">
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
          {error && <p className="text-xs text-[#9b4a44]">{error}</p>}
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

      {files.length > 0 && (
        <div className="flex flex-col gap-2">
          {files.map((file, i) => (
            <FileRow
              key={file.id}
              file={file}
              sections={block.sections}
              canMoveUp={i > 0}
              canMoveDown={i < files.length - 1}
              onMove={(direction) => handleMoveFile(file.id, direction)}
            />
          ))}
        </div>
      )}

      <UploadDropzone blockId={block.id} sectionId={section.id} />
    </div>
  );
}
