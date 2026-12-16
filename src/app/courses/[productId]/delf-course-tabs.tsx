"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

// "materials" лишається РІВНО цим рядком — /courses/[productId]/materials/
// [materialId]/page.tsx лінкує назад на `?tab=materials` ("← До
// матеріалів"), зміна цього значення зламала б той лінк.
const TABS = [
  { value: "overview", label: "Огляд іспиту" },
  { value: "materials", label: "Матеріали" },
  { value: "tests", label: "Тести" },
  { value: "examens_blancs", label: "Examens blancs" },
  { value: "results", label: "Результати" },
] as const;

type Tab = (typeof TABS)[number]["value"];

const TAB_VALUES: Tab[] = TABS.map((t) => t.value);

export function DelfCourseTabs({
  overviewContent,
  materialsContent,
  testsContent,
  examensBlancsContent,
  resultsContent,
}: {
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
      <div className="delf-course-tabs" role="tablist" aria-label="Розділи курсу">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => setTab(t.value)}
            className={`delf-course-tab ${tab === t.value ? "delf-course-tab--active" : ""}`}
          >
            {t.label}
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
