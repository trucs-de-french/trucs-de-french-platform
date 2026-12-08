"use client";

// Верх сторінки сцени — ОДНА індиго-картка (скролиться з контентом, НЕ
// fixed — задача прямо вимагає). Задача-виправлення "clean thumbnails,
// number shown separately" (заміняє корінний бейдж-язичок, що раніше
// малювався ПРЯМО на мініатюрі): мініатюра (якщо є) тепер чиста, номер —
// власний великий золотий елемент ПОРУЧ із нею, завжди показаний (і коли
// мініатюри нема, і коли картинка впала), тож "номер" ніколи не
// подвоюється й ніколи не зникає.
//
// Десктоп/планшет (один рядок): мініатюра (опційно) → великий номер →
// тонкий золотий роздільник → золотий чип+заголовок (flex-1) → перемикач.
// Телефон (три рядки): [мініатюра (опційно) + номер + кнопка теми в
// кутку] / [чип+заголовок, на всю ширину] / [перемикач, на всю ширину].
// Роздільник лише на десктопі/планшеті (задача явно каже "No divider" для
// телефону).
//
// ОДИН спільний flex-wrap контейнер для ВСЬОГО рядка — не два окремі
// дерева для десктопу/телефону: кожен елемент, що на телефоні має впасти
// на свій власний рядок (чип+заголовок, перемикач), має w-full (100%-
// широкий flex-елемент завжди переноситься на новий рядок за flex-wrap) і
// md:w-auto/md:flex-1 (повертається в один спільний рядок на десктопі/
// планшеті). Кнопка теми — навпаки, лише на телефоні (md:hidden), з
// ml-auto, щоб лишитись у кутку ПЕРШОГО рядка (до того, як чип+заголовок,
// 100%-широкий на телефоні, перенесе решту вмісту на новий рядок).
// Жодного дублювання стану перемикача (відкритий/закритий попап) — лише
// ОДИН його екземпляр у дереві.
//
// Кожен var(--cabinet-*) тут має явний fallback, що дорівнює СЬОГОДНІШНЬОМУ
// значенню того самого токена (.cabinet/.scene-cabinet-surface, globals.css)
// — не нова палітра, лише запобіжник від застарілого кешу/збірки.
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronDown, Check, Sun, Moon } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { FilmSceneRow } from "@/lib/cabinet/film-page-data";
import { findAdjacentScenes } from "@/lib/cabinet/scene-adjacent";
import { useTheme } from "@/lib/use-theme";
import { SceneThumbnailImage } from "@/components/cabinet/scene-thumbnail-image";

// Фон картки — та сама рейка/рамка кабінету (--cabinet-frame-from/-to);
// незмінна в обох темах сайту (задача явно каже "the indigo header card
// itself stays as is"), тож лишається інлайн-стилем, не CSS-класом.
const CARD_BG = "linear-gradient(135deg, var(--cabinet-frame-from, #2f2c6b), var(--cabinet-frame-to, #4b46da))";
// Рамка — задача-фікс "same gold border as the Відео-бар, DARK theme
// only": більше НЕ інлайн-стиль (border:1px solid rgba(255,255,255,.16),
// колишній CARD_BORDER) — інлайн-стиль має найвищу специфічність у CSS,
// жоден CSS-клас не міг би перебити лише темну тему, лишивши світлу
// незмінною. Значення (світле/дефолтне й темне) тепер у
// .scene-header-card-border (globals.css): світле — те саме rgba(255,
// 255,255,.16), що було тут; темне — var(--gold-border-dark-50), той
// самий токен, що "Відео"-бар (.scene-bar, --glass-bar-border) сам
// резолвить у темній темі.
// Золотий — те саме в обох темах сайту (номер сцени, чип фільму, і
// Наступна-стрілка в ТЕМНІЙ темі лише — світла перекриває колір стрілки
// окремим класом нижче, scene-switcher-arrow--next).
const GOLD_FILL = "linear-gradient(135deg, var(--cabinet-gold-light, #f6dc8e), var(--cabinet-gold, #d9b765))";
const FOCUS_RING = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const FOCUS_RING_GOLD = `${FOCUS_RING} focus-visible:outline-[var(--cabinet-gold,#d9b765)]`;

