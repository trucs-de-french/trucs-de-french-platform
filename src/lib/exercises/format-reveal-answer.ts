// "Робота над помилками", сцена-вигляд (крок 3b) — чисті форматери
// /api/exercises/practice/reveal-відповідей у вигляд, який уже вміють
// малювати TaskResultGapRows/TaskResultAnswerRows/TaskResultPairRows
// (task-result.tsx, той самий компонент/розмітка, що звичайна вправа).
// Звичайна вправа будує ці рядки з gradeAnswer-detail (повна правильність
// кожної позиції, рахує сервер при /api/exercises/check) — практика
// принципово НЕ отримує такий detail із правильними відповідями
// (/api/exercises/practice/check лишає лише isCorrect, config студенту
// теж без відповідей): єдине джерело тут — відповідь reveal (по елементу,
// лениво, лише коли студент відкриває панель), тож форматери нижче беруть
// САМЕ її форму (повне слово / рядок [лівеЯкщоПрихована, правеЯкщоПрихована]
// / право однієї пари), а не детейл.

export type RevealedWordDetail = { letters: { text: string; isCorrect: boolean }[]; isCorrect: boolean };

// letter_rearrangement — єдиний тип без колапс-панелі відповідей (крок 3c):
// розкриття одного слова (practice/reveal, answer[0] — повне правильне
// слово) має виглядати в картці ТОЧНО як звичайна вправа (renderWordCard:
// підсвічування плиток за позицією + рядок "Правильне слово"), а не
// просто текстом збоку. currentOrder — поточний порядок плиток студента
// (orders[wi], живий стан, не зафіксована відповідь) — порівнюється
// позиційно з розкритим словом, той самий принцип, що gradeLetterRearrangement
// (grade.ts), лише джерело правильної літери інше (reveal, не config).
export function buildRevealedWordDetail(revealedWord: string, currentOrder: string[]): RevealedWordDetail {
  const letters = revealedWord.split("").map((text, i) => ({ text, isCorrect: currentOrder[i] === text }));
  return { letters, isCorrect: letters.every((l) => l.isCorrect) };
}

// Задача "practice tiles lose color after check" — letter_rearrangement
// (items-mode) ніколи не отримує per-letter detail із practice/check
// (той самий компроміс, що drag_drop/image_match — API віддає лише
// isCorrect на РІВНІ СЛОВА, не по літері), тож колір плиток ПІСЛЯ check,
// доки слово не розкрите, іде ОДНИМ кольором на весь word (не нюансовано
// по літері) — той самий принцип, що practiceOptionDetail/
// practiceRowCorrect (вище): колір напряму з уже гейтованого серверного
// isCorrect, ніколи з перерахунку/витоку. wordDetail (реальний detail
// звичайної вправи, АБО revealedWordDetail після явного розкриття)
// лишається пріоритетним і ПОЗИЦІЙНИМ (letters[i].isCorrect) — лише коли
// його нема (ще не розкрито), practiceColorIsCorrect дає суцільний колір.
export function letterRearrangementTileState(
  letterIndex: number,
  wordDetail: RevealedWordDetail | undefined,
  practiceColorIsCorrect: boolean | undefined
): "correct" | "incorrect" | undefined {
  if (wordDetail) return wordDetail.letters[letterIndex]?.isCorrect ? "correct" : "incorrect";
  if (practiceColorIsCorrect !== undefined) return practiceColorIsCorrect ? "correct" : "incorrect";
  return undefined;
}

export type TableFillAnswerRow = {
  number: number;
  left: string;
  leftIsAnswer: boolean;
  right: string;
  rightIsAnswer: boolean;
};

