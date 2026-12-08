"use client";

// Верх сторінки сцени — ОДНА індиго-картка (скролиться з контентом, НЕ
// fixed — задача прямо вимагає), що об'єднує: золотий квадрат з номером
// сцени; золотий чип з назвою фільму (замінює "← До курсу") над заголовком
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

// Фон картки — та сама рейка/рамка кабінету (--cabinet-frame-from/-to).
const CARD_BG = "linear-gradient(135deg, var(--cabinet-frame-from, #2f2c6b), var(--cabinet-frame-to, #4b46da))";
const CARD_BORDER = "1px solid rgba(255, 255, 255, 0.16)";
// Перемикач — ТІЛЬКИ темніший кінець градієнта (суцільний, без переходу):
// у світлій темі завжди темніший за світлий кінець фону картки; у темній
// темі --cabinet-frame-from/-to самі рівні (суцільний колір рейки без
// градієнта, Variant 3 "Тихий мінімал"), тож тут окремий, завжди темніший
// токен --surface-1 (не частина теми сайту — той самий colors, що й
// .cabinet-frame у dark, лише на один рівень темніший).
const SWITCHER_BG = "var(--surface-1, #0a0e38)";
const SWITCHER_BORDER = "1px solid rgba(255, 255, 255, 0.14)";
const GOLD_FILL = "linear-gradient(135deg, var(--cabinet-gold-light, #f6dc8e), var(--cabinet-gold, #d9b765))";
const FOCUS_RING = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const FOCUS_RING_GOLD = `${FOCUS_RING} focus-visible:outline-[var(--cabinet-gold,#d9b765)]`;

const ARROW_BASE = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full";
// Попередня — завжди прозора (сама капсула просвічує), світла іконка;
// лише вимкнений стан (першої сцени немає) тьмянішає.
const ARROW_PREVIOUS = `${ARROW_BASE} text-white/90 ${FOCUS_RING_GOLD}`;
// Наступна — золоте коло з темною іконкою (задача явно розрізняє
// попередню/наступну); вимкнена (остання сцена) втрачає золоту заливку і
// виглядає як прозора/тьмяна, як і вимкнена попередня.
const ARROW_NEXT = `${ARROW_BASE} text-[#1a1640] ${FOCUS_RING_GOLD}`;
const ARROW_DISABLED = `${ARROW_BASE} text-white/40 cursor-default`;

// Кнопка теми (лише телефон, у кутку картки) — та сама темніша капсульна
// поверхня, що й перемикач, не фон самої картки (інакше злилась би з нею).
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
      className="scene-cabinet-surface mb-8 flex w-full flex-wrap items-center gap-3 rounded-2xl p-4 sm:px-6 sm:pb-6 sm:pt-[22px]"
      style={{ background: CARD_BG, border: CARD_BORDER }}
    >
      {/* Золотий квадрат з номером сцени — ~44px телефон, ~52px десктоп/
          планшет (задача явно дає обидва розміри). */}
      <div
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-[var(--cabinet-on-gold,#1a1640)] sm:h-[52px] sm:w-[52px] sm:text-xl"
        style={{ background: GOLD_FILL }}
      >
        {current?.number ?? ""}
      </div>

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
        style={{ background: SWITCHER_BG, border: SWITCHER_BORDER }}
      >
        {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
      </button>

      {/* Перемикач сцен — ОДИН екземпляр: w-full форсує його на другий
          рядок картки на телефоні (100%-широкий flex-елемент завжди
          переноситься за flex-wrap), md:w-auto повертає його в один
          рядок разом із номером/заголовком на десктопі/планшеті. */}
      <div ref={containerRef} className="relative w-full md:w-auto md:shrink-0">
        <div
          className="flex w-full items-center justify-between gap-0.5 rounded-full p-1 md:w-auto"
          style={{ background: SWITCHER_BG, border: SWITCHER_BORDER }}
        >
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
            className={`flex min-h-10 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-white ${FOCUS_RING_GOLD}`}
          >
            {current ? t(lang, "scene.nav.sceneOf", { n: current.number, m: scenes.length }) : ""}
            <ChevronDown size={14} aria-hidden="true" className={open ? "rotate-180" : ""} />
          </button>

          {next ? (
            <Link href={next.href!} aria-label={t(lang, "scene.end.next")} className={ARROW_NEXT} style={{ background: GOLD_FILL }}>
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
            className="absolute left-0 right-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-xl p-1 shadow-lg md:right-auto md:w-72 md:max-w-[calc(100vw-3rem)]"
            style={{ background: SWITCHER_BG, border: SWITCHER_BORDER }}
          >
            {scenes.map((s) => {
              const isCurrent = s.id === currentSceneId;
              const disabled = s.status === "coming_soon" || !s.href;
              const content = (
                <span className="flex w-full items-center gap-2 px-3 py-2 text-sm">
                  <span className="w-6 shrink-0 text-white/60">{s.number}</span>
                  <span className="min-w-0 flex-1 truncate text-white">{s.title}</span>
                  {s.status === "completed" && (
                    <Check
                      size={16}
                      aria-label={t(lang, "scene.nav.completedAria")}
                      className="shrink-0 text-[var(--cabinet-gold,#d9b765)]"
                    />
                  )}
                  {s.status === "coming_soon" && (
                    <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/70">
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
                      className={`block rounded-lg ${FOCUS_RING_GOLD} ${isCurrent ? "bg-white/15" : "hover:bg-white/10"}`}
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
