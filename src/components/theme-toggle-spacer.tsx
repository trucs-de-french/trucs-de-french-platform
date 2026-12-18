"use client";

import { usePathname } from "next/navigation";
import { shouldShowFloatingThemeToggle } from "@/lib/theme-toggle-visibility";

// Задача-фікс "empty band above the header on phone" — max-[639px]:
// pt-16 раніше жив НА <body> (layout.tsx), безумовно, резервуючи місце
// під плаваючу ThemeToggle на ВСІХ сторінках, навіть там, де
// ThemeToggleGate (та сама перевірка, тепер theme-toggle-visibility.ts)
// уже й так її не показує (/cabinet/**, AdminShell-сторінки, сторінка
// сцени фільму) — звідси порожня смуга нагорі саме там. Перший
// дочірній елемент <body> (ПЕРЕД {children}, на відміну від
// ThemeToggleGate, що рендериться ПІСЛЯ) — звичайний порожній div із
// тією ж h-16-висотою замість padding-top на самому <body>, видимий
// лише на тих-таки сторінках, де кнопка справді є.
export function ThemeToggleSpacer() {
  const pathname = usePathname();
  if (!shouldShowFloatingThemeToggle(pathname)) return null;
  return <div aria-hidden="true" className="theme-toggle-fab-spacer max-[639px]:h-16" />;
}
