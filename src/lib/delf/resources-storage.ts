import "server-only";
import { buildPresignedUploadUrl, buildPresignedDownloadUrl, deleteR2Object, headR2Object } from "@/lib/r2-client";

// Сховище для спільної бібліотеки матеріалів DELF — Cloudflare R2, НЕ
// Supabase Storage (задача "move the file storage... to Cloudflare R2"):
// приватний бакет, без публічного URL/кастомного домену, той самий
// AwsClient (@/lib/r2-client, aws4fetch), що вже обслуговує task-audio/
// task-images/task-html-games — жодного другого S3-клієнта тут немає.
//
// Ключ об'єкта лишається РІВНО {block_id}/{file_id}.pdf (той самий формат,
// що колонка delf_resource_files.storage_path уже зберігає із часів
// Supabase Storage, 0086_delf_resources.sql) — міграція сховища НІЧОГО в
// БД не змінює.
const BUCKET = process.env.R2_DELF_RESOURCES_BUCKET || "delf-resources";

export function resourceObjectKey(blockId: string, fileId: string): string {
  return `${blockId}/${fileId}.pdf`;
}

// RFC 5987 Content-Disposition: ASCII filename як фолбек (не-ASCII символи
// замінені на "_", лапки/бекслеші прибрані) + filename*=UTF-8''<percent-
// encoded> для браузерів, що розуміють розширений синтаксис (усі сучасні).
function contentDispositionHeader(disposition: "attachment" | "inline", fileName: string): string {
  const asciiFallback = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "file.pdf";
  const encoded = encodeURIComponent(fileName)
    .replace(/['()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/\*/g, "%2A");
  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

// Презентована PUT-URL (браузер підписує НІЧОГО сам — підпис уже в query
// самої URL) — та сама конвенція, що вже встановлена для task-audio/
// task-images/task-html-games (/api/r2-upload-url, src/lib/r2-client.ts):
// великий файл (до 20 МБ, DELF_RESOURCE_MAX_BYTES) іде браузер -> R2
// НАПРЯМУ, НЕ через наш сервер — уникає ліміту тіла Next.js Server Action
// (типово 1 МБ, next.config.ts тут його не піднімає) і Netlify Functions.
// Викликається лише з teacher-гейтованого server action (actions.ts), не
// напряму з клієнта.
export async function createResourceUploadUrl(
  blockId: string,
  fileId: string,
  ttlSeconds = 300
): Promise<{ uploadUrl: string; key: string }> {
  const key = resourceObjectKey(blockId, fileId);
  const uploadUrl = await buildPresignedUploadUrl(BUCKET, key, "application/pdf", ttlSeconds);
  return { uploadUrl, key };
}

// Реальний розмір щойно завантаженого об'єкта — HEAD (headR2Object,
// @/lib/r2-client), НЕ довіряємо size_bytes, який принесе клієнт: той
// самий принцип, що "размір береться з Storage" у попередній версії на
// Supabase Storage (там size перевірявся через сам API завантаження).
// null — об'єкта ще нема (аплоад не встиг/провалився).
export async function getResourceObjectSize(key: string): Promise<number | null> {
  const info = await headR2Object(BUCKET, key);
  return info ? info.size : null;
}

// Видалення об'єкта — пряме (не presigned) authenticated DELETE з сервера
// (deleteR2Object, @/lib/r2-client) — викликачі (actions.ts) самі
// вирішують порядок "рядок БД спершу, об'єкт потім" і best-effort
// логування провалу (задача, п.3).
export async function deleteResourceObject(key: string): Promise<void> {
  await deleteR2Object(BUCKET, key);
}

// Підписаний GET на 60с (дефолт) з Response-Content-Disposition/-Type —
// студентський download-роут і адмінський "Переглянути" (inline) обидва
// йдуть через цю саму функцію, лише з іншим disposition.
export async function createResourceDownloadUrl(
  path: string,
  fileName: string,
  disposition: "attachment" | "inline",
  ttlSeconds = 60
): Promise<string> {
  return buildPresignedDownloadUrl(BUCKET, path, {
    expiresInSeconds: ttlSeconds,
    responseContentDisposition: contentDispositionHeader(disposition, fileName),
    responseContentType: "application/pdf",
  });
}
