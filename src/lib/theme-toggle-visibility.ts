// Єдине джерело правди "на цій сторінці плаваюча ThemeToggle (theme-
// toggle.tsx) показується чи ні" — раніше жило лише всередині theme-
// toggle-gate.tsx; задача-фікс "empty band reserved for the floating
// toggle on pages that no longer show it" (layout.tsx) потребує ТОЇ Ж
// перевірки ще в одному місці (ThemeToggleSpacer) — винесено сюди, щоб
// не тримати два окремі списки шляхів, які можуть розійтися.
//
// Сторінки з власним AdminShell (admin-shell.tsx) — рейка там уже має
// свій перемикач "Тема" (той самий useTheme()), плаваюча кнопка там
// лише заважала б. Точний список, НЕ pathname.startsWith("/admin") —
// глибокий редактор курсу (courses/new/**, courses/[id]/**) досі без
// власного перемикача теми, плаваюча кнопка там лишається потрібною.
const ADMIN_SHELL_PATHS = ["/admin/courses", "/admin/achievements-preview"];

// Сторінка сцени фільму (/courses/[productId]/scenes/[sceneId]) — має
// власний перемикач теми (рейка кабінету на десктопі; на телефоні —
// через "•••" у нижній панелі кабінету, scene-header-card.tsx), той
// самий useTheme() — плаваюча кнопка там лише дублювала б. Лише ЦЯ
// конкретна форма шляху (не весь /courses) — сторінка курсу й інші
// сторінки /courses (тести, матеріали) досі без власного перемикача,
// плаваюча кнопка там лишається потрібною.
const SCENE_PAGE_PATH_RE = /^\/courses\/[^/]+\/scenes\/[^/]+$/;

export function shouldShowFloatingThemeToggle(pathname: string | null): boolean {
  if (pathname?.startsWith("/cabinet")) return false;
  if (pathname && ADMIN_SHELL_PATHS.includes(pathname)) return false;
  if (pathname && SCENE_PAGE_PATH_RE.test(pathname)) return false;
  return true;
}