const ARROW_BASE = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full";
// Перемикач/попап — колір/фон тепер через CSS-класи (globals.css,
// .scene-switcher-*), НЕ інлайн-стиль: задача "light theme only" вимагає
// різних значень за .light-класом ЧИ системною світлою темою
// (prefers-color-scheme) одночасно — обидва шляхи вже є готовим
// парним патерном у globals.css (.light X + @media{:root:not(.dark) X}),
// інлайн-стиль так гнучко не перемикається.
const ARROW_PREVIOUS = `${ARROW_BASE} scene-switcher-arrow--prev ${FOCUS_RING_GOLD}`;
// Наступна — своя заливка (градієнт золота в темній темі, суцільний
// індиго в світлій — задача явно розрізняє їх за темою) і текст, обидва
// в .scene-switcher-arrow--next; вимкнена (остання сцена) не має класу
// заливки взагалі, лишається видимою, але тьмяною в обох темах.
const ARROW_NEXT = `${ARROW_BASE} scene-switcher-arrow--next ${FOCUS_RING_GOLD}`;
const ARROW_DISABLED = `${ARROW_BASE} scene-switcher-arrow--disabled cursor-default`;

// Кнопка теми (лише телефон, у кутку картки) — поза задачею "light theme
// only" (задача явно перелічує лише капсулу/попап), лишається темною
// капсульною поверхнею в обох темах, як і раніше.
const THEME_BTN_BG = "var(--surface-1, #0a0e38)";
const THEME_BTN_BORDER = "1px solid rgba(255, 255, 255, 0.14)";
const THEME_BTN = `flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 ${FOCUS_RING_GOLD}`;

