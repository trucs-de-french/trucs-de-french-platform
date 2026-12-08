// Детермінований шафл — той самий результат на сервері й на клієнті для
// ОДНОГО й того самого seed, замість Math.random(). Задача-виправлення
// "hydration mismatch: word bank chip renders 'vais' on server, 'fais' on
// client" — корінь: sanitize.ts мав власний Math.random()-based shuffle()
// (Fisher-Yates), викликаний із sanitizeConfigForStudent/sanitize*For
// Practice. Ці функції технічно "серверні" (page.tsx/exercise-block.tsx
// не мають "use client"), АЛЕ ExerciseBlock рендериться task-group-
// block.tsx — "use client" компонент, що імпортує й рендерить
// ExerciseBlock НАПРЯМУ (не як переданий children) — Next.js App Router
// бандлить увесь ланцюжок імпортів "use client"-файлу в клієнтський
// бандл, тож для задач усередині task_group сам виклик
// sanitizeConfigForStudent (і transitively shuffle()) виконується ДВІЧІ:
// раз на сервері при SSR, раз на клієнті при гідратації — Math.random()
// щоразу інший, звідси розбіжний порядок і hydration mismatch.
//
// Фікс не намагається "порахувати рази виклику" чи реструктурувати
// клієнтську межу (task-group-block.tsx лишається "use client" — задача
// не просить це змінювати) — натомість робить САМ shuffle детермінованим:
// seed зі стабільних даних (id задачі/блоку + id елементів), тож хай
// функція виконається один раз чи двічі, результат ЗАВЖДИ той самий.
//
// Mulberry32 — малий, швидкий, повністю детермінований 32-бітний PRNG.
// Приватні Math.random()-копії Fisher-Yates були розкидані по sanitize.ts/
// vocab-quiz-logic.ts/flip-cards.tsx/crossword-grid.ts/word-search-grid.ts
// (усі РЕАЛЬНО недетерміновані, Math.random()) — ця задача явно просить
// "one shared deterministic shuffle" для студентського рендеру. optimize-
// split.ts (адмінський розподіл слів по блоках word_search/crossword,
// build-time, недосяжний зі студентських сторінок) УЖЕ має власний
// експортований mulberry32 — той самий алгоритм, лишений тут окремою
// приватною копією свідомо: optimize-split.ts — внутрішній інструмент
// адмінки, не спільний утиліті-модуль, і крос-імпорт звідти в
// студентський exercises-код був би неправильним напрямком залежності.
function hashSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (Math.imul(31, h) + seed.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededFisherYates<T>(items: T[], seed: string): T[] {
  const rng = mulberry32(hashSeed(seed));
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Детермінований шафл + гарантія п.3 ("the shuffled order must not simply
// equal the correct answer order when there are at least two distinct
// items"): якщо результат випадково дорівнює ОРИГІНАЛЬНОМУ порядку (і в
// масиві є бодай два елементи з РІЗНИМИ keyOf-значеннями — для масиву з
// однакових елементів "дорівнює" не має сенсу перевіряти), переставляємо
// місцями позицію 0 з першою позицією з іншим keyOf — найдешевший
// детермінований спосіб зіпсувати випадковий збіг без повторного seed/
// прогону PRNG. keyOf — за замовчуванням JSON.stringify (працює і для
// примітивів, і для простих об'єктів без функцій/дат, усі викликачі тут
// таких не передають).
export function deterministicShuffle<T>(
  items: T[],
  seed: string,
  keyOf: (item: T) => string = (item) => JSON.stringify(item)
): T[] {
  const shuffled = seededFisherYates(items, seed);
  if (items.length < 2) return shuffled;

  const originalKeys = items.map(keyOf);
  const hasDistinctItems = originalKeys.some((k) => k !== originalKeys[0]);
  if (!hasDistinctItems) return shuffled;

  const isIdentity = shuffled.every((item, i) => keyOf(item) === originalKeys[i]);
  if (!isIdentity) return shuffled;

  const copy = [...shuffled];
  const firstKey = keyOf(copy[0]);
  const j = copy.findIndex((item) => keyOf(item) !== firstKey);
  if (j > 0) {
    [copy[0], copy[j]] = [copy[j], copy[0]];
  }
  return copy;
}
