"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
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
import { CabinetSidebarProfile } from "@/components/cabinet/sidebar-profile";
import { Z_MODAL } from "@/lib/z-layers";

// v2 — форма стейту змінилась (expanded: string[] → expandedByGroup:
// Record<string,string>, задача "accordion for scenes"), новий ключ, щоб
// стара несумісна форма просто мовчки ігнорувалась (readStoredState і
// так валідує форму нижче, але окремий ключ чистіший за міграцію).
const GROUPS_STORAGE_KEY = "tdf_admin_course_sidebar_state_v2";

// Задача-фікс "sidebar hydration mismatch" — useLayoutEffect лише на
// клієнті (typeof window тут — модульна константа, обчислюється один раз
// при завантаженні модуля, в абсолютно ОКРЕМИХ JS-реалізаціях сервера й
// клієнта, тож не може розійтись МІЖ server-рендером і client-гідратацією
// ОДНОГО Й ТОГО Ж компонента, на відміну від typeof window УСЕРЕДИНІ
// lazy-ініціалізатора useState — саме це й було причиною розбіжності: той
// код виконується в ОБОХ середовищах для ОДНОГО Й ТОГО Ж виклику
// компонента). На сервері React.useEffect, на клієнті — useLayoutEffect
// (синхронно після коміту, до фарбування) — читання sessionStorage
// застосовується до першого фарбування, тож видимого "блимання" немає.
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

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

