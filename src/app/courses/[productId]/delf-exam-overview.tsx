import { Target } from "lucide-react";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS, EXAM_STRUCTURE, type ExamSection } from "@/lib/delf/exam-structure";
import type { DelfLevel } from "@/lib/delf/evaluation-grids";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

const SECTION_NAME_KEY: Record<ExamSection, MessageKey> = {
  CO: "delf.section.co",
  CE: "delf.section.ce",
  PE: "delf.section.pe",
  PO: "delf.section.po",
};

const VALID_LEVELS: readonly string[] = ["A1", "A2", "B1", "B2"];

// Таб "Огляд іспиту" — суто інформаційний, тривалості читаються напряму з
// EXAM_STRUCTURE (src/lib/delf/exam-structure.ts), не дублюються тут
// числами — єдине джерело правди лишається тим самим кодовим файлом.
// Бали "25 балів" на кожну навичку — офіційна структура іспиту DELF (сума
// 4×25=100), а не maxScore internal-сітки essay_check (evaluation-grids.ts,
// там інший вимір — сирі бали AI-оцінки одного PE-завдання за рівнем).
//
// lang — profiles.ui_lang (рейка/хром кабінету), НЕ products.ui_lang:
// задача "DELF static UI follows the student's language" — заголовок/
// підзаголовок картки й текст нижче перекладаються, офіційна французька
// назва (EXAM_SECTION_LABELS) лишається ЄДИНИМ джерелом правди й для fr-
// заголовка, і для uk/en-підзаголовка.
export function DelfExamOverview({ level, lang }: { level: string | null; lang: UiLang }) {
  const isValidLevel = level !== null && VALID_LEVELS.includes(level);
  const timing = isValidLevel ? EXAM_STRUCTURE[level as DelfLevel] : null;

  return (
    <>
      <div className="delf-course-skills-grid">
        {EXAM_SECTIONS.map((section) => (
          <div key={section} className="delf-course-card delf-course-skill-card">
            {lang === "fr" ? (
              <p className="delf-course-skill-name">{EXAM_SECTION_LABELS[section]}</p>
            ) : (
              <>
                <p className="delf-course-skill-name">{t(lang, SECTION_NAME_KEY[section])}</p>
                <p className="delf-course-skill-fr">{EXAM_SECTION_LABELS[section]}</p>
              </>
            )}
            <p className="delf-course-skill-points">{t(lang, "delf.section.points")}</p>
            {timing && (
              <p className="delf-course-skill-duration">
                {section === "PO"
                  ? t(lang, "delf.section.durationPo", {
                      minutes: timing.minutes[section],
                      prep: timing.poPrepMinutes,
                    })
                  : t(lang, "delf.section.duration", { minutes: timing.minutes[section] })}
              </p>
            )}
          </div>
        ))}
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
    </>
  );
}
