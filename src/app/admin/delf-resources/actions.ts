"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/auth/require-teacher";
import {
  DELF_RESOURCE_ICONS,
  DELF_RESOURCE_LEVELS,
  DELF_RESOURCE_MAX_BYTES,
  DELF_RESOURCE_SKILLS,
  type DelfResourceIcon,
  type DelfResourceLevel,
  type DelfResourceSkill,
} from "@/lib/delf/resources-types";
import {
  createResourceUploadUrl,
  createResourceDownloadUrl,
  deleteResourceObject,
  getResourceObjectSize,
  resourceObjectKey,
} from "@/lib/delf/resources-storage";

export type ActionResult = { ok: true } | { ok: false; error: string };

const PATH = "/admin/delf-resources";
const NO_ACCESS = "Немає доступу";

function isIcon(value: unknown): value is DelfResourceIcon {
  return typeof value === "string" && (DELF_RESOURCE_ICONS as string[]).includes(value);
}
function isSkill(value: unknown): value is DelfResourceSkill {
  return typeof value === "string" && (DELF_RESOURCE_SKILLS as string[]).includes(value);
}
// Клієнт шле лише DELF_RESOURCE_LEVELS (A1-B2), але formData завжди
// довільний текст з мережі — фільтруємо, не довіряємо (той самий принцип,
// що extractLevels у admin/courses/actions.ts).
function validLevels(raw: unknown): DelfResourceLevel[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<string>(DELF_RESOURCE_LEVELS);
  return raw.filter((v): v is DelfResourceLevel => typeof v === "string" && allowed.has(v));
}

// ============================================================================
// Блоки
// ============================================================================

export type BlockInput = {
  titleUk: string;
  titleFr: string | null;
  titleEn: string | null;
  descriptionUk: string | null;
  descriptionFr: string | null;
  descriptionEn: string | null;
  icon: string;
};

function sanitizeBlockInput(
  input: BlockInput
): { ok: false; error: string } | { ok: true; value: Required<BlockInput> } {
  const titleUk = input.titleUk.trim();
  if (!titleUk) return { ok: false, error: "Назва блоку (укр.) обов'язкова" };
  if (!isIcon(input.icon)) return { ok: false, error: "Недійсна іконка блоку" };
  return {
    ok: true,
    value: {
      titleUk,
      titleFr: input.titleFr?.trim() || null,
      titleEn: input.titleEn?.trim() || null,
      descriptionUk: input.descriptionUk?.trim() || null,
      descriptionFr: input.descriptionFr?.trim() || null,
      descriptionEn: input.descriptionEn?.trim() || null,
      icon: input.icon,
    },
  };
}

export async function createBlock(input: BlockInput): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const sanitized = sanitizeBlockInput(input);
  if (!sanitized.ok) return sanitized;

  const { count } = await supabase
    .from("delf_resource_blocks")
    .select("id", { count: "exact", head: true });

  const { error } = await supabase.from("delf_resource_blocks").insert({
    title_uk: sanitized.value.titleUk,
    title_fr: sanitized.value.titleFr,
    title_en: sanitized.value.titleEn,
    description_uk: sanitized.value.descriptionUk,
    description_fr: sanitized.value.descriptionFr,
    description_en: sanitized.value.descriptionEn,
    icon: sanitized.value.icon,
    position: count ?? 0,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath(PATH);
  return { ok: true };
}

export async function updateBlock(blockId: string, input: BlockInput): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const sanitized = sanitizeBlockInput(input);
  if (!sanitized.ok) return sanitized;

  const { error } = await supabase
    .from("delf_resource_blocks")
    .update({
      title_uk: sanitized.value.titleUk,
      title_fr: sanitized.value.titleFr,
      title_en: sanitized.value.titleEn,
      description_uk: sanitized.value.descriptionUk,
      description_fr: sanitized.value.descriptionFr,
      description_en: sanitized.value.descriptionEn,
      icon: sanitized.value.icon,
    })
    .eq("id", blockId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(PATH);
  return { ok: true };
}

export async function toggleBlockPublished(blockId: string, next: boolean): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { error } = await supabase
    .from("delf_resource_blocks")
    .update({ is_published: next })
    .eq("id", blockId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(PATH);
  return { ok: true };
}

// Видаляє блок: спершу СПИСОК шляхів усіх його об'єктів (read-only, поки
// рядки ще існують — після delete рядків storage_path уже ніде прочитати),
// потім сам рядок блоку (cascade прибирає delf_resource_sections/
// delf_resource_files у БД самостійно), і лише ПІСЛЯ ЦЬОГО видаляє самі
// об'єкти з R2 — той самий порядок "рядок спершу, об'єкт потім", що
// deleteFile нижче. Провал видалення одного об'єкта R2 НЕ блокує решту —
// best-effort, лише логування (задача, п.3): осиротілий об'єкт у
// приватному бакеті без відповідного рядка БД нешкідливий, лише місце.
export async function deleteBlock(blockId: string): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { data: files } = await supabase
    .from("delf_resource_files")
    .select("storage_path")
    .eq("block_id", blockId);
  const paths = (files ?? []).map((f) => f.storage_path as string);

  const { error } = await supabase.from("delf_resource_blocks").delete().eq("id", blockId);
  if (error) return { ok: false, error: error.message };

  await Promise.all(
    paths.map(async (path) => {
      try {
        await deleteResourceObject(path);
      } catch (err) {
        console.error(`deleteBlock: не вдалося видалити об'єкт R2 ${path}:`, err);
      }
    })
  );

  revalidatePath(PATH);
  return { ok: true };
}

