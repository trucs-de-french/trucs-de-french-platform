"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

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

// Задача "mascots ordinal mismatch on first paint" (owner report) — ОДНА
// чиста функція, спільна для сервера (page.tsx, ?task= проти сирого
// entries) і клієнта (reportActive нижче, вже РЕЗОЛЬВЛЕНИЙ
// ErrorReviewBlock.expandedTaskId проти capturedTaskOrder): той самий
// принцип нумерації, що й чипи (deriveMistakesChips, error-review.ts) —
// 1-based позиція в chipTaskIds (список id, що МАЮТЬ чип — тобто тих, що
// й сервер, і клієнт будують ОДНАКОВИМ фільтром "status !== done" із
// того самого вихідного entries одного запиту).
//
// Коли taskId не вказує на жоден чип (відсутній у списку — deep-link
// на вже виправлену/невідому задачу — АБО взагалі null, тобто ?task=
// немає чи ще не відкрито жодної вправи), фолбек ОДНАКОВИЙ з обох боків:
// перший чип (ординал 1). Якщо чипів взагалі нема (теоретично — у тому
// самому ярусі, де цей шар рендериться, remainingCount>0 завжди дає
// хоч один чип, тож на практиці ця гілка не досягається) — 0.
export function computeActiveOrdinal(chipTaskIds: string[], taskId: string | null): number {
  if (chipTaskIds.length === 0) return 0;
  if (taskId !== null) {
    const index = chipTaskIds.indexOf(taskId);
    if (index !== -1) return index + 1;
  }
  return 1;
}

const MistakesActiveExerciseContext = createContext<MistakesActiveExerciseContextValue | null>(null);

export function MistakesActiveExerciseProvider({
  initialOrdinal,
  children,
}: {
  // Рахується на СЕРВЕРІ (page.tsx) через computeActiveOrdinal вище —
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
