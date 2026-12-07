// "Тренування 5 хв" — стан однієї картки "Слова, яких немає у словнику"
// (train5-finished-panel.tsx), задача "undo add" — чиста (без DB/React)
// машина станів для ОДНОГО слова (ключ — Train5AddableWord.key). Винесена
// з компонента, щоб перевірятись синтетичними фікстурами без Supabase
// (той самий принцип, що train5-session.ts/word-training-session.ts).
//
// "done" несе savedWordId і undoable: undoable===false — saveWord
// знайшов ВЖЕ ІСНУЮЧИЙ ідентичний запис (alreadySaved:true, напр. слово
// додане з ІНШОЇ вкладки до цього кліку) — скасовувати такий клік
// НЕБЕЗПЕЧНО (видалило б запис, що існував і до натискання, не лише той,
// що міг створити цей клік), тож картка лишається незворотно "готовою"
// (задача, п.b). "adding"/"undoing" — pending-стани ДЛЯ ОБОХ напрямків
// (додавання і скасування): кнопка в обох завжди неактивна (задача, п.c
// "disabled while the add or the undo is running"). "addError"/
// "removeError" — окремі кінцеві стани помилки: перший повертає картку
// до вигляду "не додано" (retry = додати знову), другий лишає картку у
// вигляді "додано" (retry = спробувати прибрати ще раз) — однакове
// візуально "error", але інша дія при повторному натисканні, тож два
// окремі статуси, не один спільний "error".
export type AddWordState =
  | { status: "idle" }
  | { status: "adding" }
  | { status: "addError" }
  | { status: "done"; savedWordId: string; undoable: boolean }
  | { status: "undoing"; savedWordId: string; undoable: boolean }
  | { status: "removeError"; savedWordId: string; undoable: boolean };

export const IDLE_ADD_WORD_STATE: AddWordState = { status: "idle" };

// Перехід idle/addError -> adding (клік на "Додати до словника" чи
// повторна спроба після невдалого додавання).
export function startAdd(): AddWordState {
  return { status: "adding" };
}

// saveWord (actions.ts) ЗАВЖДИ повертає id для ok:true (і в normal-
// insert, і в alreadySaved, і в 23505-фолбек гілці) — результат тут
// трактується буквально: ok && id присутній -> done; інакше -> addError.
// undoable = !alreadySaved (створений цим кліком рядок, не чужий, що вже
// існував).
export function resolveAdd(result: { ok: boolean; id?: string; alreadySaved?: boolean }): AddWordState {
  if (!result.ok || !result.id) return { status: "addError" };
  return { status: "done", savedWordId: result.id, undoable: result.alreadySaved !== true };
}

// Перехід done -> undoing — ЛИШЕ якщо done І undoable; інакше (будь-
// який інший статус, або done-але-не-undoable) — без ефекту, та сама
// вхідна state (задача, п.b: "the check is not a button, or is disabled"
// — викликач просто не повинен викликати цю функцію для не-undoable
// картки взагалі; тут — другий, незалежний захист на рівні самої
// машини станів, не лише UI).
export function startUndo(state: AddWordState): AddWordState {
  if (state.status !== "done" || !state.undoable) return state;
  return { status: "undoing", savedWordId: state.savedWordId, undoable: state.undoable };
}

// removeWord (actions.ts) повертає лише ok/snapshot/error — ok:true ->
// назад до idle (картка знову "не додано"); ok:false -> removeError,
// зберігаючи savedWordId/undoable, щоб повторний клік знову спробував
// removeWord з ТИМ САМИМ id, не загубивши його.
export function resolveUndo(state: AddWordState, ok: boolean): AddWordState {
  if (state.status !== "undoing") return state;
  if (ok) return { status: "idle" };
  return { status: "removeError", savedWordId: state.savedWordId, undoable: state.undoable };
}

// "Ще не додано" (задача, п.d) — лише ЦІ стани входять у цикл "Додати
// всі" (idle, і addError як retry того самого слова); "adding" НЕ тут
// навмисно — слово вже в польоті, повторний виклик addOne для нього був
// би дублюючим запитом.
export function isNotYetAdded(state: AddWordState): boolean {
  return state.status === "idle" || state.status === "addError";
}

// "Ще не завершено як 'готово'" (задача, п.d: лічильник для появи
// пілюлі "Додати всі", той самий принцип, що був у попередній версії —
// там рахувалось усе, крім "done") — idle/addError/adding рахуються
// (слово в польоті лишається "не готовим" для цілей цього лічильника,
// щоб пілюля "Додати всі" не зникала й не "стрибала" під час власного
// пакетного натискання), done/undoing/removeError — НЕ рахуються (усі
// три — "слово фактично в словнику зараз").
export function countsAsRemaining(state: AddWordState): boolean {
  return state.status !== "done" && state.status !== "undoing" && state.status !== "removeError";
}

export function isPending(state: AddWordState): boolean {
  return state.status === "adding" || state.status === "undoing";
}
