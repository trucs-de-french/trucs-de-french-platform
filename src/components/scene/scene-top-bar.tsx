"use client";

// Верх сторінки сцени (скролиться з контентом, НЕ fixed — задача прямо
// вимагає): золотий чип з назвою фільму (замінює "← До курсу") + перемикач
// сцен (стрілки + "Сцена N з M" з попапом усіх сцен) + на телефоні кнопка
// теми в тому самому ряду, що й чип (плаваючий ThemeToggle прибраний для
// цього шляху через theme-toggle-gate.tsx).
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Check, Sun, Moon } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { FilmSceneRow } from "@/lib/cabinet/film-page-data";
import { findAdjacentScenes } from "@/lib/cabinet/scene-adjacent";
import { useTheme } from "@/lib/use-theme";

const ARROW_BTN =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--cabinet-line)] bg-[var(--cabinet-card-bg)] text-[var(--cabinet-ink)]";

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
    <div className="scene-cabinet-surface mb-3 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/cabinet/library/${productId}`}
          className="inline-flex min-w-0 max-w-[75%] items-center rounded-full px-4 py-1.5 text-sm font-semibold text-[var(--cabinet-on-gold)] sm:max-w-none"
          style={{ background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)" }}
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
          className={`${ARROW_BTN} md:hidden`}
        >
          {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </button>
      </div>

      <div ref={containerRef} className="relative self-start">
        <div className="flex items-center gap-2">
          {previous ? (
            <Link href={previous.href!} aria-label={t(lang, "scene.end.previous")} className={ARROW_BTN}>
              <ChevronLeft size={18} aria-hidden="true" />
            </Link>
          ) : (
            <span aria-hidden="true" className={`${ARROW_BTN} opacity-40`}>
              <ChevronLeft size={18} />
            </span>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={popoverId}
            className="flex min-h-9 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--cabinet-line)] bg-[var(--cabinet-card-bg)] px-4 text-sm font-semibold text-[var(--cabinet-ink)]"
          >
            {current ? t(lang, "scene.nav.sceneOf", { n: current.number, m: scenes.length }) : ""}
          </button>

          {next ? (
            <Link href={next.href!} aria-label={t(lang, "scene.end.next")} className={ARROW_BTN}>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ) : (
            <span aria-hidden="true" className={`${ARROW_BTN} opacity-40`}>
              <ChevronRight size={18} />
            </span>
          )}
        </div>

        {open && (
          <ul
            id={popoverId}
            role="listbox"
            aria-label={t(lang, "scene.nav.openList")}
            className="absolute left-0 top-full z-30 mt-2 max-h-72 w-72 overflow-y-auto rounded-xl border border-[var(--cabinet-line)] bg-[var(--cabinet-card-bg)] p-1 shadow-lg"
          >
            {scenes.map((s) => {
              const isCurrent = s.id === currentSceneId;
              const disabled = s.status === "coming_soon" || !s.href;
              const content = (
                <span className="flex w-full items-center gap-2 px-3 py-2 text-sm">
                  <span className="w-6 shrink-0 text-[var(--cabinet-muted)]">{s.number}</span>
                  <span className="min-w-0 flex-1 truncate text-[var(--cabinet-ink)]">{s.title}</span>
                  {s.status === "completed" && (
                    <Check
                      size={16}
                      aria-label={t(lang, "scene.nav.completedAria")}
                      className="shrink-0 text-[var(--cabinet-gold)]"
                    />
                  )}
                  {s.status === "coming_soon" && (
                    <span className="shrink-0 rounded-full bg-[var(--cabinet-track)] px-2 py-0.5 text-[10px] font-semibold text-[var(--cabinet-muted)]">
                      {t(lang, "scene.nav.comingSoonBadge")}
                    </span>
                  )}
                </span>
              );
              return (
                <li key={s.id} role="option" aria-selected={isCurrent} aria-disabled={disabled}>
                  {disabled ? (
                    <div className="rounded-lg opacity-60">{content}</div>
                  ) : (
                    <Link
                      href={s.href!}
                      onClick={() => setOpen(false)}
                      className={`block rounded-lg ${isCurrent ? "bg-[var(--cabinet-track)]" : "hover:bg-[var(--cabinet-track)]"}`}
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
