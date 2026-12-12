import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getAdminSidebarProfile } from "@/lib/admin/admin-profile";
import { getAdminSidebarCourses } from "@/lib/admin/admin-sidebar-data";
import { CourseSidebar } from "./course-sidebar";

const NAV_COOKIE = "tdf_cabinet_nav";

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

  const cookieStore = await cookies();
  const initialCollapsed = cookieStore.get(NAV_COOKIE)?.value === "collapsed";

  return (
    <div className="cabinet cabinet-frame admin-light-scope">
      <CourseSidebar
        fullName={sidebarProfile.fullName}
        avatarUrl={sidebarProfile.avatarUrl}
        avatarMascot={sidebarProfile.avatarMascot}
        initialCollapsed={initialCollapsed}
        courses={courses}
      />
      <main className="cabinet-panel">{children}</main>
    </div>
  );
}
