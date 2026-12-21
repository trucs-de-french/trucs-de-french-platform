import { createClient } from "@/lib/supabase/server";
import { getAdminSidebarProfile } from "@/lib/admin/admin-profile";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminMobileHeader } from "@/components/admin/admin-mobile-header";

// Той самий двоповерховий shell, що AdminShell (courses, achievements-
// preview) — ОКРЕМА копія тут (а не AdminShell напряму), бо ця сторінка
// завжди світла (задача "ADMIN IS LIGHT THEME ONLY" для бібліотеки
// матеріалів DELF): .admin-light-scope має сидіти на ТОМУ Ж елементі, що
// .cabinet (globals.css, селектор ".dark .cabinet.admin-light-scope"), а
// AdminShell не приймає додаткового className. Той самий принцип уже є в
// courses/[id]/layout.tsx (CourseLayout) для редактора курсу. initialIsDark
// завжди false, не з куки теми — перемикач теми в AdminSidebar лишається
// видимим (той самий компонент), але не впливає на цю сторінку.
export default async function DelfResourcesLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const profile = user
    ? await getAdminSidebarProfile(supabase, user.id)
    : { fullName: null, avatarUrl: null, avatarMascot: null };

  return (
    <div className="cabinet admin-shell-fixed admin-light-scope">
      <div className="cabinet-frame">
        <AdminMobileHeader
          initialIsDark={false}
          fullName={profile.fullName}
          avatarUrl={profile.avatarUrl}
          avatarMascot={profile.avatarMascot}
        />
        <AdminSidebar
          initialIsDark={false}
          fullName={profile.fullName}
          avatarUrl={profile.avatarUrl}
          avatarMascot={profile.avatarMascot}
        />
        <main className="cabinet-panel">{children}</main>
      </div>
    </div>
  );
}
