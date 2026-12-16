export type NoteGroup = "video" | "subtitles" | "image_prompts" | "other";
export type NoteKind = "note" | "prompt";

export type AdminNoteRow = {
  id: string;
  note_group: NoteGroup;
  kind: NoteKind;
  title: string;
  body: string;
  warning: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export const NOTE_GROUP_ORDER: NoteGroup[] = ["video", "subtitles", "image_prompts", "other"];

export const NOTE_GROUP_CHIP_LABEL: Record<NoteGroup, string> = {
  video: "Відео",
  subtitles: "Субтитри й скрипт",
  image_prompts: "Промпти для картинок",
  other: "Інше",
};

export const NOTE_GROUP_LONG_LABEL: Record<NoteGroup, string> = {
  video: "Відео: експорт і стиснення",
  subtitles: "Субтитри й скрипт до відео",
  image_prompts: "Промпти для картинок",
  other: "Інше про платформу",
};

// Пошук без врахування регістру — за заголовком і текстом (не warning):
// ".includes" на lowercase-копіях, той самий принцип, що foldForSearch у
// vocab-picker-dialog.tsx, лише без згортання діакритики (тут немає задачі
// ігнорувати é/e — текст нотаток переважно українською).
export function matchesSearch(note: AdminNoteRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return note.title.toLowerCase().includes(needle) || note.body.toLowerCase().includes(needle);
}

export function filterNotes(
  notes: AdminNoteRow[],
  group: NoteGroup | "all",
  search: string
): AdminNoteRow[] {
  return notes.filter((n) => (group === "all" || n.note_group === group) && matchesSearch(n, search));
}

// Лічильники для чипів груп — від ПОВНОГО списку, незалежно від search:
// фасетні лічильники, не "скільки видно зараз" (той самий принцип, що
// achievements-chip-count, admin/courses/page.tsx, рахує Активні/Архівні
// незалежно від будь-якого іншого фільтра).
export function countByGroup(notes: AdminNoteRow[]): Record<NoteGroup, number> {
  const counts: Record<NoteGroup, number> = { video: 0, subtitles: 0, image_prompts: 0, other: 0 };
  for (const n of notes) counts[n.note_group]++;
  return counts;
}
