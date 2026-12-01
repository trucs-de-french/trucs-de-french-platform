// Задача "mascots ordinal mismatch on first paint" (owner report),
// фікс "computeActiveOrdinal is on the client" — ЦЕЙ файл БЕЗ "use
// client" і без жодного React-імпорту навмисно: сервер (page.tsx)
// викликає цю функцію НАПРЯМУ під час рендеру (не як компонент), а
// Next.js забороняє server-компоненту викликати будь-що — навіть чисту
// функцію без власного стану — з модуля, позначеного "use client"
// (mistakes-active-exercise.tsx: контекст/провайдер/хуки, яким React
// справді потрібен). Один і той самий файл, той самий експорт — для
// сервера (page.tsx) і для клієнта (mistakes-active-exercise.tsx,
// reportActive) — не два окремі визначення.
//
// ordinal: той самий принцип нумерації, що й чипи (deriveMistakesChips,
// error-review.ts) — 1-based позиція в chipTaskIds (список id, що МАЮТЬ
// чип — тобто тих, що й сервер, і клієнт будують ОДНАКОВИМ фільтром
// "status !== done" із того самого вихідного entries одного запиту).
//
// Коли taskId не вказує на жоден чип (відсутній у списку — deep-link на
// вже виправлену/невідому задачу — АБО взагалі null, тобто ?task= немає
// чи ще не відкрито жодної вправи), фолбек ОДНАКОВИЙ з обох боків:
// перший чип (ординал 1). Якщо чипів взагалі нема (теоретично — у тому
// самому ярусі, де цей шар рендериться, remainingCount>0 завжди дає хоч
// один чип, тож на практиці ця гілка не досягається) — 0.
export function computeActiveOrdinal(chipTaskIds: string[], taskId: string | null): number {
  if (chipTaskIds.length === 0) return 0;
  if (taskId !== null) {
    const index = chipTaskIds.indexOf(taskId);
    if (index !== -1) return index + 1;
  }
  return 1;
}
