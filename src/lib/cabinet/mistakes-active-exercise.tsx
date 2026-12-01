"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

// Задача "mascots change per exercise" (owner report) — контекст, через
// який ErrorReviewBlock (openMode="scene") повідомляє mistakes-mascots.tsx,
// яка саме вправа зараз активна (чип), щоб коти/фрази змінювались при
// кожному перемиканні чипа, а не лише при переході між сценами.
//
// ordinal: позиція активної вправи серед ВИДИМИХ вправ (той самий порядок,
// що capturedTaskOrder у ErrorReviewBlock), 1-based; 0 — список ("Усі
// вправи", жодна конкретна вправа не відкрита).
type MistakesActiveExerciseContextValue = {
  activeOrdinal: number;
  reportActive: (taskId: string | null, taskOrder: string[]) => void;
};

const MistakesActiveExerciseContext = createContext<MistakesActiveExerciseContextValue | null>(null);

export function MistakesActiveExerciseProvider({
  initialOrdinal,
  children,
}: {
  // Рахується на СЕРВЕРІ (page.tsx) із entries/?task= — грубе наближення
  // (не повторює hiddenAtMountTaskIds-фільтр ErrorReviewBlock, той живе
  // лише на клієнті): це лише ПЕРШИЙ кадр до першого ефекту
  // ErrorReviewBlock нижче (reportActive), який одразу коригує значення
  // на справжнє. Чисто детермінована функція від props — ідентична на
  // сервері й при гідратації, тож гідраційного мисматчу тут нема, навіть
  // якщо це наближення й не збігається 1:1 зі скоригованим значенням.
  initialOrdinal: number;
  children: ReactNode;
}) {
  const [activeOrdinal, setActiveOrdinal] = useState(initialOrdinal);
  const reportActive = useCallback((taskId: string | null, taskOrder: string[]) => {
    const ordinal = taskId === null ? 0 : Math.max(0, taskOrder.indexOf(taskId) + 1);
    setActiveOrdinal((prev) => (prev === ordinal ? prev : ordinal));
  }, []);
  return (
    <MistakesActiveExerciseContext.Provider value={{ activeOrdinal, reportActive }}>
      {children}
    </MistakesActiveExerciseContext.Provider>
  );
}

// Поза провайдером (жодна інша сторінка кабінету його не монтує) — 0,
// тихо, без помилки: той самий фолбек, що решта опціональних контекстів
// платформи.
export function useMistakesActiveOrdinal(): number {
  const ctx = useContext(MistakesActiveExerciseContext);
  return ctx?.activeOrdinal ?? 0;
}

export function useReportMistakesActiveExercise(): (taskId: string | null, taskOrder: string[]) => void {
  const ctx = useContext(MistakesActiveExerciseContext);
  return ctx?.reportActive ?? NOOP;
}

function NOOP() {}
