"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Задача-баг "завантаження обкладинки скролить усю сторінку" (курс-
// редактор, cover-focus-field.tsx) — .admin-course-scroll-lock
// (globals.css) ставить overflow:hidden на <html>/<body> (документ сам
// по собі й так не був причиною — власник виміряв window.scrollY=0; це
// лишається безумовним страхувальним запобіжником) і, разом із ним,
// scoped >=768px/<768px правила для .admin-shell-fixed/.cabinet-frame
// (справжня причина — .admin-shell-fixed, fixed-корінь шелу: правка
// самого file-upload.tsx усуває джерело фантомного overflow, globals.css
// робить корінь/кадр жорстко прив'язаними одне до одного й
// непрограмно-скролюваними на >=768px). Знімається на демонтажі
// (навігація геть зі сторінки курсу), тож /admin/courses (список) і
// /cabinet, що НІКОЛИ не монтують цей компонент, його взагалі не бачать.
//
// Скидання scrollTop кореня при зміні pathname — layout.tsx (цей
// компонент живе в ньому) НЕ перемонтовується між сторінками всередині
// courses/[id]/** (сцени/завдання/тести — той самий layout, інший
// children), тож без цього ефекту залишковий scrollTop кореня (мобільний
// режим, де корінь сам скролиться навмисно) переносився б між переходами
// всередині курсу, показуючи нову сторінку вже "прокрученою".
export function LockDocumentScroll() {
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.classList.add("admin-course-scroll-lock");
    return () => {
      document.documentElement.classList.remove("admin-course-scroll-lock");
    };
  }, []);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".admin-shell-fixed");
    if (root) root.scrollTop = 0;
  }, [pathname]);

  return null;
}