// table_fill (елемент — РЯДОК, 1-2 прихованих клітинки) — reveal повертає
// answer у порядку left-перед-right (лише для ПРИХОВАНИХ сторін,
// /api/exercises/practice/reveal: "if (row.leftHidden) answer.push(...);
// if (row.rightHidden) answer.push(...)"), тож лишається споживати по
// черзі, той самий порядок.
export function buildTableFillAnswerRowsFromReveal(
  rows: { id: string; left: string | null; right: string | null }[],
  numberOffset: number,
  revealedByRowId: Record<string, string[] | undefined>
): TableFillAnswerRow[] {
  return rows.map((row, i) => {
    const revealed = revealedByRowId[row.id] ?? [];
    let idx = 0;
    const leftIsAnswer = row.left === null;
    const rightIsAnswer = row.right === null;
    const left = row.left ?? revealed[idx++] ?? "";
    const right = row.right ?? revealed[idx] ?? "";
    return { number: numberOffset + i + 1, left, leftIsAnswer, right, rightIsAnswer };
  });
}

export type MatchingPairRow = { left: string; right: string };

// matching (елемент — ПАРА, right — секрет до reveal) — reveal повертає
// [pair.right] в answer[0]; left відомий напряму (пари практики, config.left
// уже видимий студенту), лише right береться з кешу reveal по pair.id
// (idByLeft.get(left)).
export function buildMatchingPairRowsFromReveal(
  leftItems: string[],
  idByLeft: Map<string, string>,
  revealedByPairId: Record<string, string[] | undefined>
): MatchingPairRow[] {
  return leftItems.map((left) => {
    const id = idByLeft.get(left);
    const right = (id ? revealedByPairId[id]?.[0] : undefined) ?? "";
    return { left, right };
  });
}

export type SortColumnsAnswerColumn = {
  columnId: string;
  label: string;
  items: { id: string; text: string }[];
};

// sort_columns (whole-режим, один WHOLE_TASK_ITEM_ID на всю вправу) —
// той самий груповий вигляд "колонка-заголовок + плитки слів", що
// звичайна вправа (singleDetail.items[].correctColumnId, sort-columns.tsx)
// і практика (reveal повертає ["itemId:columnId", ...] в answer, той
// самий формат, що сервер уже writes/рендерить сам, тут лише парситься).
// columnIdByItemId — спільний проміжний формат, щоб ОДНА функція
// групувала і для singleDetail (correctColumnId напряму), і для
// revealed-пар (розібраних на itemId→columnId викликачем до передачі
// тут) — не знає, звідки прийшла мапа.
export function buildSortColumnsAnswerColumns(
  columns: { id: string; label: string }[],
  items: { id: string; text: string }[],
  columnIdByItemId: Record<string, string | undefined>
): SortColumnsAnswerColumn[] {
  return columns.map((col) => ({
    columnId: col.id,
    label: col.label,
    items: items.filter((item) => columnIdByItemId[item.id] === col.id),
  }));
}

export type PracticeOptionDetail = { id: string; text: string; correct: boolean; selected: boolean };

// Задача "highlight instead of text line" — true_false/listening/
// multiple_choice/word_choice усі мають ТУ САМУ форму детейла для
// кольору варіантів (chipClass/tileClass/optionClass у кожному файлі:
// {id, text, correct, selected}) — звичайна вправа будує її з повного
// gradeAnswer-detail, практика НЕ має такого detail (лише isCorrect і,
// по кнопці, revealed = масив ТЕКСТУ правильних варіантів, не id).
// Цей чистий helper будує ТУ САМУ форму для практики за 4 станами, з
// тим самим пріоритетом, що practiceAttemptFooterState (error-review.ts):
// - revealed (явне розкриття) — єдиний момент, коли correct:true може
//   з'явитись на варіанті, якого студент НЕ обирав (порівняння за
//   ТЕКСТОМ варіанту — те, що повертає reveal API).
// - isCorrect===true (без розкриття) — ніякого витоку: правильний варіант
//   і так лише той, що студент сам обрав.
// - isCorrect===false (без розкриття) — ЖОДЕН варіант не correct:true
//   (не показуємо, яка правильна), лише студентський вибір отримує
//   selected:true (колір "неправильно обрано" на відповідальності
//   chipClass/tileClass/optionClass, не тут).
// - undefined (ще не перевірялось) — немає чого підсвічувати взагалі.
export function practiceOptionDetail(
  options: { id: string; text: string }[],
  selectedIds: string[],
  isCorrect: boolean | undefined,
  revealedTexts: string[] | undefined
): PracticeOptionDetail[] | undefined {
  if (revealedTexts) {
    const correctTexts = new Set(revealedTexts);
    return options.map((o) => ({ id: o.id, text: o.text, correct: correctTexts.has(o.text), selected: selectedIds.includes(o.id) }));
  }
  if (isCorrect === true) {
    return options.map((o) => ({ id: o.id, text: o.text, correct: selectedIds.includes(o.id), selected: selectedIds.includes(o.id) }));
  }
  if (isCorrect === false) {
    return options.map((o) => ({ id: o.id, text: o.text, correct: false, selected: selectedIds.includes(o.id) }));
  }
  return undefined;
}