export function SceneHeaderCard({
  lang,
  productId,
  filmTitle,
  sceneTitle,
  scenes,
  currentSceneId,
  initialIsDark,
}: {
  lang: UiLang;
  productId: string;
  filmTitle: string;
  sceneTitle: string;
  scenes: FilmSceneRow[];
  currentSceneId: string;
  initialIsDark: boolean | null;
}) {
  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const { isDark, setTheme } = useTheme(initialIsDark);

  const current = scenes.find((s) => s.id === currentSceneId) ?? null;
  const { previous, next } = findAdjacentScenes(scenes, currentSceneId);

  // thumbnailUrl уже валідований validateR2ImageUrl у film-page-data.ts
  // (getFilmPageData, та сама функція, що дані для /cabinet/library/
  // [productId]) — current тут узагалі з тих самих даних (scenes проп,
  // page.tsx передає cabinetNav.scenes), повторної валідації/запиту не
  // потрібно. imgFailed — задача "if the image fails to load": onError
  // на самому <img> (усередині SceneThumbnailImage) перемикає цей
  // прапорець, showThumbnail стає false, і мініатюра просто не
  // рендериться — великий номер нижче показаний УСЕ ОДНО, незалежно від
  // showThumbnail, тож нічого додатково "перемикати" на фолбек не
  // потрібно. Скидати прапорець в ефекті не потрібно — навігація на іншу
  // сцену (інший href) рендерить ЦЕЙ клієнтський компонент заново
  // (сторінка сцени без власного layout.tsx, немає спільного persisted-
  // дерева між сценами), тож imgFailed щоразу стартує з false.
  const [imgFailed, setImgFailed] = useState(false);
  const showThumbnail = Boolean(current?.thumbnailUrl) && !imgFailed;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      // Радіус (16px -> rounded-2xl) і відступи (16px телефон, 22/24/24
      // десктоп, брейкпоінт 640px) — ті самі, що .glass-block-panel
      // (globals.css), картка "Відео" нижче; ширина — та сама max-w-3xl
      // колонка контенту (сторінка сцени, page.tsx), тут нічого зайвого
      // не обмежує.
      //
      // БЕЗ власного margin-bottom — задача-виправлення "32px gap to
      // Відео instead of 12-16px": цей margin лише стикався б ЗІ
      // ЗБІГОМ (margin collapse бере МАКСИМУМ із двох сусідніх margin, не
      // суму) з mt-N обгортки секцій у page.tsx, тож зменшення ЛИШЕ тут
      // не мало б ефекту, поки той mt- лишається більшим. Один margin —
      // на ТІЙ обгортці (page.tsx), не тут, той самий принцип, що вже
      // діє для h1 в анонімному фолбеку (той теж без власного
      // margin-bottom).
      className="scene-cabinet-surface scene-header-card-border flex w-full flex-wrap items-center gap-3 rounded-2xl p-4 sm:px-6 sm:pb-6 sm:pt-[22px]"
      style={{ background: CARD_BG }}
    >
      {showThumbnail && (
        // 16:9 мініатюра сцени (88×50 телефон, 128×72 десктоп/планшет) —
        // тепер ЧИСТА (жодного номера на ній, задача-виправлення "clean
        // thumbnails"); тонка золота рамка — .scene-header-thumbnail
        // (globals.css), ФІКСОВАНИЙ золотий (--cabinet-gold, той самий,
        // що номер/чип), ОДНАКОВИЙ в обох темах, а не --cabinet-line
        // (задача-виправлення "thumbnail border looks bluish in dark
        // theme" — --cabinet-line сам перемикається на справжній синій
        // border-blue у темній темі, звідси й була синя рамка). Сам
        // рендер — SceneThumbnailImage, спільний з film-scene-row.tsx.
        <div className="scene-header-thumbnail relative h-[50px] w-[88px] shrink-0 overflow-hidden rounded-xl bg-[var(--surface-1,#0a0e38)] sm:h-[72px] sm:w-[128px]">
          <SceneThumbnailImage
            thumbnailUrl={current!.thumbnailUrl!}
            thumbnailFocusX={current!.thumbnailFocusX}
            thumbnailFocusY={current!.thumbnailFocusY}
            onError={() => setImgFailed(true)}
          />
        </div>
      )}

      {/* Великий золотий номер — ЗАВЖДИ показаний (є мініатюра чи нема,
          незалежно від showThumbnail), 32px телефон / 48px десктоп-
          планшет, bold, tabular-nums, line-height:1 (leading-none) — та
          самі вимоги задачі. aria-hidden — номер УЖЕ озвучується через
          aria-label перемикача нижче ("Сцена N з M"), без цього студент
          почув би його двічі. */}
      <div
        aria-hidden="true"
        className="shrink-0 font-heading text-[32px] font-bold leading-none tabular-nums text-[var(--cabinet-gold,#d9b765)] md:text-[48px]"
      >
        {current?.number ?? ""}
      </div>

      {/* Тонкий золотий роздільник — лише десктоп/планшет (задача явно
          каже "No divider" для телефону), 0.5px (підпіксельна лінія на
          Retina), ~45% прозорості (#d9b765 -> rgba(217,183,101,.45)).
          self-stretch — висота роздільника тягнеться на всю висоту
          flex-рядка (вирівнюється з номером/мініатюрою/заголовком). */}
      <div
        aria-hidden="true"
        className="hidden self-stretch md:block"
        style={{ borderLeft: "0.5px solid rgba(217, 183, 101, 0.45)" }}
      />

      {/* Кнопка теми — лише на телефоні (той самий useTheme(), що й рейка
          кабінету на десктопі); плаваючий ThemeToggle прибраний для
          всього цього шляху через theme-toggle-gate.tsx. ml-auto і
          позиція В ДОМІ ПЕРЕД чипом+заголовком (нижче) — задача "number
          and the theme button in the corner" (перший рядок телефону):
          чип+заголовок, 100%-широкий на телефоні, переноситься на
          власний рядок за flex-wrap, тож кнопка встигає "прилипнути" до
          правого краю ПЕРШОГО рядка (мініатюра+номер+ця кнопка), ще до
          того переносу. */}
      <button
        type="button"
        onClick={() => setTheme(!isDark)}
        aria-label={t(lang, isDark ? "cabinet.theme.toLight" : "cabinet.theme.toDark")}
        className={`${THEME_BTN} ml-auto md:hidden`}
        style={{ background: THEME_BTN_BG, border: THEME_BTN_BORDER }}
      >
        {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
      </button>

      {/* Чип+заголовок — w-full на телефоні форсує власний повноширинний
          рядок (задача "title gets its own full width row so it is not
          squeezed"), md:w-auto md:flex-1 повертає його в спільний рядок,
          що росте між роздільником і перемикачем, на десктопі/планшеті. */}
      <div className="w-full min-w-0 md:w-auto md:flex-1">
        <Link
          href={`/cabinet/library/${productId}`}
          className="inline-flex max-w-full items-center rounded-full px-3 py-1 text-xs font-semibold text-[var(--cabinet-on-gold,#1a1640)] sm:px-4 sm:py-1.5 sm:text-sm"
          style={{ background: GOLD_FILL }}
        >
          <span className="truncate">{filmTitle}</span>
        </Link>
        {/* line-clamp-2 — задача "long titles wrap to at most two lines and
            never push the switcher out of the card": h1 сам ніколи не
            росте за межі двох рядків, незалежно від довжини назви. */}
        <h1 className="mt-1 line-clamp-2 font-heading text-base font-bold leading-snug text-white sm:text-lg">
          {sceneTitle}
        </h1>
      </div>

      {/* Перемикач сцен — ОДИН екземпляр: w-full форсує його на власний
          (третій на телефоні) рядок картки (100%-широкий flex-елемент
          завжди переноситься за flex-wrap), md:w-auto повертає його в
          один спільний рядок на десктопі/планшеті. */}
      <div ref={containerRef} className="relative w-full md:w-auto md:shrink-0">
        <div className="scene-switcher-capsule flex w-full items-center justify-between gap-0.5 rounded-full p-1 md:w-auto">
          {previous ? (
            <Link href={previous.href!} aria-label={t(lang, "scene.end.previous")} className={ARROW_PREVIOUS}>
              <ChevronLeft size={18} aria-hidden="true" />
            </Link>
          ) : (
            <span aria-hidden="true" className={ARROW_DISABLED}>
              <ChevronLeft size={18} />
            </span>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={popoverId}
            // Видимий текст — компактний "N з M" (номер уже показаний
            // великим окремим елементом вище, задача прямо каже "the
            // switcher label becomes just 'N з M'"); aria-label — повна
            // фраза зі словом "Сцена" (тією ж мовою) як доступне ім'я
            // кнопки, задача "keep its accessible name with the word
            // 'Сцена'" — це ОДИНОКЕ місце, де скрінрідер чує номер сцени
            // (великий номер вище — aria-hidden саме тому).
            aria-label={current ? t(lang, "scene.nav.sceneOf", { n: current.number, m: scenes.length }) : undefined}
            className={`scene-switcher-label flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 text-sm font-semibold ${FOCUS_RING_GOLD}`}
          >
            {current ? t(lang, "scene.nav.ofCompact", { n: current.number, m: scenes.length }) : ""}
            <ChevronDown size={14} aria-hidden="true" className={open ? "rotate-180" : ""} />
          </button>

          {next ? (
            <Link href={next.href!} aria-label={t(lang, "scene.end.next")} className={ARROW_NEXT}>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ) : (
            <span aria-hidden="true" className={ARROW_DISABLED}>
              <ChevronRight size={18} />
            </span>
          )}
        </div>

        {open && (
          <ul
            id={popoverId}
            role="listbox"
            aria-label={t(lang, "scene.nav.openList")}
            className="scene-switcher-popover absolute left-0 right-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-xl p-1 shadow-lg md:right-auto md:w-72 md:max-w-[calc(100vw-3rem)]"
          >
            {scenes.map((s) => {
              const isCurrent = s.id === currentSceneId;
              const disabled = s.status === "coming_soon" || !s.href;
              const content = (
                <span className="flex w-full items-center gap-2 px-3 py-2 text-sm">
                  <span className="scene-switcher-option-number w-6 shrink-0">{s.number}</span>
                  <span className="scene-switcher-option-title min-w-0 flex-1 truncate">{s.title}</span>
                  {s.status === "completed" && (
                    <Check
                      size={16}
                      aria-label={t(lang, "scene.nav.completedAria")}
                      className="scene-switcher-option-check shrink-0"
                    />
                  )}
                  {s.status === "coming_soon" && (
                    <span className="scene-switcher-option-comingsoon shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold">
                      {t(lang, "scene.nav.comingSoonBadge")}
                    </span>
                  )}
                </span>
              );
              return (
                <li key={s.id} role="option" aria-selected={isCurrent} aria-disabled={disabled}>
                  {disabled ? (
                    <div className="rounded-lg opacity-50">{content}</div>
                  ) : (
                    <Link
                      href={s.href!}
                      onClick={() => setOpen(false)}
                      className={`scene-switcher-option block rounded-lg ${FOCUS_RING_GOLD} ${isCurrent ? "scene-switcher-option--current" : ""}`}
                    >
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
