"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronUp, ChevronDown, ChevronRight, Eye, EyeOff, Trash2, Check } from "lucide-react";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { DELF_RESOURCE_ICONS, type DelfResourceIcon } from "@/lib/delf/resources-types";
import { DELF_RESOURCE_ICON_COMPONENTS } from "@/lib/delf/resource-icons";
import type { ResourceLibraryBlock } from "@/lib/delf/resources";
import { updateBlock, toggleBlockPublished, deleteBlock, reorderSections, reorderFiles, createSection } from "./actions";
import { LangTitleDescFields, type LangTitleDescValue } from "./lang-title-desc-fields";
import { FileRow } from "./file-row";
import { UploadDropzone } from "./upload-dropzone";
import { SectionCard } from "./section-card";
import { LABEL_TEXT } from "@/lib/typography-styles";
import { INPUT_BORDER } from "@/lib/input-styles";

const ICON_BTN = "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border";

function blockToFormValue(block: ResourceLibraryBlock): LangTitleDescValue {
  return {
    titleUk: block.titleUk,
    titleFr: block.titleFr ?? "",
    titleEn: block.titleEn ?? "",
    descriptionUk: block.descriptionUk ?? "",
    descriptionFr: block.descriptionFr ?? "",
    descriptionEn: block.descriptionEn ?? "",
  };
}

