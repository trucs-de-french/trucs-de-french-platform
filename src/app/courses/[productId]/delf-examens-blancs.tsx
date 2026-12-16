const SLOTS = [1, 2, 3, 4, 5];

// 5 окремих "examens blancs" (повні симуляції іспиту, не прив'язані до
// жодного з 30 нумерованих тестів) — задача прямо каже "exist only as
// simulation and are not built yet": статична заблокована секція, без
// запитів до БД, без посилань.
export function DelfExamensBlancs() {
  return (
    <div className="delf-course-panel">
      <div className="delf-course-exam-grid">
        {SLOTS.map((n) => (
          <div key={n} className="delf-course-card delf-course-exam-card">
            <span>№ {n}</span>
          </div>
        ))}
      </div>
      <p className="delf-course-note">Лише симуляція іспиту, незабаром.</p>
    </div>
  );
}
