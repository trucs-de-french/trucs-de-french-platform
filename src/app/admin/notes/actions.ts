"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/auth/require-teacher";
import { ADMIN_NOTES_SEED } from "@/lib/admin-notes-seed";
import type { NoteGroup, NoteKind } from "@/lib/admin-notes-filter";

const GROUPS: NoteGroup[] = ["video", "subtitles", "image_prompts", "other"];
const KINDS: NoteKind[] = ["note", "prompt"];

type ActionResult = { ok: true } | { ok: false; error: string };

// 42P01 (undefined_table) — та сама перевірка, що actions.ts словника
// тренувань (cabinet/dictionary/train/actions.ts): міграція 0080 ще не
// застосована (застосовується вручну в Supabase SQL Editor) — дія має
// тихо повернути це як чекану помилку, не впасти.
function isUndefinedTableError(error: { code?: string } | null): boolean {
  return error?.code === "42P01";
}

function validateFields(input: {
  note_group: string;
  kind: string;
  title: string;
  body: string;
  warning: string | null;
}): string | null {
  if (!GROUPS.includes(input.note_group as NoteGroup)) return "Невідома група нотатки";
  if (!KINDS.includes(input.kind as NoteKind)) return "Невідомий тип нотатки";
  const title = input.title.trim();
  if (title.length < 1 || title.length > 200) return "Назва має бути від 1 до 200 символів";
  if (input.body.length > 20000) return "Текст задовгий (ліміт 20000 символів)";
  if (input.warning !== null && input.warning.length > 500) return "Попередження задовге (ліміт 500 символів)";
  return null;
}

export async function createAdminNote(input: {
  note_group: NoteGroup;
  kind: NoteKind;
  title: string;
  body: string;
  warning: string | null;
}): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const validationError = validateFields(input);
  if (validationError) return { ok: false, error: validationError };

  const { data: maxRow, error: maxError } = await supabase
    .from("admin_notes")
    .select("sort_order")
    .eq("note_group", input.note_group)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (maxError) {
    if (isUndefinedTableError(maxError)) return { ok: false, error: "unavailable" };
    return { ok: false, error: maxError.message };
  }

  const nextSortOrder = (maxRow?.sort_order ?? -1) + 1;

  const { error } = await supabase.from("admin_notes").insert({
    note_group: input.note_group,
    kind: input.kind,
    title: input.title.trim(),
    body: input.body,
    warning: input.warning?.trim() || null,
    sort_order: nextSortOrder,
  });

  if (error) {
    if (isUndefinedTableError(error)) return { ok: false, error: "unavailable" };
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/notes");
  return { ok: true };
}

export async function updateAdminNote(
  id: string,
  input: {
    note_group: NoteGroup;
    kind: NoteKind;
    title: string;
    body: string;
    warning: string | null;
  }
): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const validationError = validateFields(input);
  if (validationError) return { ok: false, error: validationError };

  const { error } = await supabase
    .from("admin_notes")
    .update({
      note_group: input.note_group,
      kind: input.kind,
      title: input.title.trim(),
      body: input.body,
      warning: input.warning?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    if (isUndefinedTableError(error)) return { ok: false, error: "unavailable" };
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/notes");
  return { ok: true };
}

export async function deleteAdminNote(id: string): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const { error } = await supabase.from("admin_notes").delete().eq("id", id);

  if (error) {
    if (isUndefinedTableError(error)) return { ok: false, error: "unavailable" };
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/notes");
  return { ok: true };
}

// Стартові нотатки (admin-notes-seed.ts) — ОДИН insert, лише за явним
// кліком (сторінка показує пілюлю лише коли notes.length === 0) — sort_order
// тут рахується з позиції елемента В МЕЖАХ своєї групи в самому масиві
// сідів, не з БД (таблиця порожня на момент виклику за умовою показу кнопки).
export async function seedStarterAdminNotes(): Promise<ActionResult> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const sortOrderByGroup: Record<NoteGroup, number> = { video: 0, subtitles: 0, image_prompts: 0, other: 0 };
  const rows = ADMIN_NOTES_SEED.map((seed) => {
    const sort_order = sortOrderByGroup[seed.group]++;
    return {
      note_group: seed.group,
      kind: seed.kind,
      title: seed.title,
      body: seed.body,
      warning: seed.warning ?? null,
      sort_order,
    };
  });

  const { error } = await supabase.from("admin_notes").insert(rows);

  if (error) {
    if (isUndefinedTableError(error)) return { ok: false, error: "unavailable" };
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/notes");
  return { ok: true };
}
