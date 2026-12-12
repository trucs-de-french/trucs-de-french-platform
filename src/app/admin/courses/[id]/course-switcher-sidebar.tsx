"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Clapperboard,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Home,
  List,
  Menu,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { PlatformWordmark } from "@/components/platform-wordmark";
import { Z_MODAL } from "@/lib/z-layers";

export type SidebarCourseChild = { key: string; label: string; href: string };
export type SidebarCourse = {
  id: string;
  title: string;
  type: string;
  isPublished: boolean;
  archivedAt: string | null;
  children: SidebarCourseChild[];
};

type CourseStatus = "published" | "draft" | "archived";

function courseStatus(c: Pick<SidebarCourse, "isPublished" | "archivedAt">): CourseStatus {
  if (c.archivedAt) return "archived";
  return c.isPublished ? "published" : "draft";
}

// Кольоровий індикатор статусу курсу (опубліковано/чернетка/архів) —
// зелений/золотий/сірий, той самий набір, що вже позначає статус тестів на
// сторінці курсу (bg-accent/bg-brand/bg-neutral-100 там), тут — як трикольоровий
// крап перед назвою курсу в дереві сайдбару.
function StatusDot({ status }: { status: CourseStatus }) {
  const title =
    status === "published" ? "Опубліковано" : status === "draft" ? "Чернетка" : "Архів";
  const color =
    status === "published"
      ? "bg-emerald-500"
      : status === "draft"
        ? "bg-[var(--admin-gold)]"
        : "bg-neutral-400";
  return <span title={title} aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${color}`} />;
}

export function CourseSwitcherSidebar({
  courses,
  currentCourseId,
}: {
  courses: SidebarCourse[];
  currentCourseId: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Сторінки типу /tasks/new не мають власного href, що збігається з
  // жодною сценою/тестом (сам маршрут завжди один і той самий), але
  // приходять з ?sceneId=/?delfTestNumber= — той самий id, що вже key
  // пункту сайдбару. Без прив'язки до конкретного шаблону шляху: будь-яка
  // сторінка, що дотримується цієї ж угоди про query-параметри, підсвітиться
  // так само.
  const activeKey = searchParams.get("sceneId") ?? searchParams.get("delfTestNumber");
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  // Поточний курс розгорнутий одразу — користувач і так у ньому; можна
  // розгорнути кілька курсів одночасно (не строгий accordion "лише один").
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([currentCourseId]));

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Лого + підпис "Адмінка" напряму (не AdminLogo — той без tone, темний
  // текст на завжди-світлій рейці; тут рейка завжди indigo-градієнт, тож
  // потрібен tone="dark", той самий приклад, що CabinetSidebar/AdminSidebar).
  const logo = (
    <Link
      href="/admin/courses"
      aria-label="Trucs d'French"
      onClick={() => setMobileOpen(false)}
      className="flex flex-col items-start leading-tight"
    >
      <PlatformWordmark size="sidebar" tone="dark" align="left" />
      <span className="mt-1 text-[11px] font-semibold tracking-wide text-[var(--admin-gold)]">Адмінка</span>
    </Link>
  );

  const bottomLinks = (
    <div className="mt-auto flex flex-col gap-0.5 border-t border-white/15 pt-3">
      <Link
        href="/admin/courses"
        onClick={() => setMobileOpen(false)}
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/85 hover:bg-white/10"
      >
        <List size={16} className="text-[var(--admin-gold)]" aria-hidden="true" />
        До списку курсів
      </Link>
      <Link
        href="/cabinet"
        onClick={() => setMobileOpen(false)}
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/85 hover:bg-white/10"
      >
        <Home size={16} className="text-[var(--admin-gold)]" aria-hidden="true" />
        До кабінету
      </Link>
    </div>
  );

  const q = query.trim().toLowerCase();
  const filtered = q ? courses.filter((c) => c.title.toLowerCase().includes(q)) : courses;
  const film = filtered.filter((c) => c.type === "film");
  const delf = filtered.filter((c) => c.type === "delf");

  const list = (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search
          size={14}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/60"
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Пошук курсу"
          className="w-full rounded-full border border-white/15 bg-white/15 py-1.5 pl-8 pr-3 text-sm text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/40"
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
        onNavigate={() => setMobileOpen(false)}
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
        onNavigate={() => setMobileOpen(false)}
      />
      {filtered.length === 0 && <p className="text-sm text-white/60">Нічого не знайдено.</p>}
    </div>
  );

  return (
    <>
      <div className="mb-4 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800"
        >
          <Menu size={16} />
          Курси
        </button>
      </div>

      {mobileOpen && (
        <div className={`fixed inset-0 ${Z_MODAL} lg:hidden`} role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[80vw] flex-col gap-4 overflow-y-auto bg-gradient-to-b from-[var(--admin-frame-from)] to-[var(--admin-frame-to)] p-4 text-white">
            <div className="flex items-center justify-between">
              {logo}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Закрити"
                className="text-white/70 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            {list}
            {bottomLinks}
          </div>
        </div>
      )}

      <aside className="hidden w-56 shrink-0 flex-col gap-4 overflow-y-auto rounded-2xl bg-gradient-to-b from-[var(--admin-frame-from)] to-[var(--admin-frame-to)] p-4 text-white lg:sticky lg:top-6 lg:flex lg:max-h-[calc(100vh-3rem)] lg:self-start">
        {logo}
        {list}
        {bottomLinks}
      </aside>
    </>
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
  onNavigate,
}: {
  label: string;
  icon: LucideIcon;
  courses: SidebarCourse[];
  currentCourseId: string;
  pathname: string;
  activeKey: string | null;
  expanded: Set<string>;
  onToggleExpanded: (id: string) => void;
  onNavigate: () => void;
}) {
  if (courses.length === 0) return null;

  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--admin-gold)]">
        <Icon size={13} className="shrink-0" />
        {label}
        <span className="ml-auto rounded-full bg-[var(--admin-gold)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--admin-active-ink)]">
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
                  className="shrink-0 rounded p-1 text-[var(--admin-gold)]/70 hover:text-[var(--admin-gold)] disabled:opacity-0"
                >
                  {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                <Link
                  href={`/admin/courses/${c.id}`}
                  onClick={onNavigate}
                  className={`flex flex-1 items-center gap-2 truncate rounded-lg px-2 py-2 text-sm ${
                    isActive
                      ? "bg-[var(--admin-active-bg)] font-medium text-[var(--admin-active-ink)]"
                      : "text-white/85 hover:bg-white/10"
                  }`}
                >
                  <StatusDot status={status} />
                  <span className="truncate">{c.title}</span>
                </Link>
              </div>
              {isOpen && (
                <ul className="ml-5 mt-0.5 flex flex-col gap-0.5 border-l-2 border-[var(--admin-gold)]/60 pl-2">
                  {c.children.map((child) => (
                    <li key={child.key}>
                      <Link
                        href={child.href}
                        onClick={onNavigate}
                        className={`block truncate rounded-md px-2 py-1 text-xs ${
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
