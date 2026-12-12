"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  GraduationCap,
  Home,
  List,
  Menu,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { PlatformWordmark } from "@/components/platform-wordmark";
import { PlatformBadge } from "@/components/platform-badge";
import { CabinetSidebarProfile } from "@/components/cabinet/sidebar-profile";
import { Z_MODAL } from "@/lib/z-layers";

const NAV_COOKIE = "tdf_cabinet_nav";
const NAV_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 рік — той самий кук/термін, що CabinetSidebar
// v2 — форма стейту змінилась (expanded: string[] → expandedByGroup:
// Record<string,string>, задача "accordion for scenes"), новий ключ, щоб
// стара несумісна форма просто мовчки ігнорувалась (readStoredState і
// так валідує форму нижче, але окремий ключ чистіший за міграцію).
const GROUPS_STORAGE_KEY = "tdf_admin_course_sidebar_state_v2";

export type CourseSidebarCourseChild = { key: string; label: string; href: string };
export type CourseSidebarCourse = {
  id: string;
  title: string;
  type: string;
  isPublished: boolean;
  archivedAt: string | null;
  children: CourseSidebarCourseChild[];
};

type CourseStatus = "published" | "draft" | "archived";

function courseStatus(c: Pick<CourseSidebarCourse, "isPublished" | "archivedAt">): CourseStatus {
  if (c.archivedAt) return "archived";
  return c.isPublished ? "published" : "draft";
}

// Групи дерева курсів (Кіно/DELF/...) виводяться з product.type —
// майбутні типи отримують свою групу автоматично (задача), лише без
// "гарного" лейбла/іконки (fallback — сам тип верхнім регістром + BookOpen).
const KNOWN_GROUPS: Record<string, { label: string; icon: LucideIcon }> = {
  film: { label: "Кіно", icon: Clapperboard },
  delf: { label: "DELF", icon: GraduationCap },
};
const KNOWN_GROUP_ORDER = ["film", "delf"];

function groupMeta(type: string): { label: string; icon: LucideIcon } {
  return KNOWN_GROUPS[type] ?? { label: type.toUpperCase(), icon: BookOpen };
}

// expandedByGroup: щонайбільше ОДИН розгорнутий курс на групу (задача
// "accordion for scenes: only one film may show its scenes at a time ...
// in the same group") — об'єкт сам гарантує це: один ключ (тип групи)
// не може тримати два значення одночасно, на відміну від Set<courseId>
// (той дозволяв кілька розгорнутих курсів одночасно в тій самій групі).
type SidebarState = { openGroups: string[]; expandedByGroup: Record<string, string> };

