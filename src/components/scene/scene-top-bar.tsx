"use client";

// Верх сторінки сцени (скролиться з контентом, НЕ fixed — задача прямо
// вимагає): золотий чип з назвою фільму (замінює "← До курсу") + перемикач
// сцен (одна капсула в стилі рейки кабінету: стрілки + "Сцена N з M" з
// попапом усіх сцен) + на телефоні кнопка теми в тому самому ряду, що й
// чип (плаваючий ThemeToggle прибраний для цього шляху через theme-
// toggle-gate.tsx).
//
// Капсула свідомо НЕ покладається лише на успадкування --cabinet-* токенів
// від .scene-cabinet-surface (globals.css) — кожен var() тут має явний
// fallback, що дорівнює СЬОГОДНІШНЬОМУ значенню того самого токена
// (.cabinet/.scene-cabinet-surface, globals.css): це не нова, незалежна
// палітра (сама капсула й далі читає токен першим), лише запобіжник, щоб
// капсула не стала знову невидимою, якщо токен колись не встигне
// резолвнутись (застарілий збірка/кеш, майбутній рефакторинг CSS).
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronDown, Check, Sun, Moon } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { FilmSceneRow } from "@/lib/cabinet/film-page-data";
import { findAdjacentScenes } from "@/lib/cabinet/scene-adjacent";
import { useTheme } from "@/lib/use-theme";

const CAPSULE_BG = "linear-gradient(135deg, var(--cabinet-frame-from, #2f2c6b), var(--cabinet-frame-to, #4b46da))";
const CAPSULE_BORDER = "rgba(255, 255, 255, 0.18)";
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

// Кнопка теми (лише телефон) — та сама капсульна поверхня, не окрема
// картка: той самий індиго-фон/бордер, що й сам перемикач сцен поруч.
const THEME_BTN = `flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/90 ${FOCUS_RING_GOLD}`;

export function SceneTopBar({
  lang,
  productId,
  filmTitle,
  scenes,
  currentSceneId,
  initialIsDark,
}: {
  lang: UiLang;
  productId: string;
  filmTitle: string;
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
    <div className="scene-cabinet-surface mb-3 flex flex-col items-start gap-1.5">
      <div className="flex w-full items-center justify-between gap-2">
        <Link
          href={`/cabinet/library/${productId}`}
          className="inline-flex min-w-0 max-w-[75%] items-center rounded-full px-4 py-1.5 text-sm font-semibold text-[var(--cabinet-on-gold,#1a1640)] sm:max-w-none"
          style={{ background: GOLD_FILL }}
        >
          <span className="truncate">{filmTitle}</span>
        </Link>

        {/* Кнопка теми — лише на телефоні (той самий useTheme(), що й
            рейка кабінету на десктопі); плаваючий ThemeToggle прибраний
            для всього цього шляху через theme-toggle-gate.tsx. */}
        <button
          type="button"
          onClick={() => setTheme(!isDark)}
          aria-label={t(lang, isDark ? "cabinet.theme.toLight" : "cabinet.theme.toDark")}
          className={`${THEME_BTN} md:hidden`}
          style={{ background: CAPSULE_BG, border: `1px solid ${CAPSULE_BORDER}` }}
        >
          {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </button>
      </div>

      <div ref={containerRef} className="relative self-start">
        <div
          className="inline-flex items-center gap-0.5 rounded-full p-1"
          style={{ background: CAPSULE_BG, border: `1px solid ${CAPSULE_BORDER}` }}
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
            className={`flex min-h-10 items-center gap-1 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-white ${FOCUS_RING_GOLD}`}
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
            className="absolute left-0 top-full z-30 mt-2 max-h-72 w-72 max-w-[calc(100vw-3rem)] overflow-y-auto rounded-xl p-1 shadow-lg"
            style={{ background: CAPSULE_BG, border: `1px solid ${CAPSULE_BORDER}` }}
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
