"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
// computeActiveOrdinal живе в sibling-файлі БЕЗ "use client" (мистейки-
// active-ordinal.ts) — фікс "computeActiveOrdinal is on the client":
// page.tsx (серверний компонент) викликає ЦЮ САМУ функцію напряму для
// initialOrdinal, а Next.js забороняє server-коду імпортувати будь-що
// (навіть чисту функцію) з модуля, позначеного "use client". Той самий
// експорт, той самий файл для обох боків — НЕ дублюється тут.
import { computeActiveOrdinal } from "./mistakes-active-ordinal";

// Задача "mascots change per exercise" (owner report) — контекст, через
// який ErrorReviewBlock (openMode="scene") повідомляє mistakes-mascots.tsx,
// яка саме вправа зараз активна (чип), щоб коти/фрази змінювались при
// кожному перемиканні чипа, а не лише при переході між сценами.
//
// ordinal: позиція активної вправи серед ВИДИМИХ вправ (той самий порядок,
// що capturedTaskOrder у ErrorReviewBlock), 1-based.
type MistakesActiveExerciseContextValue = {
  activeOrdinal: number;
  reportActive: (taskId: string | null, taskOrder: string[]) => void;
};

const MistakesActiveExerciseContext = createContext<MistakesActiveExerciseContextValue | null>(null);

export function MistakesActiveExerciseProvider({
  initialOrdinal,
  children,
}: {
  // Рахується на СЕРВЕРІ (page.tsx) через computeActiveOrdinal
  // (mistakes-active-ordinal.ts, той самий імпорт, що й тут) —
  // ТОЮ Ж функцією й ТОЮ Ж вихідною сутністю (той самий entries одного
  // запиту, лише "status !== done" замість ErrorReviewBlock-ового
  // hiddenAtMountTaskIds-Set, що будується з НЬОГО самого), тож це вже
  // не наближення: значення тут і значення, яке reportActive поставить
  // одразу після монтування ErrorReviewBlock, РІВНО те саме число (той
  // самий taskId, той самий список id із чипом) — жодного видимого
  // "перескоку" котів/фраз одразу після гідратації.
  initialOrdinal: number;
  children: ReactNode;
}) {
  const [activeOrdinal, setActiveOrdinal] = useState(initialOrdinal);
  const reportActive = useCallback((taskId: string | null, taskOrder: string[]) => {
    const ordinal = computeActiveOrdinal(taskOrder, taskId);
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