function readStoredState(): SidebarState | null {
  try {
    const raw = sessionStorage.getItem(GROUPS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !Array.isArray(parsed.openGroups) ||
      typeof parsed.expandedByGroup !== "object" ||
      parsed.expandedByGroup === null ||
      Array.isArray(parsed.expandedByGroup)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredState(state: SidebarState) {
  try {
    sessionStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // sessionStorage недоступний (приватний режим тощо) — стан просто не
    // переживе навігацію, не критично.
  }
}

// Рейка курс-редактора (/admin/courses/[id]/**) — задача "course pages use
// the same cabinet shell as the student platform": ТІ САМІ класи/
// компоненти, що CabinetSidebar (.cabinet-sidebar/.cabinet-nav-item/
// .cabinet-rail-icon/.cabinet-tooltip/CabinetSidebarProfile/PlatformWordmark),
// лише свій вміст — без мовних/темних пігулок (світла адмінка лише),
// без верхніх пунктів "Курси"/"Досягнення" (ті лишаються на /admin/courses
// і /admin/achievements-preview з їхнім ОКРЕМИМ старим AdminShell/
// AdminSidebar, незмінним). Групи "Кіно"/DELF — самі є тогл-рядками
// (не статичні лейбли під окремим пунктом "Курси", як у попередній
// ітерації) — розгортання/згортання групи й курсу пам'ятається в
// sessionStorage (GROUPS_STORAGE_KEY), переживає навігацію між сторінками
// цього ж курсу (і інших), доки не закриється вкладка.
export function CourseSidebar({
  fullName,
  avatarUrl,
  avatarMascot,
  initialCollapsed,
  courses,
}: {
  fullName: string | null;
  avatarUrl: string | null;
  avatarMascot: string | null;
  initialCollapsed: boolean;
  courses: CourseSidebarCourse[];
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Сторінки типу /tasks/new не мають власного href, що збігається з
  // жодною сценою/тестом, але приходять з ?sceneId=/?delfTestNumber() —
  // той самий id, що вже key пункту дерева.
  const activeKey = searchParams.get("sceneId") ?? searchParams.get("delfTestNumber");
  const match = pathname.match(/^\/admin\/courses\/([^/]+)/);
  const currentCourseId = match && match[1] !== "new" ? match[1] : null;
  const currentType = courses.find((c) => c.id === currentCourseId)?.type ?? null;

  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Дефолт — задача "default state: the group of the active course is open
  // and the active course expanded; other groups collapsed", об'єднаний зі
  // збереженим станом (sessionStorage), якщо він є. Обчислюється ПРЯМО в
  // lazy-інціалізаторі useState (викликається рівно раз за час життя
  // компонента, гарантія самого React, без useEffect/ref — обидва
  // заборонені тут лінтом: пряме setState усередині ефекту ловить
  // react-hooks/set-state-in-effect, читання ref.current під час рендеру
  // ловить react-hooks/refs). typeof window — на сервері (перший SSR-рендер
  // клієнтського компонента) sessionStorage недосяжний, тож там лишається
  // чистий дефолт; клієнтський рендер під час гідратації вже бачить window.
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => {
    const defaults = currentType ? [currentType] : [];
    const stored = typeof window !== "undefined" ? readStoredState() : null;
    return new Set([...defaults, ...(stored?.openGroups ?? [])]);
  });
  // expandedByGroup — один розгорнутий курс на групу (акордеон, задача
  // "only one film may show its scenes at a time ... in the same
  // group"): об'єкт сам не дозволяє двох значень під тим самим ключем.
  const [expandedByGroup, setExpandedByGroup] = useState<Record<string, string>>(() => {
    const defaults = currentType && currentCourseId ? { [currentType]: currentCourseId } : {};
    const stored = typeof window !== "undefined" ? readStoredState() : null;
    return { ...stored?.expandedByGroup, ...defaults };
  });

  // Навігація на ІНШИЙ активний курс — його групу відкриваємо, а сам курс
  // стає ЄДИНИМ розгорнутим у цій групі (той самий акордеон — перехід на
  // інший активний курс у тій самій групі закриває попередній, навіть
  // якщо користувач його сам розгорнув). Той самий render-time-adjustment
  // патерн, що вище (prevCourseId замінює deps-масив useEffect).
  const [prevCourseId, setPrevCourseId] = useState(currentCourseId);
  if (currentCourseId !== prevCourseId) {
    setPrevCourseId(currentCourseId);
    if (currentCourseId && currentType) {
      setExpandedByGroup((prev) => ({ ...prev, [currentType]: currentCourseId }));
      setOpenGroups((prev) => (prev.has(currentType) ? prev : new Set(prev).add(currentType)));
    }
  }

  // Персист при будь-якій зміні — пише в зовнішню систему (sessionStorage),
  // а не React-стан, тож це саме той ефект, для якого useEffect призначений
  // (на відміну від двох lazy-інціалізаторів вище, що лише ЧИТАЮТЬ той
  // самий сховок). Наступний монтаж (інша сторінка цього ж курсу чи інший
  // курс) підхопить записане тут через ці lazy-інціалізатори.
  useEffect(() => {
    writeStoredState({ openGroups: [...openGroups], expandedByGroup });
  }, [openGroups, expandedByGroup]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=${NAV_COOKIE_MAX_AGE}`;
  }

  function toggleGroup(type: string) {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }

  // Відкриває id у своїй групі (type) — акордеон: будь-який курс, уже
  // розгорнутий у ТІЙ САМІЙ групі, автоматично закривається (один ключ
  // об'єкта тримає лише одне значення). Повторний клік на вже відкритий
  // курс закриває його (звичайний тогл).
  function toggleCourse(type: string, id: string) {
    setExpandedByGroup((prev) => {
      if (prev[type] === id) {
        const next = { ...prev };
        delete next[type];
        return next;
      }
      return { ...prev, [type]: id };
    });
  }

  const q = query.trim().toLowerCase();
  const filtered = q ? courses.filter((c) => c.title.toLowerCase().includes(q)) : courses;
  const byType = new Map<string, CourseSidebarCourse[]>();
  for (const c of filtered) {
    const list = byType.get(c.type) ?? [];
    list.push(c);
    byType.set(c.type, list);
  }
  const types = [
    ...KNOWN_GROUP_ORDER.filter((t) => byType.has(t)),
    ...[...byType.keys()].filter((t) => !KNOWN_GROUP_ORDER.includes(t)).sort(),
  ];

  const logo = (
    <Link
      href="/admin/courses"
      aria-label="Trucs d’French"
      onClick={() => setMobileOpen(false)}
    >
      {collapsed ? (
        <PlatformBadge size={46} />
      ) : (
        <PlatformWordmark size="sidebar" tone="dark" tagline align="left" />
      )}
    </Link>
  );

  const profile = (
    <CabinetSidebarProfile
      fullName={fullName}
      avatarUrl={avatarUrl}
      avatarMascot={avatarMascot}
      collapsed={collapsed}
      roleTag="ADMIN"
      href="/admin/courses"
    />
  );

  const search = (
    <div className="relative">
      <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/60" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Пошук курсу"
        className="w-full rounded-full border border-white/15 bg-white/15 py-1.5 pl-8 pr-3 text-sm text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/40"
      />
    </div>
  );

  // "Variant B" дерева курсів (затверджений дизайн) — усі нові класи нижче
  // (group-header*/course-row*/scene-*) СКОПОВАНІ під .course-sidebar-tree
  // у globals.css, тож нічого з них не протікає за межі цього дерева.
  const groups = (
    <div className="course-sidebar-tree">
      {types.map((type) => {
        const { label, icon: Icon } = groupMeta(type);
        const list = byType.get(type) ?? [];
        const isOpen = openGroups.has(type);
        return (
          <div key={type} className="group-block">
            <button
              type="button"
              onClick={() => toggleGroup(type)}
              aria-expanded={isOpen}
              className="group-header"
            >
              <Icon size={16} strokeWidth={2.2} className="group-header-icon" aria-hidden="true" />
              <span className="group-header-label">{label}</span>
              <span className="group-header-badge">{list.length}</span>
              {isOpen ? (
                <ChevronDown size={14} className="group-header-chevron" aria-hidden="true" />
              ) : (
                <ChevronRight size={14} className="group-header-chevron" aria-hidden="true" />
              )}
            </button>
            {isOpen && (
              <ul className="flex flex-col">
                {list.map((c) => {
                  const isCourseOpen = expandedByGroup[type] === c.id && c.children.length > 0;
                  const status = courseStatus(c);
                  const isActive = c.id === currentCourseId;
                  return (
                    <li key={c.id}>
                      <div className={`course-row ${isActive ? "course-row--active" : ""}`}>
                        <button
                          type="button"
                          onClick={() => toggleCourse(type, c.id)}
                          disabled={c.children.length === 0}
                          aria-label={isCourseOpen ? "Згорнути" : "Розгорнути"}
                          className="course-row-toggle"
                        >
                          {isCourseOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                        </button>
                        <Link
                          href={`/admin/courses/${c.id}`}
                          onClick={() => setMobileOpen(false)}
                          className="course-row-link"
                        >
                          <span className={`course-row-status-dot course-row-status-dot--${status}`} title={
                            status === "published" ? "Опубліковано" : status === "draft" ? "Чернетка" : "Архів"
                          } />
                          <span className="course-row-title">{c.title}</span>
                        </Link>
                      </div>
                      {isCourseOpen && (
                        <div className="scene-panel">
                          {c.children.map((child) => (
                            <Link
                              key={child.key}
                              href={child.href}
                              onClick={() => setMobileOpen(false)}
                              className={`scene-row ${
                                pathname === child.href || (activeKey !== null && activeKey === child.key)
                                  ? "scene-row--current"
                                  : ""
                              }`}
                            >
                              {child.label}
                            </Link>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
      {filtered.length === 0 && <p className="no-results">Нічого не знайдено.</p>}
    </div>
  );

  const bottomLinks = (
    <div className="flex flex-col gap-0.5 border-t border-white/15 pt-3">
      <RailLink href="/admin/courses" icon={List} label="До списку курсів" collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
      <RailLink href="/cabinet" icon={Home} label="До кабінету" collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
    </div>
  );

  return (
    <>
      <div className="mb-4 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-neutral-50"
        >
          <Menu size={16} />
          Курс
        </button>
      </div>

      {mobileOpen && (
        <div className={`fixed inset-0 ${Z_MODAL} md:hidden`} role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[80vw] flex-col gap-4 overflow-y-auto bg-gradient-to-b from-[var(--cabinet-frame-from)] to-[var(--cabinet-frame-to)] p-4 text-white">
            <div className="flex items-center justify-between">
              {logo}
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Закрити" className="text-white/70 hover:text-white">
                <X size={18} />
              </button>
            </div>
            {profile}
            {search}
            {groups}
            {bottomLinks}
          </div>
        </div>
      )}

      <aside className={`cabinet-sidebar ${collapsed ? "cabinet-sidebar--collapsed" : ""}`}>
        <div
          className={
            collapsed
              ? "cabinet-sidebar-logo-wrap flex justify-center pb-[18px]"
              : "cabinet-sidebar-logo-wrap cabinet-sidebar-logo pb-[18px]"
          }
        >
          {logo}
        </div>

        <div className="admin-sidebar-profile-row">{profile}</div>

        {!collapsed && (
          <div className="flex w-full min-h-0 flex-1 flex-col gap-3">
            {search}
            {groups}
          </div>
        )}

        <nav aria-label="Курс" className="mt-auto flex w-full flex-col gap-[2px]">
          {collapsed ? (
            <>
              <RailLink href="/admin/courses" icon={List} label="До списку курсів" collapsed />
              <RailLink href="/cabinet" icon={Home} label="До кабінету" collapsed />
            </>
          ) : (
            bottomLinks
          )}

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
        </nav>
      </aside>
    </>
  );
}

function RailLink({
  href,
  icon: Icon,
  label,
  collapsed,
  onNavigate,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link href={href} aria-label={label} onClick={onNavigate} className="cabinet-nav-item">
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
