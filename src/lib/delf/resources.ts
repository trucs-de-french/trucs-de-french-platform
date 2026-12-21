import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type {
  DelfResourceBlock,
  DelfResourceFile,
  DelfResourceIcon,
  DelfResourceLevel,
  DelfResourceSection,
  DelfResourceSkill,
} from "./resources-types";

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

// ============================================================================
// Студентська сторона ("Матеріали" таб DELF-курсу) — задача "student side
// of the shared DELF resources library". Навмисно вузький тип файлу: лише
// id/назви/навичка/розмір/рівні, БЕЗ storage_path/file_name/block_id —
// шлях у Storage НІКОЛИ не потрапляє в клієнтський бандл (п.7 задачі),
// завантаження йде через окремий route handler за fileId.
// ============================================================================

export type StudentResourceFile = {
  id: string;
  titleUk: string;
  titleFr: string | null;
  titleEn: string | null;
  skill: DelfResourceSkill | null;
  sizeBytes: number;
  levels: DelfResourceLevel[];
};
export type StudentResourceSection = {
  id: string;
  titleUk: string;
  titleFr: string | null;
  titleEn: string | null;
  files: StudentResourceFile[];
};
export type StudentResourceBlock = {
  id: string;
  titleUk: string;
  titleFr: string | null;
  titleEn: string | null;
  descriptionUk: string | null;
  descriptionFr: string | null;
  descriptionEn: string | null;
  icon: DelfResourceIcon;
  unsectionedFiles: StudentResourceFile[];
  sections: StudentResourceSection[];
};

function toStudentFile(file: DelfResourceFile): StudentResourceFile {
  return {
    id: file.id,
    titleUk: file.titleUk,
    titleFr: file.titleFr,
    titleEn: file.titleEn,
    skill: file.skill,
    sizeBytes: file.sizeBytes,
    levels: file.levels,
  };
}

// RLS (delf_resource_blocks_select/_files_select, 0086) уже обмежує рядки
// is_published + enrollment/рівнем студента, але ТУТ фільтруємо ЩЕ РАЗ у
// коді (задача, п.2) з двох причин: (а) вчитель бачить усе через
// is_teacher() ALL-політику, і прев'ю вчителя має показувати РІВНО те, що
// бачить студент, не чернетки; (б) RLS перевіряє "є бодай один delf-
// enrollment із рівнем з файлу", а студент може мати кілька DELF-курсів
// різних рівнів одночасно — на сторінці КОНКРЕТНОГО курсу має лишитись
// лише рівень ЦЬОГО курсу (level тут — product.level курсу, що
// переглядається, не всі рівні студента).
export async function getPublishedResourceLibrary(
  supabase: SupabaseSessionClient,
  level: string | null
): Promise<StudentResourceBlock[]> {
  const [blocksRes, sectionsRes, filesRes] = await Promise.all([
    supabase
      .from("delf_resource_blocks")
      .select("*")
      .eq("is_published", true)
      .order("position", { ascending: true }),
    supabase.from("delf_resource_sections").select("*").order("position", { ascending: true }),
    supabase
      .from("delf_resource_files")
      .select("*")
      .eq("is_published", true)
      .order("position", { ascending: true }),
  ]);

  const blocks = (blocksRes.data ?? []) as BlockRow[];
  const sections = (sectionsRes.data ?? []) as SectionRow[];
  const allFiles = (filesRes.data ?? []) as FileRow[];

  const visibleFiles = allFiles.filter((f) => f.levels.length === 0 || (level !== null && f.levels.includes(level)));

  const result: StudentResourceBlock[] = [];
  for (const block of blocks) {
    const blockFiles = visibleFiles.filter((f) => f.block_id === block.id);
    if (blockFiles.length === 0) continue;

    const unsectionedFiles = blockFiles.filter((f) => f.section_id === null).map(mapFile).map(toStudentFile);

    const blockSections: StudentResourceSection[] = [];
    for (const section of sections.filter((s) => s.block_id === block.id)) {
      const sectionFiles = blockFiles.filter((f) => f.section_id === section.id).map(mapFile).map(toStudentFile);
      if (sectionFiles.length === 0) continue;
      const mapped = mapSection(section);
      blockSections.push({ id: mapped.id, titleUk: mapped.titleUk, titleFr: mapped.titleFr, titleEn: mapped.titleEn, files: sectionFiles });
    }

    const mappedBlock = mapBlock(block);
    result.push({
      id: mappedBlock.id,
      titleUk: mappedBlock.titleUk,
      titleFr: mappedBlock.titleFr,
      titleEn: mappedBlock.titleEn,
      descriptionUk: mappedBlock.descriptionUk,
      descriptionFr: mappedBlock.descriptionFr,
      descriptionEn: mappedBlock.descriptionEn,
      icon: mappedBlock.icon,
      unsectionedFiles,
      sections: blockSections,
    });
  }

  return result;
}
