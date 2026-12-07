"use client";

// Обгортка навколо CabinetMobileTabBar для сторінки сцени фільму — сама
// панель (.cabinet-bottom-bar) лишається position:fixed, НЕ змінена;
// ховає/показує її переключенням класу на цій ЗОВНІШНІЙ обгортці
// (.scene-mobile-bar-slot--hidden, CSS у globals.css), а не редагуванням
// mobile-tab-bar.tsx — той самий компонент лишається спільним з /cabinet.
import { useEffect, useRef, useState } from "react";
import { CabinetMobileTabBar } from "@/components/cabinet/mobile-tab-bar";
import type { UiLang } from "@/lib/ui/product-lang";

export function SceneMobileBarSlot({ lang }: { lang: UiLang }) {
  const [hidden, setHidden] = useState(false);
  const lastYRef = useRef(0);
  const lockedRef = useRef(false); // поле вводу в фокусі, чи fullscreen відео

  useEffect(() => {
    lastYRef.current = window.scrollY;
    let raf = 0;

    function onScroll() {
      if (lockedRef.current) return;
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
        lockedRef.current = true;
        setHidden(true);
      }
    }
    function onFocusOut(e: FocusEvent) {
      if (isTextInput(e.target)) {
        lockedRef.current = false;
        setHidden(false);
      }
    }

    // Fullscreen відео — стандартний Fullscreen API (document.fullscreen-
    // Element) ПЛЮС iOS Safari псевдо-fullscreen: нестандартні webkitbegin/
    // endfullscreen летять напряму на <video>, не на document, тож лише
    // capture:true на document ловить їх під час спливання з будь-якого
    // відео сторінки без індивідуальних підписок на кожен <video>. Не
    // перевірено на реальному iOS-пристрої (інструменти браузера
    // недоступні в цій задачі) — best-effort.
    function setFullscreenLock(active: boolean) {
      lockedRef.current = active;
      setHidden(active);
    }
    function onFullscreenChange() {
      const active = Boolean(
        document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement
      );
      setFullscreenLock(active);
    }
    function onWebkitBeginFullscreen() {
      setFullscreenLock(true);
    }
    function onWebkitEndFullscreen() {
      setFullscreenLock(false);
    }

    window.addEventListener("scroll", onScrollThrottled, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    document.addEventListener("webkitbeginfullscreen", onWebkitBeginFullscreen, true);
    document.addEventListener("webkitendfullscreen", onWebkitEndFullscreen, true);

    return () => {
      window.removeEventListener("scroll", onScrollThrottled);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitbeginfullscreen", onWebkitBeginFullscreen, true);
      document.removeEventListener("webkitendfullscreen", onWebkitEndFullscreen, true);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className={`scene-mobile-bar-slot ${hidden ? "scene-mobile-bar-slot--hidden" : ""}`}>
      <CabinetMobileTabBar lang={lang} activePathOverride="/cabinet/library" />
    </div>
  );
}
