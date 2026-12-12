"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, List, Trophy } from "lucide-react";
import { PlatformWordmark } from "@/components/platform-wordmark";
import { CabinetSidebarProfile } from "@/components/cabinet/sidebar-profile";

// Мобільна версія AdminSidebar — та сама рейка "згортається" у шапку,
// що й кабінет (.cabinet-sidebar сам display:none до md:768px): тут
// окремий top bar — вордмарк, та сама профільна пілюля (roleTag="ADMIN"),
// далі рядок пунктів навігації з "До кабінету" останнім (та сама логіка,
// що десктопна рейка). Без перемикача теми (задача "admin is light-only,
// remove the floating toggle and any theme control everywhere in /admin") —
// дерево курсів теж лише на десктопній рейці (AdminSidebar), не тут.
export function AdminMobileHeader({
  fullName,
  avatarUrl,
  avatarMascot,
  showAchievements,
}: {
  fullName: string | null;
  avatarUrl: string | null;
  avatarMascot: string | null;
  showAchievements: boolean;
}) {
  const pathname = usePathname();
  const coursesActive = pathname.startsWith("/admin/courses");
  const achievementsActive = pathname.startsWith("/admin/achievements-preview");

  return (
    <div className="admin-mobile-header md:hidden">
      <Link href="/admin/courses" aria-label="Trucs d’French" className="mb-3 inline-block">
        <PlatformWordmark size="mobile" tone="dark" />
      </Link>
      <CabinetSidebarProfile
        fullName={fullName}
        avatarUrl={avatarUrl}
        avatarMascot={avatarMascot}
        collapsed={false}
        roleTag="ADMIN"
        href="/admin/courses"
      />
      <nav aria-label="Адмінка" className="admin-mobile-nav">
        <Link
          href="/admin/courses"
          aria-current={coursesActive ? "page" : undefined}
          className={`admin-mobile-nav-item ${coursesActive ? "admin-mobile-nav-item--active" : ""}`}
        >
          <List size={16} aria-hidden="true" />
          Курси
        </Link>
        {showAchievements && (
          <Link
            href="/admin/achievements-preview"
            aria-current={achievementsActive ? "page" : undefined}
            className={`admin-mobile-nav-item ${achievementsActive ? "admin-mobile-nav-item--active" : ""}`}
          >
            <Trophy size={16} aria-hidden="true" />
            Досягнення
          </Link>
        )}
        <Link href="/cabinet" className="admin-mobile-nav-item">
          <Home size={16} aria-hidden="true" />
          До кабінету
        </Link>
      </nav>
    </div>
  );
}
