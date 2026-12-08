"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "./theme-toggle";
import { shouldShowFloatingThemeToggle } from "@/lib/theme-toggle-visibility";

// Корінь сайту (layout.tsx) — серверний компонент, без доступу до
// pathname; найменш інвазивний спосіб приховати плаваючу ThemeToggle
// лише на /cabinet/** і адмін-сторінках з AdminShell — тонка клієнтська
// обгортка, що перевіряє шлях і просто не рендерить кнопку там (сама
// ThemeToggle не змінена, працює на решті сайту як і раніше). Перемикач
// теми в кабінеті/адмінці — окремий UI у sidebar (cabinet/theme-
// switch.tsx), той самий useTheme() — тема лишається синхронізованою.
// Список шляхів — у theme-toggle-visibility.ts, спільний із
// ThemeToggleSpacer (layout.tsx), щоб "де кнопка" і "де зарезервоване
// під неї місце" ніколи не розійшлись.
export function ThemeToggleGate() {
  const pathname = usePathname();
  if (!shouldShowFloatingThemeToggle(pathname)) return null;
  return <ThemeToggle />;
}
