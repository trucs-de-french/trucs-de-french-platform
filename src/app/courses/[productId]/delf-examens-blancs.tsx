import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

const SLOTS = [1, 2, 3, 4, 5];

// 5 окремих "examens blancs" (повні симуляції іспиту, не прив'язані до
// жодного з 30 нумерованих тестів) — задача прямо каже "exist only as
// simulation and are not built yet": статична заблокована секція, без
// запитів до БД, без посилань. "№ {n}" — лише номер слоту, той самий
// символ у всіх трьох мовах (не перекладається, задача дає переклад
// лише для тексту-заглушки нижче).
export function DelfExamensBlancs({ lang }: { lang: UiLang }) {
  return (
    <div className="delf-course-panel">
      <div className="delf-course-exam-grid">
        {SLOTS.map((n) => (
          <div key={n} className="delf-course-card delf-course-exam-card">
            <span>№ {n}</span>
          </div>
        ))}
      </div>
      <p className="delf-course-note">{t(lang, "delf.examensBlancs.placeholder")}</p>
    </div>
  );
}