export async function reorderBlocks(orderedBlockIds: string[]): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const results = await Promise.all(
    orderedBlockIds.map((id, index) =>
      supabase.from("delf_resource_blocks").update({ position: index }).eq("id", id)
    )
  );
  const dbError = results.find((r) => r.error)?.error;
  if (dbError) return { ok: false, error: dbError.message };

  revalidatePath(PATH);
  return { ok: true };
}

// ============================================================================
// Секції
// ============================================================================

export type SectionInput = { titleUk: string; titleFr: string | null; titleEn: string | null };

export async function createSection(blockId: string, input: SectionInput): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const titleUk = input.titleUk.trim();
  if (!titleUk) return { ok: false, error: "Назва підрозділу (укр.) обов'язкова" };

  const { count } = await supabase
    .from("delf_resource_sections")
    .select("id", { count: "exact", head: true })
    .eq("block_id", blockId);

  const { error } = await supabase.from("delf_resource_sections").insert({
    block_id: blockId,
    title_uk: titleUk,
    title_fr: input.titleFr?.trim() || null,
    title_en: input.titleEn?.trim() || null,
    position: count ?? 0,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath(PATH);
  return { ok: true };
}

export async function updateSection(sectionId: string, input: SectionInput): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const titleUk = input.titleUk.trim();
  if (!titleUk) return { ok: false, error: "Назва підрозділу (укр.) обов'язкова" };

  const { error } = await supabase
    .from("delf_resource_sections")
    .update({
      title_uk: titleUk,
      title_fr: input.titleFr?.trim() || null,
      title_en: input.titleEn?.trim() || null,
    })
    .eq("id", sectionId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(PATH);
  return { ok: true };
}

// Лише рядок секції — файли лишаються в блоці, section_id очищується
// автоматично (composite FK ... on delete set null (section_id), 0086).
export async function deleteSection(sectionId: string): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { error } = await supabase.from("delf_resource_sections").delete().eq("id", sectionId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(PATH);
  return { ok: true };
}

export async function reorderSections(blockId: string, orderedSectionIds: string[]): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const results = await Promise.all(
    orderedSectionIds.map((id, index) =>
      supabase.from("delf_resource_sections").update({ position: index }).eq("id", id).eq("block_id", blockId)
    )
  );
  const dbError = results.find((r) => r.error)?.error;
  if (dbError) return { ok: false, error: dbError.message };

  revalidatePath(PATH);
  return { ok: true };
}

// ============================================================================
// Файли
// ============================================================================

export type FileMetaInput = {
  titleUk: string;
  titleFr: string | null;
  titleEn: string | null;
  skill: string | null;
  levels: string[];
};

