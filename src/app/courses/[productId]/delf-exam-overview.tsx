import { Target } from "lucide-react";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS, EXAM_STRUCTURE, type ExamSection } from "@/lib/delf/exam-structure";
import type { DelfLevel } from "@/lib/delf/evaluation-grids";

const SECTION_UK_LABEL: Record<ExamSection, string> = {
  CO: "Аудіювання",
  CE: "Читання",
  PE: "Письмо",
  PO: "Мовлення",
};

const VALID_LEVELS: readonly string[] = ["A1", "A2", "B1", "B2"];

// Таб "Огляд іспиту" — суто інформаційний, тривалості читаються напряму з
// EXAM_STRUCTURE (src/lib/delf/exam-structure.ts), не дублюються тут
// числами — єдине джерело правди лишається тим самим кодовим файлом.
// Бали "25 балів" на кожну навичку — офіційна структура іспиту DELF (сума
// 4×25=100), а не maxScore internal-сітки essay_check (evaluation-grids.ts,
// там інший вимір — сирі бали AI-оцінки одного PE-завдання за рівнем).
export function DelfExamOverview({ level }: { level: string | null }) {
  const isValidLevel = level !== null && VALID_LEVELS.includes(level);
  const timing = isValidLevel ? EXAM_STRUCTURE[level as DelfLevel] : null;

  return (
    <>
      <div className="delf-course-skills-grid">
        {EXAM_SECTIONS.map((section) => (
          <div key={section} className="delf-course-card delf-course-skill-card">
            <p className="delf-course-skill-name">{SECTION_UK_LABEL[section]}</p>
            <p className="delf-course-skill-fr">{EXAM_SECTION_LABELS[section]}</p>
            <p className="delf-course-skill-points">25 балів</p>
            {timing && (
              <p className="delf-course-skill-duration">
                {timing.minutes[section]} хв
                {section === "PO" ? ` + ${timing.poPrepMinutes} хв підготовки` : ""}
              </p>
            )}
          </div>
        ))}
      </div>

      {!timing && (
        <p className="delf-course-note">Рівень курсу не вказано — тривалість іспиту недоступна.</p>
      )}

      <div className="delf-course-pass-note">
        <span className="delf-course-pass-note-icon" aria-hidden="true">
          <Target size={18} strokeWidth={2.2} />
        </span>
        <p className="delf-course-pass-note-text">
          Щоб скласти іспит, потрібно набрати щонайменше{" "}
          <strong className="delf-course-pass-note-num">50 зі 100 балів</strong> загалом і не менше{" "}
          <strong className="delf-course-pass-note-num">5 з 25 балів</strong> у кожному з чотирьох умінь.
        </p>
      </div>
    </>
  );
}
