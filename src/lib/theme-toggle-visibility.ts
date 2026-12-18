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
// сторінки /courses (тести, матеріали) тоді ще були без власного
// перемикача.
//
// ОНОВЛЕННЯ (задача "DELF pages pick up the cabinet shell"): курс-
// сторінка DELF (/courses/[productId]), сторінка тесту (.../tests/
// [testNumber]) і залогінений /try/[slug] тепер теж мають рейку з
// перемикачем — АЛЕ той самий URL у кожного з них інколи рендериться
// БЕЗ рейки (анонім, чи — для курс-сторінки — product.type не "delf"
// узагалі, звичайний список сцен): чистого pathname тут НЕДОСТАТНЬО,
// щоб відрізнити "є рейка" від "немає". Ці три шляхи свідомо НЕ додані
// в список нижче — замість цього плаваюча кнопка/її spacer сховані
// суто по CSS (globals.css, `body:has(.cabinet) .theme-toggle-fab`) —
// клас .cabinet є в DOM РІВНО тоді, коли рейка справді змонтована,
// незалежно від шляху/типу продукту/авторизації, без ризику сховати
// кнопку там, де рейки насправді нема.
const SCENE_PAGE_PATH_RE = /^\/courses\/[^/]+\/scenes\/[^/]+$/;

export function shouldShowFloatingThemeToggle(pathname: string | null): boolean {
  if (pathname?.startsWith("/cabinet")) return false;
  if (pathname?.startsWith("/admin")) return false;
  if (pathname && SCENE_PAGE_PATH_RE.test(pathname)) return false;
  return true;
}