export function BlockCard({
  block,
  expanded,
  onToggleExpand,
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  block: ResourceLibraryBlock;
  expanded: boolean;
  onToggleExpand: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState<LangTitleDescValue>(() => blockToFormValue(block));
  const [icon, setIcon] = useState<DelfResourceIcon>(block.icon);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creatingSection, setCreatingSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState("");

  const unsectionedFiles = block.files.filter((f) => f.sectionId === null);
  const IconComp = DELF_RESOURCE_ICON_COMPONENTS[block.icon];

  async function handleSave() {
    setSaving(true);
    setError(null);
    const result = await updateBlock(block.id, {
      titleUk: form.titleUk,
      titleFr: form.titleFr || null,
      titleEn: form.titleEn || null,
      descriptionUk: form.descriptionUk || null,
      descriptionFr: form.descriptionFr || null,
      descriptionEn: form.descriptionEn || null,
      icon,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function handleTogglePublish() {
    const result = await toggleBlockPublished(block.id, !block.isPublished);
    if (result.ok) router.refresh();
  }

  async function handleMoveFile(fileId: string, direction: -1 | 1) {
    const ids = unsectionedFiles.map((f) => f.id);
    const index = ids.indexOf(fileId);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    const result = await reorderFiles(block.id, null, ids);
    if (result.ok) router.refresh();
  }

  async function handleMoveSection(sectionId: string, direction: -1 | 1) {
    const ids = block.sections.map((s) => s.id);
    const index = ids.indexOf(sectionId);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    const result = await reorderSections(block.id, ids);
    if (result.ok) router.refresh();
  }

  async function handleCreateSection() {
    const titleUk = newSectionTitle.trim();
    if (!titleUk) return;
    const result = await createSection(block.id, { titleUk, titleFr: null, titleEn: null });
    if (result.ok) {
      setNewSectionTitle("");
      setCreatingSection(false);
      router.refresh();
    } else {
      setError(result.error);
    }
  }

  return (
    <div className="delf-res-block-card flex flex-col">
      <div className="flex items-center gap-3 p-4">
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => onMove(-1)} disabled={!canMoveUp} aria-label="Перемістити блок вище" title="Вище" className={`${ICON_BTN} border-[#e4cf94] text-[#55546b] disabled:opacity-30`}>
            <ChevronUp size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={!canMoveDown} aria-label="Перемістити блок нижче" title="Нижче" className={`${ICON_BTN} border-[#e4cf94] text-[#55546b] disabled:opacity-30`}>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </div>

        <button type="button" onClick={onToggleExpand} aria-expanded={expanded} aria-label={expanded ? "Згорнути блок" : "Розгорнути блок"} className="flex shrink-0 items-center justify-center text-[#55546b]">
          <ChevronRight size={20} className={`transition-transform ${expanded ? "rotate-90" : ""}`} aria-hidden="true" />
        </button>

        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]" style={{ background: "linear-gradient(160deg, #4b46da, #2f2c6b)", color: "#fff" }}>
          <IconComp size={20} aria-hidden="true" />
        </span>

        <button type="button" onClick={onToggleExpand} className="min-w-0 flex-1 text-left">
          <span className="block truncate text-[16px] font-extrabold text-[#1a1640]">{block.titleUk}</span>
          {block.titleFr && <span className="block truncate text-[12px] italic text-[#8a6a1f]">{block.titleFr}</span>}
        </button>

        <span className="admin-status-pill admin-status-pill--published shrink-0">
          {block.files.length} {block.files.length === 1 ? "файл" : "файлів"}
        </span>

        <button
          type="button"
          onClick={handleTogglePublish}
          className={`admin-status-pill shrink-0 ${block.isPublished ? "admin-status-pill--published" : "admin-status-pill--draft"}`}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}
        >
          {block.isPublished ? <Eye size={13} aria-hidden="true" /> : <EyeOff size={13} aria-hidden="true" />}
          {block.isPublished ? "Опубліковано" : "Чернетка"}
        </button>

        <ConfirmForm
          action={async () => {
            await deleteBlock(block.id);
            router.refresh();
          }}
          message="Блок, усі його підрозділи й файли (включно зі Storage) буде видалено назавжди. Продовжити?"
        >
          <SubmitButton pendingChildren="…" aria-label="Видалити блок" title="Видалити блок" className={`${ICON_BTN} delf-res-danger-btn`}>
            <Trash2 size={16} aria-hidden="true" />
          </SubmitButton>
        </ConfirmForm>
      </div>

      {expanded && (
        <div className="flex flex-col gap-4 border-t border-[#ecdfb0] p-4">
          <LangTitleDescFields value={form} onChange={setForm} withDescription idPrefix={`block-${block.id}`} />

          <div className="flex flex-col gap-1">
            <label className={LABEL_TEXT}>Іконка</label>
            <div className="flex flex-wrap gap-2">
              {DELF_RESOURCE_ICONS.map((name) => {
                const Comp = DELF_RESOURCE_ICON_COMPONENTS[name];
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setIcon(name)}
                    aria-pressed={icon === name}
                    aria-label={name}
                    title={name}
                    className="admin-pill"
                    style={{ width: 44, height: 44, padding: 0, borderRadius: 14 }}
                  >
                    <Comp size={18} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="text-xs text-[#9b4a44]">{error}</p>}

          <div>
            <button type="button" onClick={handleSave} disabled={saving || !form.titleUk.trim()} className="admin-primary-pill disabled:opacity-50">
              {saving ? "Зберігаємо…" : "Зберегти блок"}
            </button>
          </div>

          {unsectionedFiles.length > 0 && (
            <div className="flex flex-col gap-2">
              {unsectionedFiles.map((file, i) => (
                <FileRow
                  key={file.id}
                  file={file}
                  sections={block.sections}
                  canMoveUp={i > 0}
                  canMoveDown={i < unsectionedFiles.length - 1}
                  onMove={(direction) => handleMoveFile(file.id, direction)}
                />
              ))}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <p className={LABEL_TEXT}>Додати файл без підрозділу</p>
            <UploadDropzone blockId={block.id} sectionId={null} />
          </div>

          {block.sections.length > 0 && (
            <div className="flex flex-col gap-3">
              {block.sections.map((section, i) => (
                <SectionCard
                  key={section.id}
                  block={block}
                  section={section}
                  canMoveUp={i > 0}
                  canMoveDown={i < block.sections.length - 1}
                  onMove={(direction) => handleMoveSection(section.id, direction)}
                />
              ))}
            </div>
          )}

          {creatingSection ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="Назва підрозділу (укр.)"
                className={`${INPUT_BORDER} px-3 py-2 text-sm`}
              />
              <button type="button" onClick={handleCreateSection} disabled={!newSectionTitle.trim()} className="admin-primary-pill disabled:opacity-50">
                <Check size={14} aria-hidden="true" />
                Додати
              </button>
              <button type="button" onClick={() => setCreatingSection(false)} className="admin-pill">
                Скасувати
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setCreatingSection(true)} className="admin-pill" style={{ alignSelf: "flex-start" }}>
              + Додати підрозділ
            </button>
          )}
        </div>
      )}
    </div>
  );
}
