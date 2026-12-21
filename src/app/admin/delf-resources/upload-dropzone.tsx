"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { createFileRecord } from "./actions";
import { validatePdfFile, uploadPdfToR2, isPdfUploadError } from "./pdf-upload-client";
import { HINT_TEXT } from "@/lib/typography-styles";

// Браузер -> R2 напряму (презентована PUT-URL, pdf-upload-client.ts;
// задача "move the file storage... to Cloudflare R2" — було Supabase
// Storage, сесія викладача): клієнт сам валідує тип/розмір/перші байти ДО
// аплоаду, вставляє рядок лише ПІСЛЯ успішного PUT (createFileRecord,
// яка сама звіряє реальний розмір об'єкта в R2 і прибирає його, якщо
// insert провалився) — нічого "наполовину" не лишається.
export function UploadDropzone({ blockId, sectionId }: { blockId: string; sectionId: string | null }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    const invalid = await validatePdfFile(file);
    if (invalid === "type") {
      setError("Дозволені лише файли PDF");
      return;
    }
    if (invalid === "size") {
      setError("Файл завеликий. Максимум 20 МБ");
      return;
    }

    setBusy(true);
    try {
      const uploaded = await uploadPdfToR2(blockId, file);
      if (isPdfUploadError(uploaded)) {
        setError(uploaded.message);
        return;
      }

      const titleUk = file.name.replace(/\.pdf$/i, "") || file.name;
      const result = await createFileRecord({
        blockId,
        sectionId,
        fileId: uploaded.fileId,
        fileName: file.name,
        titleUk,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }

      router.refresh();
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div
        onDragOver={(e: DragEvent) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
        className={`flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-[14px] border-2 border-dashed px-4 py-3 text-center transition-colors ${
          dragOver ? "border-[#4540c8] bg-[#eeedfb]" : "border-[#d9b765] bg-[rgba(251,243,217,0.5)]"
        }`}
      >
        <p className="text-[13px] font-semibold text-[#55546b]">
          {busy ? (
            "Завантажуємо…"
          ) : (
            <>
              Перетягніть PDF сюди або{" "}
              <button type="button" onClick={() => inputRef.current?.click()} className="font-bold text-[#4540c8] underline">
                оберіть файл
              </button>
              . До 20 МБ.
            </>
          )}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
      </div>
      {error && <p className={HINT_TEXT}>{error}</p>}
    </div>
  );
}
