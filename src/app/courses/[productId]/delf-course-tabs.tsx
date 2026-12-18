"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

// "materials" лишається РІВНО цим рядком — /courses/[productId]/materials/
// [materialId]/page.tsx лінкує назад на `?tab=materials` ("← До
// матеріалів"), зміна цього значення зламала б той лінк. labelKey — хром
// рейки/табів тепер слідує profiles.ui_lang (задача "DELF static UI
// follows the student's language"), значення value — внутрішній ключ
// табу, не текст, не перекладається.
const TABS: { value: "overview" | "materials" | "tests" | "examens_blancs" | "results"; labelKey: MessageKey }[] = [
  { value: "overview", labelKey: "delf.tabs.overview" },
  { value: "materials", labelKey: "delf.tabs.materials" },
  { value: "tests", labelKey: "delf.tabs.tests" },
  { value: "examens_blancs", labelKey: "delf.tabs.examensBlancs" },
  { value: "results", labelKey: "delf.tabs.results" },
];

type Tab = (typeof TABS)[number]["value"];

const TAB_VALUES: Tab[] = TABS.map((t) => t.value);

export function DelfCourseTabs({
  lang,
  overviewContent,
  materialsContent,
  testsContent,
  examensBlancsContent,
  resultsContent,
}: {
  lang: UiLang;
  overviewContent: ReactNode;
  materialsContent: ReactNode;
  testsContent: ReactNode;
  examensBlancsContent: ReactNode;
  resultsContent: ReactNode;
}) {
  const searchParams = useSearchParams();
  // ?tab=... дозволяє посиланням ззовні (напр. "← До матеріалів" зі
  // сторінки матеріалу) відкривати конкретну вкладку, а не завжди першу.
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState<Tab>(TAB_VALUES.includes(initialTab as Tab) ? (initialTab as Tab) : "overview");

  return (
    <div className="mt-4">
      <div className="delf-course-tabs" role="tablist" aria-label={t(lang, "delf.tabs.ariaLabel")}>
        {TABS.map((tabItem) => (
          <button
            key={tabItem.value}
            type="button"
            role="tab"
            aria-selected={tab === tabItem.value}
            onClick={() => setTab(tabItem.value)}
            className={`delf-course-tab ${tab === tabItem.value ? "delf-course-tab--active" : ""}`}
          >
            {t(lang, tabItem.labelKey)}
          </button>
        ))}
      </div>

      <div className="delf-course-panel-wrap">
        {tab === "overview" && overviewContent}
        {tab === "materials" && materialsContent}
        {tab === "tests" && testsContent}
        {tab === "examens_blancs" && examensBlancsContent}
        {tab === "results" && resultsContent}
      </div>
    </div>
  );
}
