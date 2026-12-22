"use client";

import { createContext, useContext } from "react";

// Міст між DelfSectionTabs (кнопка "Refaire le test" + рейтинг "є
// щось перевірене") і кожним окремим DelfCeExerciseCard (Exercice 1/2/3
// — ОКРЕМІ інстанси того самого компонента, рендерені як ReactNode-
// блоб content["CE"] ГЛИБОКО всередині DelfSectionTabs, delf-test-
// tasks.tsx) — задача "add retry controls to the DELF CE test page",
// п.B. resetAllSignal — лічильник (0 -> ніколи не спрацьовував, той
// самий сторожовий принцип, що checkSignal/stackedCheckSignal у
// delf-ce-block.tsx): інкремент = "скинь усі свої рядки". reportChecked
// — КОЖЕН DelfCeExerciseCard повідомляє (за своїм стабільним cardId,
// rows[0].group.id), чи в НЬОГО є хоч один перевірений task — звідси
// DelfSectionTabs рахує, чи показувати кнопку взагалі ("visible only
// when at least one exercise or document is checked").
export type CeRetryContextValue = {
  resetAllSignal: number;
  reportChecked: (cardId: string, anyChecked: boolean) => void;
};

export const CeRetryContext = createContext<CeRetryContextValue | null>(null);

export function useCeRetryContext() {
  return useContext(CeRetryContext);
}
