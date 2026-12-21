"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight, LogOut, type LucideIcon } from "lucide-react";
import { PlatformWordmark } from "@/components/platform-wordmark";
import { PlatformBadge } from "@/components/platform-badge";
import { CabinetSidebarProfile } from "@/components/cabinet/sidebar-profile";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import {
  CABINET_PRIMARY_NAV,
  CABINET_PLACEMENT_TEST_NAV,
  CABINET_SETTINGS_NAV,
  CABINET_ADMIN_NAV,
  isNavItemActive,
} from "./nav-items";
import { LanguagePills, CabinetLangCycle } from "./language-pills";
import { ThemePills, ThemeRailButton } from "./theme-switch";

const NAV_COOKIE = "tdf_cabinet_nav";
const NAV_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 рік

export function CabinetSidebar({
  lang,
  isTeacher,
  fullName,
  avatarUrl = null,
  avatarMascot = null,
  initialCollapsed,
  initialIsDark = null,
  onSignOut,
  persistCollapse = true,
  contextualItem,
}: {
  lang: UiLang;
  isTeacher: boolean;
  fullName: string | null;
  avatarUrl?: string | null;
  avatarMascot?: string | null;
  initialCollapsed: boolean;
  initialIsDark?: boolean | null;
  onSignOut: () => Promise<void>;
  // false — лише на сторінці сцени фільму (scene-cabinet-sidebar.tsx):
  // рейка там завжди ПОЧИНАЄТЬСЯ згорнутою, незалежно від збереженого
  // tdf_cabinet_nav, і згортання/розгортання ТУТ не повинно перезаписати
  // той самий кук — інакше відкриття/закриття рейки на сторінці сцени
  // тихо змінило би вигляд усього /cabinet для цього ж користувача.
  persistCollapse?: boolean;
  // DELF-сторінка тесту/examen blanc/пробного тесту (задача "DELF pages
  // get the cabinet shell") — пункт НАД звичайною навігацією: "До всіх
  // тестів DELF {рівень}" + під ним приглушений рядок з номером тесту.
  // На сторінці самого курсу (де й так відкривається таб "Тести") цей
  // пункт не передається взагалі.
  contextualItem?: { href: string; label: string; subLabel?: string };
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  // Реальний pathname — на сторінці сцени фільму (/courses/[productId]/
  // scenes/[sceneId]) жоден пункт меню не збігається з ним за префіксом,
  // тож жоден пункт там НЕ підсвічується активним (задача "no active item
  // on this page"), без потреби в синтетичному оверріді.
  const pathname = usePathname();

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    if (persistCollapse) {
      document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=${NAV_COOKIE_MAX_AGE}`;
    }
  }

  return (
    <aside className={`cabinet-sidebar ${collapsed ? "cabinet-sidebar--collapsed" : ""}`}>
      <div
        className={
          collapsed
            ? "cabinet-sidebar-logo-wrap flex justify-center pb-[18px]"
            : "cabinet-sidebar-logo-wrap cabinet-sidebar-logo pb-[18px]"
        }
      >
        <Link href="/cabinet" aria-label="Trucs d’French">
          {collapsed ? (
            <PlatformBadge size={46} />
          ) : (
            <PlatformWordmark size="sidebar" tone="dark" tagline align="left" />
          )}
        </Link>
      </div>

      <CabinetSidebarProfile
        fullName={fullName}
        avatarUrl={avatarUrl}
        avatarMascot={avatarMascot}
        collapsed={collapsed}
      />

      <nav aria-label={t(lang, "cabinet.nav.home")} className="flex w-full flex-col gap-[2px]">
        {contextualItem && (
          <>
            <Link
              href={contextualItem.href}
              className={`cabinet-nav-item cabinet-sidebar-contextual-link ${collapsed ? "w-full" : ""}`}
              aria-label={contextualItem.label}
            >
              {collapsed ? (
                <span className="cabinet-rail-icon">
                  <span className="cabinet-sidebar-contextual-circle">
                    <ArrowLeft size={14} aria-hidden="true" />
                  </span>
                </span>
              ) : (
                <span className="cabinet-sidebar-contextual-circle">
                  <ArrowLeft size={14} aria-hidden="true" />
                </span>
              )}
              {!collapsed && <span className="cabinet-sidebar-contextual-label">{contextualItem.label}</span>}
              {collapsed && (
                <span className="cabinet-tooltip" role="tooltip">
                  {contextualItem.label}
                </span>
              )}
            </Link>
            {!collapsed && contextualItem.subLabel && (
              <p className="cabinet-sidebar-contextual-sub text-xs">{contextualItem.subLabel}</p>
            )}
            <div className="cabinet-sidebar-divider my-2 border-t border-white/15" />
          </>
        )}

        {CABINET_PRIMARY_NAV.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            lang={lang}
            collapsed={collapsed}
            active={isNavItemActive(item.href, pathname, item.extraActivePrefixes)}
          />
        ))}

        <NavLink
          item={CABINET_PLACEMENT_TEST_NAV}
          lang={lang}
          collapsed={collapsed}
          active={pathname === CABINET_PLACEMENT_TEST_NAV.href}
        />

        <div className="cabinet-sidebar-divider my-2 border-t border-white/15" />

        <NavLink
          item={CABINET_SETTINGS_NAV}
          lang={lang}
          collapsed={collapsed}
          active={pathname === CABINET_SETTINGS_NAV.href}
        />

        {isTeacher && (
          <NavLink
            item={CABINET_ADMIN_NAV}
            lang={lang}
            collapsed={collapsed}
            active={pathname.startsWith("/admin")}
          />
        )}

        <form action={onSignOut}>
          <button
            type="submit"
            className="cabinet-nav-item w-full"
            aria-label={t(lang, "cabinet.nav.signOut")}
          >
            {collapsed ? (
              <span className="cabinet-rail-icon">
                <LogOut size={22} aria-hidden="true" />
              </span>
            ) : (
              <LogOut size={22} aria-hidden="true" />
            )}
            {!collapsed && <span>{t(lang, "cabinet.nav.signOut")}</span>}
            {collapsed && (
              <span className="cabinet-tooltip" role="tooltip">
                {t(lang, "cabinet.nav.signOut")}
              </span>
            )}
          </button>
        </form>
      </nav>

      <div
        className={
          collapsed
            ? "cabinet-sidebar-bottom mt-auto flex flex-col items-center gap-[10px]"
            : "cabinet-sidebar-bottom mt-auto flex flex-col gap-[10px]"
        }
      >
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={t(lang, collapsed ? "cabinet.nav.expand" : "cabinet.nav.collapse")}
          className={collapsed ? "cabinet-nav-item w-full justify-center" : "cabinet-nav-item w-full"}
        >
          {collapsed ? (
            <span className="cabinet-rail-icon">
              <ChevronRight size={22} aria-hidden="true" />
            </span>
          ) : (
            <>
              <ChevronLeft size={22} aria-hidden="true" />
              <span>{t(lang, "cabinet.nav.collapse")}</span>
            </>
          )}
        </button>

        {collapsed ? (
          <>
            <ThemeRailButton lang={lang} initialIsDark={initialIsDark} />
            <CabinetLangCycle current={lang} />
          </>
        ) : (
          <>
            <div className="px-1">
              <p className="cabinet-sidebar-section-label mb-1.5 text-xs font-semibold">
                {t(lang, "cabinet.nav.language")}
              </p>
              <LanguagePills current={lang} />
            </div>
            <div className="px-1">
              <p className="cabinet-sidebar-section-label mb-1.5 text-xs font-semibold">
                {t(lang, "cabinet.theme.label")}
              </p>
              <ThemePills lang={lang} initialIsDark={initialIsDark} />
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

function NavLink({
  item,
  lang,
  collapsed,
  active,
}: {
  item: { href: string; icon: LucideIcon; labelKey: MessageKey };
  lang: UiLang;
  collapsed: boolean;
  active: boolean;
}) {
  const Icon = item.icon;
  const label = t(lang, item.labelKey);

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className={`cabinet-nav-item ${active ? "cabinet-nav-item--active" : ""}`}
    >
      {collapsed ? (
        <span className="cabinet-rail-icon">
          <Icon size={22} aria-hidden="true" />
        </span>
      ) : (
        <Icon size={22} aria-hidden="true" />
      )}
      {!collapsed && <span>{label}</span>}
      {collapsed && (
        <span className="cabinet-tooltip" role="tooltip">
          {label}
        </span>
      )}
    </Link>
  );
}
