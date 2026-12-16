import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/admin-shell";
import { PageHeader } from "@/components/cabinet/page-header";
import { THEME_COOKIE, parseThemeCookieValue } from "@/lib/theme-cookie";
import { getAdminSidebarProfile } from "@/lib/admin/admin-profile";
import { FIELD_HELPER_CLASS } from "../courses/[id]/gold-field-styles";
import type { AdminNoteRow } from "@/lib/admin-notes-filter";
import { NotesPageClient } from "./notes-page-client";

// 42P01 (undefined_table) — та сама перевірка, що actions.ts цієї сторінки/
// cabinet/dictionary/train/actions.ts: міграція 0080_admin_notes.sql ще не
// застосована вручну в Supabase SQL Editor — сторінка має показати спокійне
// повідомлення, не впасти.
function isUndefinedTableError(error: { code?: string } | null): boolean {
  return error?.code === "42P01";
}

export default async function AdminNotesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const profile = user
    ? await getAdminSidebarProfile(supabase, user.id)
    : { fullName: null, avatarUrl: null, avatarMascot: null };

  const cookieStore = await cookies();
  const initialIsDark = parseThemeCookieValue(cookieStore.get(THEME_COOKIE)?.value);

  const { data, error } = await supabase
    .from("admin_notes")
    .select("id, note_group, kind, title, body, warning, sort_order, created_at, updated_at")
    .order("note_group")
    .order("sort_order")
    .order("created_at");

  const tableMissing = isUndefinedTableError(error);
  const notes = (data ?? []) as AdminNoteRow[];

  return (
    <AdminShell
      initialIsDark={initialIsDark}
      fullName={profile.fullName}
      avatarUrl={profile.avatarUrl}
      avatarMascot={profile.avatarMascot}
    >
      {/* --admin-panel-pb: .task-sticky-bar (globals.css, ".admin-course-page
          .task-sticky-bar") читає цей токен на >=768px (bottom: calc(-1 *
          var(--admin-panel-pb))) — зазвичай його визначає .admin-course-
          scroll-lock .cabinet-panel (courses/[id]/layout.tsx, LockDocument
          Scroll), якого тут немає (ця сторінка сидить під AdminShell, не під
          редактором курсу) — без власного визначення var() був би
          invalid-at-computed-value, бар не прилягав би до низу панелі на
          десктопі. Значення — те саме реальне padding-bottom БАЗОВОГО
          .cabinet-panel (globals.css), що діє тут на всіх ширинах (ця
          сторінка не має .admin-course-scroll-lock, тож 768px-перевизначення
          до 26px тут не спрацьовує). */}
      <div
        className="admin-course-page"
        style={{ ["--admin-panel-pb" as string]: "calc(64px + env(safe-area-inset-bottom) + 8px)" }}
      >
        <PageHeader title="Нотатки" />
        <p className={FIELD_HELPER_CLASS}>
          Робочі підказки, промпти й чек-листи для роботи з платформою. Бачите лише Ви.
        </p>

        {tableMissing ? (
          <p className={`${FIELD_HELPER_CLASS} mt-4`}>
            Таблиця нотаток ще не створена. Застосуйте міграцію 0080 в Supabase SQL Editor.
          </p>
        ) : error ? (
          <p className={`${FIELD_HELPER_CLASS} mt-4`}>Не вдалося завантажити нотатки: {error.message}</p>
        ) : (
          <NotesPageClient notes={notes} />
        )}
      </div>
    </AdminShell>
  );
}
