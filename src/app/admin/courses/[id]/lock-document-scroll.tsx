"use client";

import { useEffect } from "react";

// Задача-баг "завантаження обкладинки скролить усю сторінку" (курс-
// редактор, cover-focus-field.tsx) — безумовний страхувальний запобіжник
// поверх .admin-shell-fixed (position:fixed;inset:0, globals.css): той
// лейаут МАВ БИ сам ізолювати документ від скролу незалежно від того,
// скільки нового вмісту зявляється всередині фіксованого шару (прев'ю
// обкладинки з точкою фокусу), але ця задача прямо просить гарантію без
// умов. .admin-course-scroll-lock (globals.css) — лише ставить
// overflow:hidden на <html>/<body>; знімається на демонтажі (навігація
// геть зі сторінки курсу), тож /admin/courses (список) і /cabinet, що
// НІКОЛИ не монтують цей компонент, його взагалі не бачать.
export function LockDocumentScroll() {
  useEffect(() => {
    document.documentElement.classList.add("admin-course-scroll-lock");
    return () => {
      document.documentElement.classList.remove("admin-course-scroll-lock");
    };
  }, []);
  return null;
}
