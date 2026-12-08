import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Nunito, Lora } from "next/font/google";
import { THEME_SCRIPT } from "./theme-script";
import { ThemeToggleGate } from "@/components/theme-toggle-gate";
import { ThemeToggleSpacer } from "@/components/theme-toggle-spacer";
import { THEME_COOKIE } from "@/lib/theme-cookie";
import "./globals.css";

// Nunito — шрифт заголовків та інтерфейсу (--font-heading і --font-sans,
// globals.css): усі h1-h6, кнопки/поля вводу/лейбли, бічні панелі/навігація
// сайту. Замінює Roboto (--font-sans) і Playfair Display (--font-heading,
// раніше точково лише на ~6-8 h1) — обидва прибрані повністю, більше ніде
// не використовуються. latin-ext — потрібен для французьких діакритик
// (é, è, ê, ç...) поза базовим latin-підсетом; cyrillic — увесь інтерфейс
// українською.
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

// Lora — шрифт основного тексту сайту (--font-body, globals.css): body за
// замовчуванням, статті Матеріалів/callout (.rich-text p/li), і далі
// поля навчального контенту (--font-content, клас font-content — текст
// репліки діалогу, варіанти відповідей вправ), той самий шрифт під іншою
// назвою змінної для вужчого призначення. latin-ext — французькі
// діакритики поза базовим latin.
const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

export const metadata: Metadata = {
  title: "Trucs de French",
  description: "Платформа для вивчення французької мови через кіно та DELF",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Кука темна — не лише localStorage (theme-toggle.tsx/save-form.tsx
  // пишуть в обидва разом) — щоб клас .dark/.light потрапляв у <html> ВЖЕ
  // на сервері, звідси й без потреби виправляти щось на клієнті ДО
  // гідратації (те, що якраз і ламалось: theme-script.tsx мутував <html>
  // до гідратації, React під час гідратації звіряв className з тим, що сам
  // порахував — БЕЗ теми, бо сервер її не знав — і перезаписував назад,
  // стираючи щойно виставлений клас; підтверджено логом "on window load").
  const cookieStore = await cookies();
  const theme = cookieStore.get(THEME_COOKIE)?.value;
  const themeClass = theme === "dark" ? "dark" : theme === "light" ? "light" : "";

  return (
    <html
      lang="uk"
      className={`${nunito.variable} ${lora.variable} h-full antialiased ${themeClass}`.trim()}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* Задача-фікс "empty band on pages without the floating toggle" —
          резерв місця під ThemeToggle (position:absolute нижче 640px,
          theme-toggle.tsx, інакше лягала б прямо на перший контент,
          напр. кнопку "Вийти з перегляду" у PreviewBanner) тепер
          ThemeToggleSpacer, не статичний padding на самому <body>: на
          сторінках, де ThemeToggleGate (нижче) і так не показує кнопку,
          спейсер теж нічого не рендерить — той самий shouldShowFloating
          ThemeToggle() з theme-toggle-visibility.ts з обох боків. На
          >=640px не впливає — там ThemeToggle лишається fixed, як і
          раніше (сам спейсер — лише max-[639px]:h-16). */}
      <body className="min-h-full flex flex-col">
        <ThemeToggleSpacer />
        {children}
        <ThemeToggleGate />
      </body>
    </html>
  );
}