// Задача "multiple_choice dropdown: unanswered item painted green" —
// renderDropdownRow (multiple-choice.tsx) малює ОДНУ пілюлю-стан на весь
// рядок (не по варіанту, як chipClass/tileClass/optionClass у решти
// режимів) і раніше рахувала її сама: itemDetail.options.every(o =>
// o.correct === o.selected). Для СПРАВЖНЬОГО detail звичайної вправи це
// правильно (завжди є реально correct:true варіант). Для СИНТЕТИЧНОГО
// practiceOptionDetail вище (isCorrect===false гілка) УСІ варіанти мають
// correct:false навмисно (не розкривати відповідь) — якщо студент нічого
// не обрав, selected теж false на кожному, "false===false" тримається
// на кожній опції, і .every() хибно повертав true (зелений рядок із
// порожньою відповіддю). Ця функція замінює той перерахунок у практиці:
// колір рядка йде НАПРЯМУ від уже гейтованого серверного вердикту
// (isCorrect з practiceResults), а не від options-масиву — порожня жива
// відповідь ніколи не дає зелений, навіть коли isCorrect лишився
// застарілим true з попередньої спроби (студент встиг очистити вибір
// до того, як router.refresh() прибрав елемент зі списку виправлених).
// revealed НЕ бере участі взагалі — відкриття/закриття тоглу "Відповідь"
// ніяк не змінює isCorrect, що передається сюди (лишається false).
export function practiceRowCorrect(isCorrect: boolean | undefined, hasLiveAnswer: boolean): boolean | null {
  if (isCorrect === undefined) return null;
  return isCorrect && hasLiveAnswer;
}

// Задача "checkbox_grid: in-place marking instead of panel/pill" —
// checkbox-grid.tsx рендерить і сітку, і легенду з ОДНОГО спільного
// `detail` (той самий компонент/розмітка для сцени й практики), яка
// вже й сама розрізняє 4 стани клітинки: studentChecked+correctChecked
// → correct (зелена), studentChecked+!correctChecked → wrong (червона),
// !studentChecked+correctChecked → missed (пунктирна зелена — "правильна
// відповідь, яку Ви пропустили"), інакше — нейтральна. Саме ОСТАННІЙ
// стан (missed) є проблемою для практики: він показує, ЩО мало бути
// позначено, навіть на клітинці, яку студент ніколи не торкався — тобто
// розкриває відповідь одразу на будь-якій перевірці, без явного
// розкриття кнопкою. Ця чиста функція маскує саме його (і лише його) —
// поки відповідь не розкрита, missed-клітинка повертається як звичайна
// незамаркована (studentChecked:false, correctChecked:false), той самий
// вигляд, що порожня клітинка до першої перевірки; correct/wrong (власні
// позначки студента) ніколи не маскуються — вони нічого не розкривають
// про те, що мало бути ІНШЕ.
export function maskMissedCheckboxCells<T extends { studentChecked: boolean; correctChecked: boolean }>(
  cells: T[],
  revealed: boolean
): T[] {
  if (revealed) return cells;
  return cells.map((c) => (!c.studentChecked && c.correctChecked ? { ...c, correctChecked: false } : c));
}

