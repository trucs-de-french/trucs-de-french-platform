import { AdminSidebar, type AdminSidebarCourse } from "@/components/admin/admin-sidebar";
import { AdminMobileHeader } from "@/components/admin/admin-mobile-header";

// Той самий shell, що /cabinet (cabinet/layout.tsx): .cabinet.cabinet-frame
// (рейка-градієнт + .cabinet-panel), тепер рівно той самий, без жодного
// "fixed overlay" хака — admin/layout.tsx (єдиний каркас УСІХ /admin/**
// сторінок, задача-редизайн "reuse the cabinet shell, not a custom one")
// рендерить САМЕ цей компонент напряму, без конкуруючого батьківського
// контейнера (mx-auto max-w-4xl p-6 прибрано звідти) — "fixed;inset:0"
// був потрібен лише щоб вирватись із того контейнера, тепер контейнера
// нема, тож .cabinet-frame поводиться як і в кабінеті (нормальний
// document-flow на телефоні, flex-row на 768px+).
//
// .admin-light-scope (globals.css) — адмінка світла лише (задача "Light
// theme and Ukrainian only"): форсує світлі значення --cabinet-* токенів
// навіть якщо сайт-wide тема користувача темна (.dark на <html>), без
// зміни самого /cabinet.
export function AdminShell({
  fullName,
  avatarUrl,
  avatarMascot,
  initialCollapsed,
  courses,
  showAchievements,
  children,
}: {
  fullName: string | null;
  avatarUrl: string | null;
  avatarMascot: string | null;
  initialCollapsed: boolean;
  courses: AdminSidebarCourse[];
  showAchievements: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="cabinet cabinet-frame admin-light-scope">
      <AdminMobileHeader fullName={fullName} avatarUrl={avatarUrl} avatarMascot={avatarMascot} showAchievements={showAchievements} />
      <AdminSidebar
        fullName={fullName}
        avatarUrl={avatarUrl}
        avatarMascot={avatarMascot}
        initialCollapsed={initialCollapsed}
        courses={courses}
        showAchievements={showAchievements}
      />
      <main className="cabinet-panel">{children}</main>
    </div>
  );
}
