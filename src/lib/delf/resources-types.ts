// Типи й константи для спільної бібліотеки матеріалів DELF (вкладка
// "Матеріали"), що відповідають таблицям public.delf_resource_blocks/
// _sections/_files (supabase/migrations/0086_delf_resources.sql). camelCase-
// поля дзеркалять snake_case-колонки 1:1 — жодної окремої трансформації
// назв тут немає, маппінг на рівні запиту (окрема задача).
//
// Ручного файлу типів БД (generated чи hand-written) у репозиторії не
// знайдено (ні src/**/database*types*, ні supabase*types*) — тож нові
// таблиці тут не дублюються в жодному іншому файлі.

export type DelfResourceIcon =
  | "compass"
  | "books"
  | "bulb"
  | "message-circle"
  | "pencil"
  | "link"
  | "file-text"
  | "headphones"
  | "microphone";

export const DELF_RESOURCE_ICONS: DelfResourceIcon[] = [
  "compass",
  "books",
  "bulb",
  "message-circle",
  "pencil",
  "link",
  "file-text",
  "headphones",
  "microphone",
];

export type DelfResourceLevel = "A1" | "A2" | "B1" | "B2";
export const DELF_RESOURCE_LEVELS: DelfResourceLevel[] = ["A1", "A2", "B1", "B2"];

export type DelfResourceSkill = "CO" | "CE" | "PE" | "PO";
export const DELF_RESOURCE_SKILLS: DelfResourceSkill[] = ["CO", "CE", "PE", "PO"];

// Назва бакета сховища НЕ тут — R2_DELF_RESOURCES_BUCKET (з дефолтом
// "delf-resources") читається лише в src/lib/delf/resources-storage.ts
// (сервер-лише): задача "move the file storage... to Cloudflare R2",
// Supabase Storage для цього фічера більше не використовується.
export const DELF_RESOURCE_MAX_BYTES = 20971520;

export type DelfResourceBlock = {
  id: string;
  titleUk: string;
  titleFr: string | null;
  titleEn: string | null;
  descriptionUk: string | null;
  descriptionFr: string | null;
  descriptionEn: string | null;
  icon: DelfResourceIcon;
  position: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DelfResourceSection = {
  id: string;
  blockId: string;
  titleUk: string;
  titleFr: string | null;
  titleEn: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type DelfResourceFile = {
  id: string;
  blockId: string;
  // null — секції блоку, не окремий рядок.
  sectionId: string | null;
  titleUk: string;
  titleFr: string | null;
  titleEn: string | null;
  skill: DelfResourceSkill | null;
  // [] — для всіх рівнів.
  levels: DelfResourceLevel[];
  storagePath: string;
  fileName: string;
  sizeBytes: number;
  pageCount: number | null;
  position: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
};
