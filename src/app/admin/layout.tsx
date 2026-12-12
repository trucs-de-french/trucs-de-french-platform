import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminSidebarProfile } from "@/lib/admin/admin-profile";
import { getAdminSidebarCourses } from "@/lib/admin/admin-sidebar-data";

const NAV_COOKIE = "tdf_cabinet_nav";

// Задача-редизайн "make admin look exactly like the student cabinet by
// reusing the cabinet's own shell" — єдиний каркас УСІХ /admin/**
// сторінок тепер АДМІН-ШЕЛЛ (AdminShell: .cabinet.cabinet-frame, та сама
// рейка/панель, що й /cabinet), а не вузький mx-auto max-w-4xl p-6
// (той контейнер і CourseSwitcherSidebar, що раніше жив лише під
// courses/[id]/**, прибрані зовсім — одна рейка на ВСІ сторінки адмінки,
// з деревом курсів під активним пунктом "Курси", AdminSidebar). Guard
// (role==="teacher") лишається тим самим.
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "teacher") {
    redirect(
      "/cabinet?error=" + encodeURIComponent("Доступ до адмінки лише для викладача")
    );
  }

  const sidebarProfile = await getAdminSidebarProfile(supabase, user.id);
  const courses = await getAdminSidebarCourses(supabase);

  const cookieStore = await cookies();
  // Той самий кук/термін, що й /cabinet (cabinet/layout.tsx) — "рейка
  // згорнута/розгорнута" лишається спільною звичкою користувача в обох
  // місцях, не двома незалежними станами.
  const initialCollapsed = cookieStore.get(NAV_COOKIE)?.value === "collapsed";

  return (
    <AdminShell
      fullName={sidebarProfile.fullName}
      avatarUrl={sidebarProfile.avatarUrl}
      avatarMascot={sidebarProfile.avatarMascot}
      initialCollapsed={initialCollapsed}
      courses={courses}
      showAchievements
    >
      {children}
    </AdminShell>
  );
}