// Задача "equal gap on both sides of the chip" (TaskResultGapRows —
// owner report: "du [lait] dans" мав помітно БІЛЬШИЙ відступ зліва, ніж
// справа) — корінь: CSS margin-left на чипі (попередня задача) додавався
// ПОВЕРХ уже наявного звичайного пробілу з тексту речення (sentence.split
// "{{}}" лишає пробіл по обидва боки "{{}}" там, де в реченні справді
// був пробіл), тож зліва виходило "пробіл + margin", справа — лише
// "пробіл". Рішення — БЕЗ CSS margin узагалі (прибрано в globals.css):
// текст перед чипом нормалізується РІВНО до одного пробілу тут, текст
// ПІСЛЯ чипа лишається незмінним — пунктуація без пробілу (crush "ciel.")
// і далі лишається приклеєною, звичайне слово з одним пробілом лишається
// симетричним само по собі, без допомоги margin.
//
// НЕ застосовувати до letter_gaps (buildLetterGapsRows, letter-gaps.tsx) —
// там чип завжди УСЕРЕДИНІ слова (буква), пробіл там НІКОЛИ не потрібен з
// жодної сторони.
export function normalizeGapBefore(text: string): string {
  const trimmed = text.replace(/\s+$/, "");
  return trimmed === "" ? "" : trimmed + " ";
}

// Задача "punctuation after the eye button must not start a line alone"
// (fill_blank, practice/помилки, телефон <640px) — текст МІЖ двома
// пропусками (чи після останнього) належить НАСТУПНОМУ .fill-blank-slot
// (template.split("{{}}"), fill-blank.tsx), окремому сусідньому <span> від
// того, що містить поле+кнопку "Відповідь" попереднього пропуску. Відколи
// ця група стала display:inline на телефоні (задача "let the eye/chip wrap
// separately from the pill"), немає нічого, що тримало б граматично
// "приклеєний" до пропуску розділовий знак (french-spaced ?!;: уже nbsp
// через frenchNbsp, але САМ пробіл МІЖ кнопкою "Відповідь" і цим nbsp — то
// вже МЕЖА ДВОХ СУСІДНІХ <span>, а не символ nbsp) на тій самій "рядковій
// позиції", що й кнопка/розкрите слово — може лишитись сама на початку
// нового рядка. Рішення — маркап, не CSS: ця функція відриває від ПОЧАТКУ
// наступного сегмента рівно той знак(и), що мають лишитись приклеєними до
// попереднього пропуску (викликач переносить "attached" усередину
// .practice-answer-group попереднього пропуску, РАЗОМ із кнопкою/розкритим
// словом в одному flex-елементі — жодного нового CSS-правила не потрібно,
// gap:10px рахує МІЖ полем і цим одним елементом, так само як рахував МІЖ
// полем і самою кнопкою раніше). Застосовувати ЛИШЕ коли попередній пропуск
// дійсно рендерить кнопку/розкрите слово (isPractice && practiceSet.has) —
// викликач (fill-blank.tsx) відповідає за цю умову, не ця чиста функція.
//
// Набір символів — лише ОДНОЗНАЧНО "закриваючі"/кінцеві знаки: французька
// spaced-пунктуація (?!;:), крапка/кома/еліпсис, закриваючі дужки ) ] },
// закриваюча французька «ялинка» » і закриваючі типографські лапки ’ ” —
// НЕ пряма "/'" (неоднозначні, можуть бути відкриваючими) і НЕ відкриваюча
// «: та належить НАСТУПНОМУ слову за вже існуючим правилом frenchNbsp, не
// попередньому пропуску (п. задачі "never the following words").
export function splitLeadingAttachedPunctuation(nextSegmentText: string): { attached: string; rest: string } {
  const m = nextSegmentText.match(/^(?:[  ]*[.,;:!?…»”’)\]}])+/);
  if (!m) return { attached: "", rest: nextSegmentText };
  return { attached: m[0], rest: nextSegmentText.slice(m[0].length) };
}
