"use client";

// Верх сторінки сцени — ОДНА індиго-картка (скролиться з контентом, НЕ
// fixed — задача прямо вимагає), що об'єднує: мініатюру сцени 16:9 з
// золотим бейджем номера (чи золотий квадрат із самим номером, коли
// мініатюри немає чи вона не завантажилась); золотий чип з назвою фільму
// (замінює "← До курсу") над заголовком
// h1 (світлий текст — картка завжди темна індиго в обох темах сайту, як і
// сама рейка кабінету, тож --cabinet-ink тут НЕ підходить, він перемикається
// з темою); перемикач сцен (капсула, темніша індиго поверхня, відрізняється
// від фону картки) з попапом усіх сцен; на телефоні кнопка теми в тому ж
// кутку картки (плаваючий ThemeToggle прибраний для цього шляху через
// theme-toggle-gate.tsx).
//
// ОДИН екземпляр перемикача на всіх брейкпоінтах (не два приховані CSS-ом
// копії — задача каже "the switcher", в однині): flex-wrap на рядку-
// контейнері + w-full на обгортці перемикача força її на другий рядок на
// телефоні (100%-широкий flex-елемент завжди переноситься), і назад в один
// рядок на десктопі/планшеті (md:w-auto), без дублювання відкритого/
// закритого стану попапу.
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
const CARD_BORDER = "1px solid rgba(255, 255, 255, 0.16)";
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
  // потрібно. imgFailed — задача "if the image fails to load, keep the
  // current gold number square": onError на самому <img> (усередині
  // SceneThumbnailImage) перемикає цей прапорець; скидати його в ефекті
  // не потрібно — навігація на іншу сцену (інший href) рендерить ЦЕЙ
  // клієнтський компонент заново (сторінка сцени без власного layout.tsx,
  // немає спільного persisted-дерева між сценами), тож imgFailed щоразу
  // стартує з false.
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
      className="scene-cabinet-surface flex w-full flex-wrap items-center gap-3 rounded-2xl p-4 sm:px-6 sm:pb-6 sm:pt-[22px]"
      style={{ background: CARD_BG, border: CARD_BORDER }}
    >
      {showThumbnail ? (
        // 16:9 мініатюра сцени (88×50 телефон, 128×72 десктоп/планшет) —
        // задача "show the scene thumbnail instead of the number square":
        // тонка золота рамка (--cabinet-line, той самий токен, що рамка
        // .cabinet-card/FilmSceneRow), сам рендер (картинка+золотий
        // кутовий язичок номера, верхній лівий кут) — SceneThumbnailImage,
        // спільний з film-scene-row.tsx. Номер тут НЕ aria-hidden (на
        // відміну від фолбек-квадрата нижче) — язичок усередині
        // SceneThumbnailImage звичайний текстовий вузол, доступний
        // читачам з екрана без додаткової розмітки.
        <div
          className="relative h-[50px] w-[88px] shrink-0 overflow-hidden rounded-xl border border-[var(--cabinet-line,#e4cf94)] bg-[var(--surface-1,#0a0e38)] sm:h-[72px] sm:w-[128px]"
        >
          <SceneThumbnailImage
            thumbnailUrl={current!.thumbnailUrl!}
            thumbnailFocusX={current!.thumbnailFocusX}
            thumbnailFocusY={current!.thumbnailFocusY}
            number={current!.number}
            // 32×28 телефон (18px текст), 46×42 десктоп/планшет (26px) —
            // задача дає обидва розміри явно.
            cornerTabClassName="h-7 min-w-8 text-[18px] sm:h-[42px] sm:min-w-[46px] sm:text-[26px]"
            onError={() => setImgFailed(true)}
          />
        </div>
      ) : (
        // Фолбек — БЕЗ мініатюри чи коли картинка не завантажилась:
        // той самий золотий квадрат з номером, що й раніше ("keep the
        // current gold number square exactly as now" — задача явно
        // вимагає залишити цю гілку незмінною, разом з її aria-hidden).
        <div
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-[var(--cabinet-on-gold,#1a1640)] sm:h-[52px] sm:w-[52px] sm:text-xl"
          style={{ background: GOLD_FILL }}
        >
          {current?.number ?? ""}
        </div>
      )}

      <div className="min-w-0 flex-1">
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

      {/* Кнопка теми — лише на телефоні, у кутку картки (той самий
          useTheme(), що й рейка кабінету на десктопі); плаваючий
          ThemeToggle прибраний для всього цього шляху через theme-
          toggle-gate.tsx. */}
      <button
        type="button"
        onClick={() => setTheme(!isDark)}
        aria-label={t(lang, isDark ? "cabinet.theme.toLight" : "cabinet.theme.toDark")}
        className={`${THEME_BTN} md:hidden`}
        style={{ background: THEME_BTN_BG, border: THEME_BTN_BORDER }}
      >
        {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
      </button>

      {/* Перемикач сцен — ОДИН екземпляр: w-full форсує його на другий
          рядок картки на телефоні (100%-широкий flex-елемент завжди
          переноситься за flex-wrap), md:w-auto повертає його в один
          рядок разом із номером/заголовком на десктопі/планшеті. */}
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
            className={`scene-switcher-label flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 text-sm font-semibold ${FOCUS_RING_GOLD}`}
          >
            {current ? t(lang, "scene.nav.sceneOf", { n: current.number, m: scenes.length }) : ""}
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