// Презентована PUT-URL для НОВОГО об'єкта — викликається teacher-
// гейтованою дією ПЕРЕД тим, як браузер сам PUT'ить байти напряму в R2
// (upload-dropzone.tsx): наш сервер ніколи не бачить самі байти файлу
// (до 20 МБ — уникає ліміту тіла Server Action/Netlify Functions).
// fileId тут — ЛИШЕ ідентифікатор ОБ'ЄКТА в ключі {block_id}/{file_id}.pdf,
// не id майбутнього рядка БД (той рядок отримає ВЛАСНИЙ gen_random_uuid()
// при insert у createFileRecord нижче, той самий принцип, що був і на
// Supabase Storage).
export async function getResourceUploadUrl(
  blockId: string
): Promise<{ ok: true; fileId: string; uploadUrl: string } | { ok: false; error: string }> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };

  const fileId = crypto.randomUUID();
  try {
    const { uploadUrl } = await createResourceUploadUrl(blockId, fileId);
    return { ok: true, fileId, uploadUrl };
  } catch (err) {
    console.error("getResourceUploadUrl: не вдалося підписати URL", err);
    return { ok: false, error: "Не вдалося підготувати завантаження" };
  }
}

// Викликається ПІСЛЯ успішного браузерного PUT в R2 (upload-dropzone.tsx)
// — звіряє, що об'єкт справді там і в межах ліміту (HEAD, НЕ довіряємо
// клієнтському size), потім вставляє рядок. title_uk за замовчуванням =
// оригінальна назва файлу без розширення (клієнт передає як titleUk).
export async function createFileRecord(params: {
  blockId: string;
  sectionId: string | null;
  fileId: string;
  fileName: string;
  titleUk: string;
  // Опційні пресети для масового завантаження (задача "bulk upload") —
  // single-file виклики (upload-dropzone.tsx, старий шлях) їх просто не
  // передають, тож behaviour лишається рівно тим самим (null/[]).
  skill?: DelfResourceSkill | null;
  levels?: DelfResourceLevel[];
}): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  if (params.skill !== undefined && params.skill !== null && !isSkill(params.skill)) {
    return { ok: false, error: "Недійсна навичка" };
  }

  const storagePath = resourceObjectKey(params.blockId, params.fileId);
  const sizeBytes = await getResourceObjectSize(storagePath);
  if (sizeBytes === null) return { ok: false, error: "Файл не знайдено у сховищі після завантаження" };
  if (sizeBytes > DELF_RESOURCE_MAX_BYTES) {
    await deleteResourceObject(storagePath).catch(() => {});
    return { ok: false, error: "Файл завеликий. Максимум 20 МБ" };
  }

  // Викликачі в пакеті (bulk-upload-helpers.ts) чекають на завершення
  // ЦЬОГО insert, перш ніж викликати наступний у відсортованому порядку —
  // count тут щоразу бачить уже вставлені рядки попередніх файлів пакету,
  // тож position природно йде 0,1,2... у порядку файлів, без окремого
  // параметра позиції.
  const { count } = await supabase
    .from("delf_resource_files")
    .select("id", { count: "exact", head: true })
    .eq("block_id", params.blockId);

  const { error } = await supabase.from("delf_resource_files").insert({
    block_id: params.blockId,
    section_id: params.sectionId,
    title_uk: params.titleUk,
    storage_path: storagePath,
    file_name: params.fileName,
    size_bytes: sizeBytes,
    skill: params.skill ?? null,
    levels: validLevels(params.levels ?? []),
    position: count ?? 0,
  });
  if (error) {
    await deleteResourceObject(storagePath).catch((err) =>
      console.error(`createFileRecord: не вдалося прибрати об'єкт ${storagePath} після провалу insert:`, err)
    );
    return { ok: false, error: error.message };
  }

  revalidatePath(PATH);
  return { ok: true };
}

export async function updateFileMeta(fileId: string, input: FileMetaInput): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const titleUk = input.titleUk.trim();
  if (!titleUk) return { ok: false, error: "Назва файлу (укр.) обов'язкова" };
  if (input.skill !== null && !isSkill(input.skill)) return { ok: false, error: "Недійсна навичка" };

  const { error } = await supabase
    .from("delf_resource_files")
    .update({
      title_uk: titleUk,
      title_fr: input.titleFr?.trim() || null,
      title_en: input.titleEn?.trim() || null,
      skill: input.skill,
      levels: validLevels(input.levels),
    })
    .eq("id", fileId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(PATH);
  return { ok: true };
}

export async function toggleFilePublished(fileId: string, next: boolean): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { error } = await supabase.from("delf_resource_files").update({ is_published: next }).eq("id", fileId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(PATH);
  return { ok: true };
}

