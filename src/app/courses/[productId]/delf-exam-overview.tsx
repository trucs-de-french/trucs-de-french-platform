"use client";

import { BookOpen, Headphones, Mic, Pencil, Target, type LucideIcon } from "lucide-react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS, EXAM_STRUCTURE, type ExamSection } from "@/lib/delf/exam-structure";
import type { DelfLevel } from "@/lib/delf/evaluation-grids";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { SkillDetailModal } from "./skill-detail-modal";

const SECTION_NAME_KEY: Record<ExamSection, MessageKey> = {
  CO: "delf.section.co",
  CE: "delf.section.ce",
  PE: "delf.section.pe",
  PO: "delf.section.po",
};

// Задача "compact tiles, layout A" — той самий набір іконок, що вже в
// додатку (lucide-react): навушники/розгорнута книга/олівець/мікрофон.
const SECTION_ICON: Record<ExamSection, LucideIcon> = {
  CO: Headphones,
  CE: BookOpen,
  PE: Pencil,
  PO: Mic,
};

const VALID_LEVELS: readonly string[] = ["A1", "A2", "B1", "B2"];
const VALID_SECTIONS: readonly string[] = EXAM_SECTIONS;

// Таб "Огляд іспиту" — суто інформаційний, тривалості читаються напряму з
// EXAM_STRUCTURE (src/lib/delf/exam-structure.ts), не дублюються тут
// числами — єдине джерело правди лишається тим самим кодовим файлом.
// Бали "25" на кожну навичку — офіційна структура іспиту DELF (сума
// 4×25=100), а не maxScore internal-сітки essay_check (evaluation-grids.ts,
// там інший вимір — сирі бали AI-оцінки одного PE-завдання за рівнем).
//
// lang — profiles.ui_lang (рейка/хром кабінету), НЕ products.ui_lang:
// задача "DELF static UI follows the student's language" — заголовок/
// підзаголовок картки й текст нижче перекладаються, офіційна французька
// назва (EXAM_SECTION_LABELS) лишається ЄДИНИМ джерелом правди й для fr-
// заголовка, і для uk/en-підзаголовка.
//
// "use client" — задача "clickable section cards": картка відкриває
// модалку деталей через ?skill=CO|CE|PE|PO у URL (shallow push, scroll:
// false), а не через локальний useState, щоб пряме посилання з цим
// параметром одразу відкривало модалку, а кнопка "назад" браузера її
// закривала — searchParams лишається ЄДИНИМ джерелом правди "відкрита
// модалка чи ні", без дубльованого клієнтського стану.
export function DelfExamOverview({
  level,
  lang,
  productId,
}: {
  level: string | null;
  lang: UiLang;
  productId: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isValidLevel = level !== null && VALID_LEVELS.includes(level);
  const timing = isValidLevel ? EXAM_STRUCTURE[level as DelfLevel] : null;

  const skillParam = searchParams.get("skill");
  const openSection =
    isValidLevel && skillParam && VALID_SECTIONS.includes(skillParam) ? (skillParam as ExamSection) : null;

  function setSkillParam(section: ExamSection | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (section) {
      params.set("skill", section);
    } else {
      params.delete("skill");
    }
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }

  const detailsLabel = t(lang, "delf.overview.detailsButton");

  return (
    <>
      <div className="delf-course-skills-wrap">
        <div className="delf-course-skills-grid">
          {EXAM_SECTIONS.map((section) => {
            const Icon = SECTION_ICON[section];
            const title = lang === "fr" ? EXAM_SECTION_LABELS[section] : t(lang, SECTION_NAME_KEY[section]);
            const durationText = timing
              ? section === "PO"
                ? t(lang, "delf.section.durationPo", { minutes: timing.minutes[section], prep: timing.poPrepMinutes })
                : t(lang, "delf.section.duration", { minutes: timing.minutes[section] })
              : "";

            return (
              <button
                key={section}
                type="button"
                disabled={!isValidLevel}
                onClick={() => setSkillParam(section)}
                aria-label={`${title}. ${detailsLabel}`}
                className="delf-course-card delf-course-skill-tile"
              >
                <span className="delf-course-skill-tile-icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <p className="delf-course-skill-name">{title}</p>
                {lang !== "fr" && <p className="delf-course-skill-fr">{EXAM_SECTION_LABELS[section]}</p>}
                <p className="delf-course-skill-points">
                  <span className="delf-course-skill-points-num">25</span>
                  <span className="delf-course-skill-points-label">{t(lang, "delf.section.pointsLabel")}</span>
                </p>
                <p className="delf-course-skill-duration">{durationText}</p>
                <span className="delf-course-skill-pill" aria-hidden="true">
                  {detailsLabel}
                </span>
              </button>
            );
          })}
        </div>

        {!timing && <p className="delf-course-note">{t(lang, "delf.overview.noLevel")}</p>}

        <div className="delf-course-pass-note">
          <span className="delf-course-pass-note-icon" aria-hidden="true">
            <Target size={18} strokeWidth={2.2} />
          </span>
          <p className="delf-course-pass-note-text">
            {t(lang, "delf.passNote.prefix")}{" "}
            <strong className="delf-course-pass-note-num">{t(lang, "delf.passNote.bold1")}</strong>{" "}
            {t(lang, "delf.passNote.middle")}{" "}
            <strong className="delf-course-pass-note-num">{t(lang, "delf.passNote.bold2")}</strong>{" "}
            {t(lang, "delf.passNote.suffix")}
          </p>
        </div>
      </div>

      {openSection && isValidLevel && (
        <SkillDetailModal
          level={level as DelfLevel}
          section={openSection}
          lang={lang}
          onClose={() => setSkillParam(null)}
          testsHref={`/courses/${productId}?tab=tests`}
          materialsHref={`/courses/${productId}?tab=materials`}
        />
      )}
    </>
  );
}
