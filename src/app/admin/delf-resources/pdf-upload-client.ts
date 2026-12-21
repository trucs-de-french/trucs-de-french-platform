import { DELF_RESOURCE_MAX_BYTES } from "@/lib/delf/resources-types";
import { getResourceUploadUrl } from "./actions";

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

// Перші 5 байтів файлу МАЮТЬ бути "%PDF-" (задача "PDF only (content type
// application/pdf AND the first bytes are %PDF)") — перевіряється ТУТ, на
// клієнті, бо самі байти файлу тепер ідуть браузер -> R2 напряму
// (презентована PUT-URL), НІКОЛИ через наш сервер, тож сервер фізично не
// може прочитати перші байти перед аплоадом.
async function looksLikePdfBytes(file: File): Promise<boolean> {
  const buf = await file.slice(0, 5).arrayBuffer();
  const bytes = new Uint8Array(buf);
  return bytes.length === 5 && PDF_MAGIC.every((b, i) => bytes[i] === b);
}

export type PdfValidationError = "type" | "size";

export async function validatePdfFile(file: File): Promise<PdfValidationError | null> {
  const looksLikePdfName = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!looksLikePdfName || !(await looksLikePdfBytes(file))) return "type";
  if (file.size > DELF_RESOURCE_MAX_BYTES) return "size";
  return null;
}

export type PdfUploadError = { kind: "validation" | "action" | "network"; message: string };

// Презентована PUT (getResourceUploadUrl, server action) + сам PUT —
// спільний для нового файлу (upload-dropzone.tsx) і заміни (file-row.tsx):
// обидва лише просять R2-ключ під СВІЙ block_id, PUT'ять туди байти з
// Content-Type: application/pdf (МАЄ збігатися буквально з тим, що
// підписав сервер — інакше R2 відхилить підпис), і повертають лише
// {fileId, fileName} — вставку/заміну рядка БД робить окрема дія-виклик.
export async function uploadPdfToR2(blockId: string, file: File): Promise<{ fileId: string } | PdfUploadError> {
  const urlResult = await getResourceUploadUrl(blockId);
  if (!urlResult.ok) return { kind: "action", message: urlResult.error };

  try {
    const putResponse = await fetch(urlResult.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: file,
    });
    if (!putResponse.ok) return { kind: "network", message: "Не вдалося завантажити файл" };
  } catch {
    return { kind: "network", message: "Не вдалося завантажити файл" };
  }

  return { fileId: urlResult.fileId };
}

export function isPdfUploadError(value: { fileId: string } | PdfUploadError): value is PdfUploadError {
  return "kind" in value;
}
