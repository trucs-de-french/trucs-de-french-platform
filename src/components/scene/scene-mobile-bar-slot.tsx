"use client";

// Обгортка навколо CabinetMobileTabBar для сторінки сцени фільму — сама
// панель (.cabinet-bottom-bar) лишається position:fixed, НЕ змінена;
// ховає/показує її переключенням класу на цій ЗОВНІШНІЙ обгортці
// (.scene-mobile-bar-slot--hidden, CSS у globals.css), а не редагуванням
// mobile-tab-bar.tsx — той самий компонент лишається спільним з /cabinet.
//
// Кілька НЕЗАЛЕЖНИХ джерел локу (поле вводу в фокусі / справжній
// Fullscreen API / власний псевдо-fullscreen відео чи караоке через
// scene-fullscreen-lock.ts / відкрита панель слова під відео) — кожне
// пише у свій прапорець у locksRef і викликає recomputeLock(), а не прямо
// setHidden(false): інакше вихід з ОДНОГО джерела (напр. blur поля вводу)
// міг би показати панель, поки ІНШЕ джерело (fullscreen) усе ще активне.
import { useEffect, useRef, useState } from "react";
import { CabinetMobileTabBar } from "@/components/cabinet/mobile-tab-bar";
import type { UiLang } from "@/lib/ui/product-lang";
import { SCENE_FULLSCREEN_LOCK_EVENT } from "@/lib/scene-fullscreen-lock";

// Панель/картка слова під відео (video-player.tsx) — position:absolute
// У МЕЖАХ самого плеєра, не fixed/sticky до вікна, тож під час скролу
// вона рухається зі сторінкою; якщо відео якраз унизу видимої області,
// фіксована нижня панель кабінету могла б лягти прямо на неї. Жодного
// коду video-player.tsx не редаговано — MutationObserver лише дивиться,
// чи цей елемент зараз десь у DOM, те саме для вчительської картки слова.
const WORD_PANEL_SELECTOR = ".video-word-card, .video-plain-word-panel-wrap";

export function SceneMobileBarSlot({ lang }: { lang: UiLang }) {
  const [hidden, setHidden] = useState(false);
  const lastYRef = useRef(0);
  const locksRef = useRef({ textInput: false, fullscreenApi: false, pseudoFullscreen: false, wordPanel: false });

  useEffect(() => {
    lastYRef.current = window.scrollY;
    let raf = 0;

    function isLocked() {
      const l = locksRef.current;
      return l.textInput || l.fullscreenApi || l.pseudoFullscreen || l.wordPanel;
    }
    function recomputeLock() {
      setHidden(isLocked());
    }

    function onScroll() {
      if (isLocked()) return;
      const y = window.scrollY;
      const dy = y - lastYRef.current;
      if (Math.abs(dy) > 6) {
        setHidden(dy > 0 && y > 80);
        lastYRef.current = y;
      }
    }
    function onScrollThrottled() {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        onScroll();
      });
    }

    function isTextInput(el: EventTarget | null): boolean {
      if (!(el instanceof HTMLElement)) return false;
      return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable;
    }
    function onFocusIn(e: FocusEvent) {
      if (isTextInput(e.target)) {
        locksRef.current.textInput = true;
        recomputeLock();
      }
    }
    function onFocusOut(e: FocusEvent) {
      if (isTextInput(e.target)) {
        locksRef.current.textInput = false;
        recomputeLock();
      }
    }

    // Справжній Fullscreen API (desktop/Android, і iPad Safari через
    // webkit-префікс) — document-рівня, той самий onFullscreenChange, що
    // й useFullscreenWrapper сам слухає для isFullscreen.
    function onFullscreenChange() {
      locksRef.current.fullscreenApi = Boolean(
        document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement
      );
      recomputeLock();
    }

    // Власний псевдо-fullscreen (iPhone Safari, Fullscreen API
    // відсутній/відмовив) і окреме fullscreen у караоке — жоден не йде
    // через document.requestFullscreen(), тож жодна стандартна подія
    // fullscreenchange не летить; scene-fullscreen-lock.ts — спільний
    // лічильник-бас, на який підписані useFullscreenWrapper (video-player.
    // tsx/video-frame.tsx/embed-frame.tsx) і karaoke.tsx.
    function onSceneFullscreenLockChange(e: Event) {
      locksRef.current.pseudoFullscreen = Boolean((e as CustomEvent<{ active: boolean }>).detail?.active);
      recomputeLock();
    }

    // iOS-специфічні webkitbegin/endfullscreen — best-effort фолбек на
    // випадок, якщо браузер сам відкриє нативний повноекранний режим
    // відео повз власну обгортку плеєра (не підтверджено на реальному
    // пристрої, інструменти браузера недоступні в цій задачі); летять
    // напряму на <video>, не на document — capture:true ловить їх під час
    // спливання з будь-якого відео сторінки без індивідуальних підписок.
    function onWebkitBeginFullscreen() {
      locksRef.current.fullscreenApi = true;
      recomputeLock();
    }
    function onWebkitEndFullscreen() {
      locksRef.current.fullscreenApi = false;
      recomputeLock();
    }

    let mutationRaf = 0;
    function checkWordPanel() {
      locksRef.current.wordPanel = Boolean(document.querySelector(WORD_PANEL_SELECTOR));
      recomputeLock();
    }
    const observer = new MutationObserver(() => {
      if (mutationRaf) return;
      mutationRaf = requestAnimationFrame(() => {
        mutationRaf = 0;
        checkWordPanel();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });

    window.addEventListener("scroll", onScrollThrottled, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    document.addEventListener("webkitbeginfullscreen", onWebkitBeginFullscreen, true);
    document.addEventListener("webkitendfullscreen", onWebkitEndFullscreen, true);
    document.addEventListener(SCENE_FULLSCREEN_LOCK_EVENT, onSceneFullscreenLockChange);

    return () => {
      window.removeEventListener("scroll", onScrollThrottled);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitbeginfullscreen", onWebkitBeginFullscreen, true);
      document.removeEventListener("webkitendfullscreen", onWebkitEndFullscreen, true);
      document.removeEventListener(SCENE_FULLSCREEN_LOCK_EVENT, onSceneFullscreenLockChange);
      observer.disconnect();
      if (raf) cancelAnimationFrame(raf);
      if (mutationRaf) cancelAnimationFrame(mutationRaf);
    };
  }, []);

  return (
    <div className={`scene-mobile-bar-slot scene-cabinet-surface ${hidden ? "scene-mobile-bar-slot--hidden" : ""}`}>
      <CabinetMobileTabBar lang={lang} activePathOverride="/cabinet/library" />
    </div>
  );
}