// Рядків у сітці тестів DELF — задача "3-column numbered grid for DELF
// tests": до 10 тестів рядків рівно стільки, скільки тестів (без порожніх
// рядків); від 10 — рівно 10 рядків (1-10/11-20/21-30 по колонках) і лише
// понад 30 усі три колонки ростуть РАЗОМ (max(10, ceil(total/3)) — звідси
// жодна колонка ніколи не переповнюється настільки, щоб зʼявилась
// четверта: 3 * rows завжди ≥ total).
function computeDelfGridRowCount(total: number): number {
  if (total <= 0) return 0;
  return total < 10 ? total : Math.max(10, Math.ceil(total / 3));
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
// CabinetSidebarProfile/PlatformWordmark), лише свій вміст — без мовних/
// темних пігулок (світла адмінка лише), без верхніх пунктів "Курси"/
// "Досягнення" (ті лишаються на /admin/courses і /admin/achievements-
// preview з їхнім ОКРЕМИМ старим AdminShell/AdminSidebar, незмінним).
// Групи "Кіно"/DELF — самі є тогл-рядками (не статичні лейбли під
// окремим пунктом "Курси", як у попередній ітерації) — розгортання/
// згортання групи й курсу пам'ятається в sessionStorage
// (GROUPS_STORAGE_KEY), переживає навігацію між сторінками цього ж
// курсу (і інших), доки не закриється вкладка.
//
// Задача "remove «Згорнути меню» from the constructor rail" — ЦЯ рейка
// більше не має власного стану collapsed/колапс-контролу взагалі (кнопка
// й усе, що служило лише їй, видалені); кабінет і /admin/courses (список)
// лишають свій СВІЙ контроль згортання незмінним — той самий кук
// tdf_cabinet_nav, що раніше читав і цей файл, тут більше не читається.
export function CourseSidebar({
  fullName,
  avatarUrl,
  avatarMascot,
  courses,
}: {
  fullName: string | null;
  avatarUrl: string | null;
  avatarMascot: string | null;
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

  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Дефолт — задача "default state: the group of the active course is open
  // and the active course expanded; other groups collapsed" — РІВНО те, що
  // сервер теж знає (currentType/currentCourseId, похідні від pathname,
  // однакові на сервері й при гідратації). Раніше тут ЖЕ, усередині
  // lazy-ініціалізатора, читався sessionStorage за умовою typeof window —
  // на сервері (SSR цього клієнтського компонента) window недосяжний, тож
  // там лишався чистий дефолт, а при гідратації ТОЙ САМИЙ ініціалізатор
  // викликається ЗНОВУ, але вже з window — міг повернути ширший набір
  // (інші раніше розгорнуті групи з sessionStorage), тож перший клієнтський
  // рендер (aria-expanded/шеврон/список сцен) не збігався з розміткою від
  // сервера — саме причина гідратаційної помилки. Збережений стан тепер
  // застосовується ОКРЕМО, після монтажу (useIsomorphicLayoutEffect нижче),
  // не тут.
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => (currentType ? new Set([currentType]) : new Set()));
  // expandedByGroup — один розгорнутий курс на групу (акордеон, задача
  // "only one film may show its scenes at a time ... in the same
  // group"): об'єкт сам не дозволяє двох значень під тим самим ключем.
  const [expandedByGroup, setExpandedByGroup] = useState<Record<string, string>>(() =>
    currentType && currentCourseId ? { [currentType]: currentCourseId } : {}
  );

  // Застосовує sessionStorage ПІСЛЯ першого (вже узгодженого з сервером)
  // рендера — useLayoutEffect (через useIsomorphicLayoutEffect) робить це
  // синхронно до фарбування, тож видимого "блимання" немає: браузер ще не
  // встиг намалювати дефолтний стан, коли стан уже домерджено збереженим.
  // []-залежність — рівно один раз при монтажі, не на кожну зміну
  // currentType/currentCourseId (ті вже оброблені render-time-adjustment
  // нижче, prevCourseId). Порядок мерджу зберігає ту саму пріоритетність,
  // що була раніше ("...stored, ...defaults" — активний курс завжди
  // перемагає застарілий запис у сховку): prev у момент виконання цього
  // ефекту — це й є щойно застосований "defaults", нічого іншого ще не
  // встигло його змінити.
  useIsomorphicLayoutEffect(() => {
    const stored = readStoredState();
    if (!stored) return;
    setOpenGroups((prev) => new Set([...prev, ...stored.openGroups]));
    setExpandedByGroup((prev) => ({ ...stored.expandedByGroup, ...prev }));
  }, []);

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
    <Link href="/admin/courses" aria-label="Trucs d’French" onClick={() => setMobileOpen(false)}>
      <PlatformWordmark size="sidebar" tone="dark" tagline align="left" />
    </Link>
  );

  const profile = (
    <CabinetSidebarProfile
      fullName={fullName}
      avatarUrl={avatarUrl}
      avatarMascot={avatarMascot}
      collapsed={false}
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
                      {isCourseOpen && type === "delf" && (
                        <div className="delf-test-panel">
                          <div className="delf-test-caption">Тести</div>
                          <div
                            className="delf-test-grid"
                            style={{
                              gridTemplateRows: `repeat(${computeDelfGridRowCount(c.children.length)}, minmax(34px, auto))`,
                            }}
                          >
                            {c.children.map((child) => (
                              <Link
                                key={child.key}
                                href={child.href}
                                onClick={() => setMobileOpen(false)}
                                aria-label={child.label}
                                className={`delf-test-cell ${
                                  pathname === child.href || (activeKey !== null && activeKey === child.key)
                                    ? "delf-test-cell--current"
                                    : ""
                                }`}
                              >
                                {child.key}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                      {isCourseOpen && type !== "delf" && (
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
      <RailLink href="/admin/courses" icon={List} label="До списку курсів" onNavigate={() => setMobileOpen(false)} />
      <RailLink href="/cabinet" icon={Home} label="До кабінету" onNavigate={() => setMobileOpen(false)} />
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

      <aside className="cabinet-sidebar">
        <div className="cabinet-sidebar-logo-wrap cabinet-sidebar-logo pb-[18px]">{logo}</div>

        <div className="admin-sidebar-profile-row">{profile}</div>

        <div className="flex w-full min-h-0 flex-1 flex-col gap-3">
          {search}
          {groups}
        </div>

        <nav aria-label="Курс" className="mt-auto flex w-full flex-col gap-[2px]">
          {bottomLinks}
        </nav>
      </aside>
    </>
  );
}

function RailLink({
  href,
  icon: Icon,
  label,
  onNavigate,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  onNavigate?: () => void;
}) {
  return (
    <Link href={href} aria-label={label} onClick={onNavigate} className="cabinet-nav-item">
      <Icon size={22} aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}
