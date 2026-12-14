import { createClient } from "@/lib/supabase/server";
import { getAdminSidebarProfile } from "@/lib/admin/admin-profile";
import { getAdminSidebarCourses } from "@/lib/admin/admin-sidebar-data";
import { CourseSidebar } from "./course-sidebar";
import { LockDocumentScroll } from "./lock-document-scroll";

// Задача "course pages use the same cabinet shell as the student platform,
// scope ONLY /admin/courses/[id]/…" — курс-редактор (і лише він) отримує
// свій shell тут, окремо від кореневого admin/layout.tsx (той лишається
// origin/main: mx-auto max-w-4xl p-6, без жодного sidebar) і окремо від
// AdminShell/AdminSidebar, що й далі обслуговують /admin/courses (список)
// і /admin/achievements-preview БЕЗ змін. .cabinet/.cabinet-frame/
// .cabinet-panel — ТІ САМІ класи, що /cabinet (а не копія стилів) — щоб
// усі --cabinet-* токени, які CourseSidebar/сторінка курсу читають,
// резолвились. .admin-light-scope (globals.css) форсує світлі значення
// цих токенів незалежно від сайт-wide теми (задача "Light theme and
// Ukrainian only for the course pages... force light").
//
// Задача-фікс "shell вузький і з білими полями, на відміну від /admin/
// courses" — корінь: цей layout рендериться ВСЕРЕДИНІ кореневого
// admin/layout.tsx (mx-auto max-w-4xl p-6), той самий батько, що й
// /admin/courses (список). Та сторінка виглядає full-bleed лише тому, що
// AdminShell (admin-shell.tsx) кладе .admin-shell-fixed (position:fixed;
// inset:0, globals.css) на ЗОВНІШНІЙ <div> і .cabinet-frame на ОКРЕМИЙ
// ВНУТРІШНІЙ — фіксований оверлей виходить за межі батьківського
// padding/max-width повністю, рейка/панель усередині нього вже рахують
// 100dvh. Попередня версія цього layout.tsx мала ОДИН <div
// className="cabinet cabinet-frame ...">, без .admin-shell-fixed — без
// нього він лишався звичайним нащадком у потоці документа, успадковуючи
// вузький max-w-4xl/padding предка (видно й на /cabinet: там .cabinet
// cabinet-frame на одному <div> працює, бо немає жодного предка з
// max-width — тут є, звідси різниця). Нижче — РІВНО та сама двоповерхова
// структура, що AdminShell.
//
// Задача "remove «Згорнути меню» from the constructor rail" — CourseSidebar
// більше не має колапс-режиму (кнопка й увесь стан, що служив лише їй,
// видалені в самому компоненті), тож тут більше не читається tdf_cabinet_nav
// і не передається initialCollapsed — кабінет і /admin/courses (список)
// лишають свій ОКРЕМИЙ контроль згортання й той самий кук незмінним.
export default async function CourseLayout({
  children,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const sidebarProfile = user
    ? await getAdminSidebarProfile(supabase, user.id)
    : { fullName: null, avatarUrl: null, avatarMascot: null };
  const courses = await getAdminSidebarCourses(supabase);

  return (
    <div className="cabinet admin-shell-fixed admin-light-scope">
      <LockDocumentScroll />
      <div className="cabinet-frame">
        <CourseSidebar
          fullName={sidebarProfile.fullName}
          avatarUrl={sidebarProfile.avatarUrl}
          avatarMascot={sidebarProfile.avatarMascot}
          courses={courses}
        />
        <main className="cabinet-panel">{children}</main>
      </div>
    </div>
  );
}
