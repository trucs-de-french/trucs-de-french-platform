import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { DelfResourceBlock, DelfResourceFile, DelfResourceSection } from "./resources-types";

type SupabaseSessionClient = Awaited<ReturnType<typeof createClient>>;

type BlockRow = {
  id: string;
  title_uk: string;
  title_fr: string | null;
  title_en: string | null;
  description_uk: string | null;
  description_fr: string | null;
  description_en: string | null;
  icon: string;
  position: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};
type SectionRow = {
  id: string;
  block_id: string;
  title_uk: string;
  title_fr: string | null;
  title_en: string | null;
  position: number;
  created_at: string;
  updated_at: string;
};
type FileRow = {
  id: string;
  block_id: string;
  section_id: string | null;
  title_uk: string;
  title_fr: string | null;
  title_en: string | null;
  skill: string | null;
  levels: string[];
  storage_path: string;
  file_name: string;
  size_bytes: number;
  page_count: number | null;
  position: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

function mapBlock(row: BlockRow): DelfResourceBlock {
  return {
    id: row.id,
    titleUk: row.title_uk,
    titleFr: row.title_fr,
    titleEn: row.title_en,
    descriptionUk: row.description_uk,
    descriptionFr: row.description_fr,
    descriptionEn: row.description_en,
    icon: row.icon as DelfResourceBlock["icon"],
    position: row.position,
    isPublished: row.is_published,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
function mapSection(row: SectionRow): DelfResourceSection {
  return {
    id: row.id,
    blockId: row.block_id,
    titleUk: row.title_uk,
    titleFr: row.title_fr,
    titleEn: row.title_en,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
function mapFile(row: FileRow): DelfResourceFile {
  return {
    id: row.id,
    blockId: row.block_id,
    sectionId: row.section_id,
    titleUk: row.title_uk,
    titleFr: row.title_fr,
    titleEn: row.title_en,
    skill: row.skill as DelfResourceFile["skill"],
    levels: (row.levels ?? []) as DelfResourceFile["levels"],
    storagePath: row.storage_path,
    fileName: row.file_name,
    sizeBytes: row.size_bytes,
    pageCount: row.page_count,
    position: row.position,
    isPublished: row.is_published,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type ResourceLibraryBlock = DelfResourceBlock & {
  sections: DelfResourceSection[];
  files: DelfResourceFile[];
};

// Для адмінки: усі блоки (опубліковані й чернетки), з усіма секціями й
// файлами, упорядковані за position. Викликач передає сесійний клієнт
// викладача (requireTeacher() у server action/page) — RLS-політика
// "delf_resource_*_teacher_all" (0086) дає повний SELECT лише is_teacher(),
// жодного service-role тут не треба (CLAUDE.md: лише якщо репозиторій уже
// так робить для адмінки — тут не так).
export async function getResourceLibraryForAdmin(
  supabase: SupabaseSessionClient
): Promise<ResourceLibraryBlock[]> {
  const [blocksRes, sectionsRes, filesRes] = await Promise.all([
    supabase.from("delf_resource_blocks").select("*").order("position", { ascending: true }),
    supabase.from("delf_resource_sections").select("*").order("position", { ascending: true }),
    supabase.from("delf_resource_files").select("*").order("position", { ascending: true }),
  ]);

  const blocks = (blocksRes.data ?? []) as BlockRow[];
  const sections = (sectionsRes.data ?? []) as SectionRow[];
  const files = (filesRes.data ?? []) as FileRow[];

  return blocks.map((block) => ({
    ...mapBlock(block),
    sections: sections.filter((s) => s.block_id === block.id).map(mapSection),
    files: files.filter((f) => f.block_id === block.id).map(mapFile),
  }));
}
