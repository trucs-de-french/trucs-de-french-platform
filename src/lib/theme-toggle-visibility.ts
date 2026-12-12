// Єдине джерело правди "на цій сторінці плаваюча ThemeToggle (theme-
// toggle.tsx) показується чи ні" — раніше жило лише всередині theme-
// toggle-gate.tsx; задача-фікс "empty band reserved for the floating
// toggle on pages that no longer show it" (layout.tsx) потребує ТОЇ Ж
// перевірки ще в одному місці (ThemeToggleSpacer) — винесено сюди, щоб
// не тримати два окремі списки шляхів, які можуть розійтися.
//
// Задача-фікс "admin has a light theme only, no floating toggle anywhere
// in /admin" — раніше тут був точний список (ADMIN_SHELL_PATHS: лише
// courses/page.tsx й achievements-preview/page.tsx, бо AdminShell уже має
// свій перемикач "Тема"), а глибокий редактор курсу (courses/new/**,
// courses/[id]/**) лишався БЕЗ винятку — плаваюча кнопка там давала
// змогу перемкнути сайт у темну тему, а .admin-scope (globals.css)
// форсує світлу лише для CSS-змінних, не для системної теми сайту
// загалом. pathname.startsWith("/admin") тепер покриває УСЮ адмінку
// одним правилом — жодна /admin-сторінка (існуюча чи майбутня) більше
// не потребує власного винятку в цьому списку.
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
  if (pathname?.startsWith("/admin")) return false;
  if (pathname && SCENE_PAGE_PATH_RE.test(pathname)) return false;
  return true;
}
