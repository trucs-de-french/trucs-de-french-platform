"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { DELF_RESOURCE_BUCKET, DELF_RESOURCE_MAX_BYTES } from "@/lib/delf/resources-types";
import { createFileRecord } from "./actions";
import { HINT_TEXT } from "@/lib/typography-styles";

// Браузер -> Storage напряму (сесія викладача, teacher-політика на
// storage.objects, 0086) — той самий принцип, що profile-card.tsx
// (аватар): клієнт сам валідує тип/розмір ДО аплоаду, вставляє рядок лише
// ПІСЛЯ успішного аплоаду (createFileRecord), і сам прибирає щойно
// завантажений об'єкт, якщо вставка рядка провалилась — нічого
// "наполовину" не лишається.
export function UploadDropzone({ blockId, sectionId }: { blockId: string; sectionId: string | null }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    const looksLikePdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!looksLikePdf) {
      setError("Дозволені лише файли PDF");
      return;
    }
    if (file.size > DELF_RESOURCE_MAX_BYTES) {
      setError("Файл завеликий. Максимум 20 МБ");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const fileId = crypto.randomUUID();
      const storagePath = `${blockId}/${fileId}.pdf`;

      const { error: uploadError } = await supabase.storage
        .from(DELF_RESOURCE_BUCKET)
        .upload(storagePath, file, { contentType: "application/pdf" });
      if (uploadError) {
        setError("Не вдалося завантажити файл");
        return;
      }

      const titleUk = file.name.replace(/\.pdf$/i, "") || file.name;
      const result = await createFileRecord({
        blockId,
        sectionId,
        storagePath,
        fileName: file.name,
        sizeBytes: file.size,
        titleUk,
      });
      if (!result.ok) {
        await supabase.storage.from(DELF_RESOURCE_BUCKET).remove([storagePath]);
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
