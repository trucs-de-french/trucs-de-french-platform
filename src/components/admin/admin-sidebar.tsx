"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  GraduationCap,
  Home,
  List,
  Search,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { PlatformWordmark } from "@/components/platform-wordmark";
import { PlatformBadge } from "@/components/platform-badge";
import { CabinetSidebarProfile } from "@/components/cabinet/sidebar-profile";

const NAV_COOKIE = "tdf_cabinet_nav";
const NAV_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 рік — той самий кук/термін, що CabinetSidebar

export type AdminSidebarCourseChild = { key: string; label: string; href: string };
export type AdminSidebarCourse = {
  id: string;
  title: string;
  type: string;
  isPublished: boolean;
  archivedAt: string | null;
  children: AdminSidebarCourseChild[];
};

type CourseStatus = "published" | "draft" | "archived";

function courseStatus(c: Pick<AdminSidebarCourse, "isPublished" | "archivedAt">): CourseStatus {
  if (c.archivedAt) return "archived";
  return c.isPublished ? "published" : "draft";
}

// Кольоровий індикатор статусу курсу (опубліковано/чернетка/архів) —
// зелений/золотий/сірий, той самий набір, що вже позначає статус тестів на
// сторінці курсу — тут як крап перед назвою курсу в дереві рейки.
function StatusDot({ status }: { status: CourseStatus }) {
  const title = status === "published" ? "Опубліковано" : status === "draft" ? "Чернетка" : "Архів";
  const color =
    status === "published" ? "bg-emerald-500" : status === "draft" ? "bg-[var(--cabinet-gold)]" : "bg-neutral-400";
  return <span title={title} aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${color}`} />;
}

// Адмінський відповідник CabinetSidebar — ТІ САМІ компоненти/CSS-класи
// (.cabinet-sidebar/.cabinet-nav-item/.cabinet-rail-icon/.cabinet-tooltip/
// CabinetSidebarProfile/...), включно зі згортанням рейки (та сама кука
// tdf_cabinet_nav, що й кабінет — спільна звичка "рейка згорнута/
// розгорнута" для одного й того самого користувача в обох місцях).
// Задача-редизайн "reuse the cabinet shell, not a custom sidebar" (68ed26f
// мав власний indigo-сайдбар поза .cabinet-скоупом — --cabinet-* токени
// там були undefined) — тепер єдина рейка на ВСІ /admin/** сторінки:
// Курси (із деревом курсів під активним пунктом, раніше —
// CourseSwitcherSidebar), Досягнення, роздільник, До кабінету. Без мови/
// теми (задача "admin is light-only and Ukrainian-only") — лишається
// лише контрол згортання, той самий, що кабінет.
export function AdminSidebar({
  fullName,
  avatarUrl,
  avatarMascot,
  initialCollapsed,
  courses,
  showAchievements,
}: {
  fullName: string | null;
  avatarUrl: string | null;
  avatarMascot: string | null;
  initialCollapsed: boolean;
  courses: AdminSidebarCourse[];
  // Симулятор досягнень — поки єдина додаткова адмін-сторінка поза
  // Курсами; пункт пропускається, якщо його колись прибрати (задача
  // "skip the nav item if the current admin doesn't have that page").
  showAchievements: boolean;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const coursesActive = pathname.startsWith("/admin/courses");

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=${NAV_COOKIE_MAX_AGE}`;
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
        <Link href="/admin/courses" aria-label="Trucs d’French">
          {collapsed ? (
            <PlatformBadge size={46} />
          ) : (
            <PlatformWordmark size="sidebar" tone="dark" tagline align="left" />
          )}
        </Link>
        {/* "Адмінка" — єдине місце, що каже вчителю "ви в адмінці", під
            тим самим tagline-блоком, що логотип кабінету (tagline=true
            вище, "tout devient possible avec le français"). */}
        {!collapsed && (
          <p className="mt-1 font-heading text-[11px] font-bold uppercase tracking-[0.1em] text-[#f3d98b]">
            Адмінка
          </p>
        )}
      </div>

      <div className="admin-sidebar-profile-row">
        <CabinetSidebarProfile
          fullName={fullName}
          avatarUrl={avatarUrl}
          avatarMascot={avatarMascot}
          collapsed={collapsed}
          roleTag="ADMIN"
          href="/admin/courses"
        />
      </div>

      <nav aria-label="Адмінка" className="flex w-full flex-col gap-[2px]">
        <RailLink href="/admin/courses" icon={List} label="Курси" active={coursesActive} collapsed={collapsed} />

        {coursesActive && !collapsed && (
          <CourseTree courses={courses} pathname={pathname} />
        )}

        {showAchievements && (
          <RailLink
            href="/admin/achievements-preview"
            icon={Trophy}
            label="Досягнення"
            active={pathname.startsWith("/admin/achievements-preview")}
            collapsed={collapsed}
          />
        )}

        <div className="cabinet-sidebar-divider mt-2 mb-2 border-t border-white/15" />

        <RailLink href="/cabinet" icon={Home} label="До кабінету" active={false} collapsed={collapsed} />
      </nav>

      <div
        className={
          collapsed
            ? "cabinet-sidebar-bottom admin-sidebar-bottom mt-auto flex flex-col items-center gap-[10px]"
            : "cabinet-sidebar-bottom admin-sidebar-bottom mt-auto flex flex-col gap-[10px]"
        }
      >
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Розгорнути меню" : "Згорнути меню"}
          className={collapsed ? "cabinet-nav-item w-full justify-center" : "cabinet-nav-item w-full"}
        >
          {collapsed ? (
            <span className="cabinet-rail-icon">
              <ChevronRight size={22} aria-hidden="true" />
            </span>
          ) : (
            <>
              <ChevronLeft size={22} aria-hidden="true" />
              <span>Згорнути меню</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

function RailLink({
  href,
  icon: Icon,
  label,
  active,
  collapsed,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  active: boolean;
  collapsed: boolean;
}) {
  return (
    <Link
      href={href}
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

// Дерево курсів під активним пунктом "Курси" — те, що раніше рендерила
// CourseSwitcherSidebar (courses/[id]/layout.tsx, видалено): пошук,
// секції "Кіно"/DELF із gold-лейблом і count-бейджем, рядки курсів зі
// статус-крапом, розгорнутий активний курс, його сцени/тести під
// золотою вертикальною лінією. Кольори тепер — РЕАЛЬНІ --cabinet-*
// токени (ніяких --admin-*), бо вся рейка вже всередині .cabinet
// (admin/layout.tsx).
function CourseTree({ courses, pathname }: { courses: AdminSidebarCourse[]; pathname: string }) {
  const searchParams = useSearchParams();
  // Сторінки типу /tasks/new не мають власного href, що збігається з
  // жодною сценою/тестом (сам маршрут завжди один і той самий), але
  // приходять з ?sceneId=/?delfTestNumber= — той самий id, що вже key
  // пункту дерева (той самий механізм, що був у CourseSwitcherSidebar).
  const activeKey = searchParams.get("sceneId") ?? searchParams.get("delfTestNumber");
  const [query, setQuery] = useState("");
  // currentCourseId — з самого pathname, не окремий prop: "/admin/courses/
  // <id>/..." (виняток — "/admin/courses/new", не id курсу).
  const match = pathname.match(/^\/admin\/courses\/([^/]+)/);
  const currentCourseId = match && match[1] !== "new" ? match[1] : null;
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(currentCourseId ? [currentCourseId] : [])
  );

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const q = query.trim().toLowerCase();
  const filtered = q ? courses.filter((c) => c.title.toLowerCase().includes(q)) : courses;
  const film = filtered.filter((c) => c.type === "film");
  const delf = filtered.filter((c) => c.type === "delf");

  return (
    <div className="mb-1 ml-[var(--cabinet-item-pl)] mt-1 flex flex-col gap-3 pr-2">
      <Link
        href="/admin/courses"
        className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold ${
          pathname === "/admin/courses"
            ? "bg-[var(--cabinet-panel-bg)] text-[var(--cabinet-ink)]"
            : "text-white/80 hover:bg-white/10"
        }`}
      >
        <List size={14} aria-hidden="true" />
        До списку курсів
      </Link>

      <div className="relative">
        <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/60" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Пошук курсу"
          className="w-full rounded-full border border-white/15 bg-white/15 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/40"
        />
      </div>

      <CourseGroup
        label="Кіно"
        icon={Clapperboard}
        courses={film}
        currentCourseId={currentCourseId}
        pathname={pathname}
        activeKey={activeKey}
        expanded={expanded}
        onToggleExpanded={toggleExpanded}
      />
      <CourseGroup
        label="DELF"
        icon={GraduationCap}
        courses={delf}
        currentCourseId={currentCourseId}
        pathname={pathname}
        activeKey={activeKey}
        expanded={expanded}
        onToggleExpanded={toggleExpanded}
      />
      {filtered.length === 0 && <p className="text-xs text-white/60">Нічого не знайдено.</p>}
    </div>
  );
}

function CourseGroup({
  label,
  icon: Icon,
  courses,
  currentCourseId,
  pathname,
  activeKey,
  expanded,
  onToggleExpanded,
}: {
  label: string;
  icon: LucideIcon;
  courses: AdminSidebarCourse[];
  currentCourseId: string | null;
  pathname: string;
  activeKey: string | null;
  expanded: Set<string>;
  onToggleExpanded: (id: string) => void;
}) {
  if (courses.length === 0) return null;

  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#f3d98b]">
        <Icon size={12} className="shrink-0" />
        {label}
        <span className="ml-auto rounded-full bg-[#f3d98b] px-1.5 py-0.5 text-[10px] font-bold text-[#2f2c6b]">
          {courses.length}
        </span>
      </p>
      <ul className="flex flex-col gap-1">
        {courses.map((c) => {
          const isOpen = expanded.has(c.id) && c.children.length > 0;
          const status = courseStatus(c);
          const isActive = c.id === currentCourseId;
          return (
            <li key={c.id}>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onToggleExpanded(c.id)}
                  disabled={c.children.length === 0}
                  aria-label={isOpen ? "Згорнути" : "Розгорнути"}
                  className="shrink-0 rounded p-1 text-[#f3d98b]/70 hover:text-[#f3d98b] disabled:opacity-0"
                >
                  {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                </button>
                <Link
                  href={`/admin/courses/${c.id}`}
                  className={`flex flex-1 items-center gap-2 truncate rounded-lg px-2 py-1.5 text-xs ${
                    isActive
                      ? "bg-[var(--cabinet-panel-bg)] font-medium text-[var(--cabinet-ink)]"
                      : "text-white/85 hover:bg-white/10"
                  }`}
                >
                  <StatusDot status={status} />
                  <span className="truncate">{c.title}</span>
                </Link>
              </div>
              {isOpen && (
                <ul className="ml-5 mt-0.5 flex flex-col gap-0.5 border-l-2 border-[#f3d98b]/60 pl-2">
                  {c.children.map((child) => (
                    <li key={child.key}>
                      <Link
                        href={child.href}
                        className={`block truncate rounded-md px-2 py-1 text-[11px] ${
                          pathname === child.href || (activeKey !== null && activeKey === child.key)
                            ? "bg-white/15 font-medium text-white"
                            : "text-white/60 hover:bg-white/10 hover:text-white/90"
                        }`}
                      >
                        {child.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
