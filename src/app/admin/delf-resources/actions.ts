"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/auth/require-teacher";
import {
  DELF_RESOURCE_BUCKET,
  DELF_RESOURCE_ICONS,
  DELF_RESOURCE_LEVELS,
  DELF_RESOURCE_SKILLS,
  type DelfResourceIcon,
  type DelfResourceLevel,
  type DelfResourceSkill,
} from "@/lib/delf/resources-types";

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

// Видаляє блок: спершу всі об'єкти Storage цього блоку (повна папка
// `{block_id}/`, через storage.list), потім сам рядок — cascade прибирає
// delf_resource_sections/delf_resource_files самостійно. Провал видалення
// одного об'єкта Storage НЕ блокує видалення решти/рядка (best-effort,
// той самий принцип, що cleanupAvatarFolder) — осиротілий об'єкт у
// приватному бакеті нешкідливий (жодна RLS-політика на нього вже не
// вкаже), лише місце, тому помилка лише логується.
export async function deleteBlock(blockId: string): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { data: files } = await supabase
    .from("delf_resource_files")
    .select("storage_path")
    .eq("block_id", blockId);

  const paths = (files ?? []).map((f) => f.storage_path as string);
  if (paths.length > 0) {
    const { error: removeError } = await supabase.storage.from(DELF_RESOURCE_BUCKET).remove(paths);
    if (removeError) {
      console.error(`deleteBlock: не вдалося видалити об'єкти Storage блоку ${blockId}:`, removeError.message);
    }
  }

  const { error } = await supabase.from("delf_resource_blocks").delete().eq("id", blockId);
  if (error) return { ok: false, error: error.message };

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

// Викликається ПІСЛЯ успішного браузерного аплоаду в Storage (upload-
// dropzone.tsx) — лише вставляє рядок. title_uk за замовчуванням = оригінальна
// назва файлу без розширення (клієнт передає її як titleUk).
export async function createFileRecord(params: {
  blockId: string;
  sectionId: string | null;
  storagePath: string;
  fileName: string;
  sizeBytes: number;
  titleUk: string;
}): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { count } = await supabase
    .from("delf_resource_files")
    .select("id", { count: "exact", head: true })
    .eq("block_id", params.blockId);

  const { error } = await supabase.from("delf_resource_files").insert({
    block_id: params.blockId,
    section_id: params.sectionId,
    title_uk: params.titleUk,
    storage_path: params.storagePath,
    file_name: params.fileName,
    size_bytes: params.sizeBytes,
    skill: null,
    levels: [],
    position: count ?? 0,
  });
  if (error) return { ok: false, error: error.message };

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

// Замінити файл: клієнт уже завантажив НОВИЙ об'єкт (новий file id у шляху,
// upload-dropzone.tsx) — тут оновлюємо рядок на нові storage_path/file_name/
// size_bytes і видаляємо СТАРИЙ об'єкт. Якщо оновлення рядка провалилось,
// новий об'єкт лишається в Storage (best-effort прибирання — не критично,
// приватний бакет), рядок далі вказує на старий, робочий файл.
export async function replaceFileRecord(params: {
  fileId: string;
  newStoragePath: string;
  newFileName: string;
  newSizeBytes: number;
}): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { data: existing } = await supabase
    .from("delf_resource_files")
    .select("storage_path")
    .eq("id", params.fileId)
    .single();
  const oldPath = existing?.storage_path as string | undefined;

  const { error } = await supabase
    .from("delf_resource_files")
    .update({
      storage_path: params.newStoragePath,
      file_name: params.newFileName,
      size_bytes: params.newSizeBytes,
    })
    .eq("id", params.fileId);
  if (error) {
    await supabase.storage.from(DELF_RESOURCE_BUCKET).remove([params.newStoragePath]);
    return { ok: false, error: error.message };
  }

  if (oldPath) {
    const { error: removeError } = await supabase.storage.from(DELF_RESOURCE_BUCKET).remove([oldPath]);
    if (removeError) {
      console.error(`replaceFileRecord: не вдалося видалити старий об'єкт ${oldPath}:`, removeError.message);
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
    const { error: removeError } = await supabase.storage
      .from(DELF_RESOURCE_BUCKET)
      .remove([existing.storage_path as string]);
    if (removeError) {
      console.error(`deleteFile: не вдалося видалити об'єкт ${existing.storage_path}:`, removeError.message);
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

// Короткоживуче (60с) підписане посилання для "Переглянути" — створюється
// сесією самого викладача (не service role): Storage API сам звіряє RLS-
// SELECT-політику "delf_resources_storage_teacher_all" (0086) для цього
// об'єкта, тож тут жодної додаткової перевірки шляху не треба.
export async function getFileViewUrl(storagePath: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: NO_ACCESS };
  const { supabase } = session;

  const { data, error } = await supabase.storage.from(DELF_RESOURCE_BUCKET).createSignedUrl(storagePath, 60);
  if (error || !data) return { ok: false, error: error?.message ?? "Не вдалося створити посилання" };

  return { ok: true, url: data.signedUrl };
}