export async function moveFileToSection(fileId: string, sectionId: string | null): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { error } = await supabase
    .from("delf_resource_files")
    .update({ section_id: sectionId })
    .eq("id", fileId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(PATH);
  return { ok: true };
}

// Замінити файл: клієнт уже PUT'нув НОВИЙ об'єкт у R2 (новий file id у
// ключі, getResourceUploadUrl вище + upload-dropzone.tsx/file-row.tsx) —
// порядок "новий об'єкт спершу, рядок, старий об'єкт насамкінець" (задача,
// п.3): тут звіряємо реальний розмір нового об'єкта (HEAD, не довіряємо
// клієнту), оновлюємо рядок, і лише ПІСЛЯ УСПІШНОГО update видаляємо
// СТАРИЙ об'єкт. Якщо update провалився — прибираємо щойно завантажений
// новий об'єкт (рядок далі вказує на старий, робочий файл).
export async function replaceFileRecord(params: {
  fileId: string;
  blockId: string;
  newFileId: string;
  newFileName: string;
}): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const newStoragePath = resourceObjectKey(params.blockId, params.newFileId);
  const newSizeBytes = await getResourceObjectSize(newStoragePath);
  if (newSizeBytes === null) return { ok: false, error: "Новий файл не знайдено у сховищі після завантаження" };
  if (newSizeBytes > DELF_RESOURCE_MAX_BYTES) {
    await deleteResourceObject(newStoragePath).catch(() => {});
    return { ok: false, error: "Файл завеликий. Максимум 20 МБ" };
  }

  const { data: existing } = await supabase
    .from("delf_resource_files")
    .select("storage_path")
    .eq("id", params.fileId)
    .single();
  const oldPath = existing?.storage_path as string | undefined;

  const { error } = await supabase
    .from("delf_resource_files")
    .update({
      storage_path: newStoragePath,
      file_name: params.newFileName,
      size_bytes: newSizeBytes,
    })
    .eq("id", params.fileId);
  if (error) {
    await deleteResourceObject(newStoragePath).catch(() => {});
    return { ok: false, error: error.message };
  }

  if (oldPath) {
    try {
      await deleteResourceObject(oldPath);
    } catch (err) {
      console.error(`replaceFileRecord: не вдалося видалити старий об'єкт ${oldPath}:`, err);
    }
  }

  revalidatePath(PATH);
  return { ok: true };
}

export async function deleteFile(fileId: string): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { data: existing } = await supabase
    .from("delf_resource_files")
    .select("storage_path")
    .eq("id", fileId)
    .single();

  const { error } = await supabase.from("delf_resource_files").delete().eq("id", fileId);
  if (error) return { ok: false, error: error.message };

  if (existing?.storage_path) {
    try {
      await deleteResourceObject(existing.storage_path as string);
    } catch (err) {
      console.error(`deleteFile: не вдалося видалити об'єкт ${existing.storage_path}:`, err);
    }
  }

  revalidatePath(PATH);
  return { ok: true };
}

export async function reorderFiles(
  blockId: string,
  sectionId: string | null,
  orderedFileIds: string[]
): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const results = await Promise.all(
    orderedFileIds.map((id, index) => {
      let query = supabase
        .from("delf_resource_files")
        .update({ position: index })
        .eq("id", id)
        .eq("block_id", blockId);
      query = sectionId === null ? query.is("section_id", null) : query.eq("section_id", sectionId);
      return query;
    })
  );
  const dbError = results.find((r) => r.error)?.error;
  if (dbError) return { ok: false, error: dbError.message };

  revalidatePath(PATH);
  return { ok: true };
}

// Короткоживуче (60с) підписане посилання для "Переглянути" (inline, не
// attachment — відкривається в новій вкладці, не завантажується) —
// teacher-гейтована дія (R2 не має власної RLS-подібної перевірки на
// об'єкт, на відміну від Supabase Storage раніше, тож перевірка ролі тут
// ОБОВ'ЯЗКОВА, не опційна).
export async function getFileViewUrl(
  storagePath: string,
  fileName: string
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };

  try {
    const url = await createResourceDownloadUrl(storagePath, fileName, "inline", 60);
    return { ok: true, url };
  } catch (err) {
    console.error("getFileViewUrl: не вдалося підписати URL", err);
    return { ok: false, error: "Не вдалося створити посилання" };
  }
}
