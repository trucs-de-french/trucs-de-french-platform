"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, RotateCcw } from "lucide-react";
import { createFileRecord } from "./actions";
import { validatePdfFile, uploadPdfToR2, isPdfUploadError } from "./pdf-upload-client";
import {
  BULK_UPLOAD_MAX_FILES,
  LEVEL_PRESET_OPTIONS,
  SKILL_PRESET_OPTIONS,
  sortFilesNaturally,
  deriveTitleFromFileName,
  levelPresetToLevels,
  runWithConcurrency,
  type LevelPresetValue,
} from "./bulk-upload-helpers";
import type { DelfResourceSkill } from "@/lib/delf/resources-types";
import { HINT_TEXT, LABEL_TEXT } from "@/lib/typography-styles";
import { INPUT_BORDER } from "@/lib/input-styles";

type EntryStatus = "waiting" | "uploading" | "done" | "error";
type FileEntry = { id: string; file: File; status: EntryStatus; error?: string };
type UploadOutcome = { ok: true; fileId: string } | { ok: false; error: string };

// Браузер -> R2 напряму (презентована PUT-URL, pdf-upload-client.ts) —
// масове завантаження (задача "bulk upload in the admin DELF resources
// library"): байти PUT'яться з обмеженою паралельністю (runWithConcurrency,
// 3 одночасно), а вставка рядків БД (createFileRecord) іде СТРОГО
// послідовно у натуральному порядку назв файлів ОДИН ЗА ОДНИМ — її
// позиція (count-then-insert у самій дії) тоді природно йде 0,1,2...
// у тому ж порядку, без окремого параметра позиції.
export function UploadDropzone({ blockId, sectionId }: { blockId: string; sectionId: string | null }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [running, setRunning] = useState(false);
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [capNotice, setCapNotice] = useState<string | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [levelPreset, setLevelPreset] = useState<LevelPresetValue>("all");
  const [skillPreset, setSkillPreset] = useState<DelfResourceSkill | "none">("none");

  function updateEntry(id: string, patch: Partial<FileEntry>) {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }

  // Лише PUT байтів у R2 — без вставки рядка (та йде окремо, послідовно,
  // у processEntry нижче).
  async function uploadOnly(entry: FileEntry): Promise<UploadOutcome> {
    const invalid = await validatePdfFile(entry.file);
    if (invalid === "type") return { ok: false, error: "Не PDF чи пошкоджений файл" };
    if (invalid === "size") return { ok: false, error: "Файл завеликий (максимум 20 МБ)" };

    const uploaded = await uploadPdfToR2(blockId, entry.file);
    if (isPdfUploadError(uploaded)) return { ok: false, error: uploaded.message };
    return { ok: true, fileId: uploaded.fileId };
  }

  async function startBatch(selected: File[]) {
    if (running || selected.length === 0) return;

    let sorted = sortFilesNaturally(selected);
    if (sorted.length > BULK_UPLOAD_MAX_FILES) {
      setCapNotice(`Вибрано ${sorted.length} файлів — завантажено буде лише перші ${BULK_UPLOAD_MAX_FILES} за назвою`);
      sorted = sorted.slice(0, BULK_UPLOAD_MAX_FILES);
    } else {
      setCapNotice(null);
    }

    const batch: FileEntry[] = sorted.map((file) => ({ id: crypto.randomUUID(), file, status: "waiting" }));
    setEntries(batch);
    setRunning(true);

    const presetLevels = levelPresetToLevels(levelPreset);
    const presetSkill = skillPreset === "none" ? null : skillPreset;

    const uploadOutcomes = await runWithConcurrency(batch, 3, async (entry) => {
      updateEntry(entry.id, { status: "uploading" });
      return uploadOnly(entry);
    });

    let successCount = 0;
    for (let i = 0; i < batch.length; i++) {
      const entry = batch[i];
      const outcome = uploadOutcomes[i];
      if (!outcome.ok) {
        updateEntry(entry.id, { status: "error", error: outcome.error });
        continue;
      }
      const result = await createFileRecord({
        blockId,
        sectionId,
        fileId: outcome.fileId,
        fileName: entry.file.name,
        titleUk: deriveTitleFromFileName(entry.file.name),
        skill: presetSkill,
        levels: presetLevels,
      });
      if (result.ok) {
        successCount++;
        updateEntry(entry.id, { status: "done" });
      } else {
        updateEntry(entry.id, { status: "error", error: result.error });
      }
    }

    setRunning(false);
    if (inputRef.current) inputRef.current.value = "";
    if (successCount > 0) router.refresh();
  }

  async function retryEntry(entryId: string) {
    const entry = entries.find((e) => e.id === entryId);
    if (!entry || running) return;

    updateEntry(entryId, { status: "uploading", error: undefined });
    const outcome = await uploadOnly(entry);
    if (!outcome.ok) {
      updateEntry(entryId, { status: "error", error: outcome.error });
      return;
    }
    const result = await createFileRecord({
      blockId,
      sectionId,
      fileId: outcome.fileId,
      fileName: entry.file.name,
      titleUk: deriveTitleFromFileName(entry.file.name),
      skill: skillPreset === "none" ? null : skillPreset,
      levels: levelPresetToLevels(levelPreset),
    });
    if (result.ok) {
      updateEntry(entryId, { status: "done" });
      router.refresh();
    } else {
      updateEntry(entryId, { status: "error", error: result.error });
    }
  }

  const finished = !running && entries.length > 0;
  const doneCount = entries.filter((e) => e.status === "done").length;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setPresetsOpen((v) => !v)}
          aria-expanded={presetsOpen}
          className="flex items-center gap-1.5 self-start text-[12px] font-bold text-[#55546b]"
        >
          <ChevronDown size={14} className={`transition-transform ${presetsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
          Параметри для цих файлів
        </button>

        {presetsOpen && (
          <div className="grid grid-cols-1 gap-2 rounded-[10px] border border-[#ecdfb0] bg-white p-2.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className={LABEL_TEXT}>Рівні</label>
              <select
                value={levelPreset}
                onChange={(e) => setLevelPreset(e.target.value as LevelPresetValue)}
                disabled={running}
                className={`${INPUT_BORDER} px-3 py-1.5 text-sm`}
              >
                {LEVEL_PRESET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL_TEXT}>Навичка</label>
              <select
                value={skillPreset}
                onChange={(e) => setSkillPreset(e.target.value as DelfResourceSkill | "none")}
                disabled={running}
                className={`${INPUT_BORDER} px-3 py-1.5 text-sm`}
              >
                {SKILL_PRESET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      <div
        onDragOver={(e: DragEvent) => {
          e.preventDefault();
          if (!running) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          setDragOver(false);
          if (running) return;
          void startBatch(Array.from(e.dataTransfer.files ?? []));
        }}
        className={`flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-[14px] border-2 border-dashed px-4 py-3 text-center transition-colors ${
          running ? "cursor-not-allowed border-[#e4cf94] bg-[#f8f3e4] opacity-60" : dragOver ? "border-[#4540c8] bg-[#eeedfb]" : "border-[#d9b765] bg-[rgba(251,243,217,0.5)]"
        }`}
      >
        <p className="text-[13px] font-semibold text-[#55546b]">
          {running ? (
            "Завантажуємо…"
          ) : (
            <>
              Перетягніть PDF сюди або{" "}
              <button type="button" onClick={() => inputRef.current?.click()} className="font-bold text-[#4540c8] underline">
                оберіть файли
              </button>
              . До 20 МБ, до {BULK_UPLOAD_MAX_FILES} файлів за раз.
            </>
          )}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          multiple
          disabled={running}
          className="hidden"
          onChange={(e) => {
            void startBatch(Array.from(e.target.files ?? []));
          }}
        />
      </div>

      {capNotice && <p className={HINT_TEXT}>{capNotice}</p>}

      {entries.length > 0 && (
        <div className="flex flex-col gap-1 rounded-[10px] border border-[#ecdfb0] bg-white p-2 text-[12px]">
          {entries.map((entry) => (
            <div key={entry.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-0.5">
              <span className="min-w-0 max-w-full truncate text-[#1a1640]">{entry.file.name}</span>
              <span
                className={`min-w-0 break-words ${
                  entry.status === "done"
                    ? "text-[#2e2a9a]"
                    : entry.status === "error"
                      ? "text-[#9b4a44]"
                      : "text-[#8a6a1f]"
                }`}
              >
                {entry.status === "waiting" && "очікує"}
                {entry.status === "uploading" && "завантажується"}
                {entry.status === "done" && "готово"}
                {entry.status === "error" && `помилка: ${entry.error}`}
              </span>
              {entry.status === "error" && !running && (
                <button
                  type="button"
                  onClick={() => retryEntry(entry.id)}
                  aria-label="Спробувати ще раз"
                  title="Спробувати ще раз"
                  className="flex shrink-0 items-center gap-1 rounded-full border border-[#c9c7f0] bg-[#eeedfb] px-2 py-0.5 text-[11px] font-bold text-[#2e2a9a]"
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  Спробувати ще раз
                </button>
              )}
            </div>
          ))}
          {finished && <p className={`${HINT_TEXT} mt-1`}>Додано {doneCount} з {entries.length} файлів</p>}
        </div>
      )}
    </div>
  );
}
