// Немає тестового фреймворку в проєкті — той самий принцип, що
// train5-session.test.ts/word-training-session.test.ts. Запуск вручну:
// npx tsx src/lib/cabinet/train5-add-word-state.test.ts
import {
  countsAsRemaining,
  isPending,
  isNotYetAdded,
  resolveAdd,
  resolveUndo,
  startAdd,
  startUndo,
  type AddWordState,
} from "./train5-add-word-state";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL ${label}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

// --- idle -> adding -> done (newly created, undoable) --------------------
{
  const s0: AddWordState = { status: "idle" };
  const s1 = startAdd();
  assert(s1.status === "adding", "idle -> adding on startAdd");
  const s2 = resolveAdd({ ok: true, id: "sw1", alreadySaved: false });
  assert(s2.status === "done" && s2.savedWordId === "sw1" && s2.undoable === true, "adding -> done, newly created -> undoable:true");
  void s0;
}

// --- idle -> adding -> done (already existed elsewhere, not undoable) ----
{
  const s = resolveAdd({ ok: true, id: "sw2", alreadySaved: true });
  assert(s.status === "done" && s.savedWordId === "sw2" && s.undoable === false, "adding -> done, alreadySaved:true -> undoable:false");
}

// --- idle -> adding -> addError (server failure or no id) ----------------
{
  const s1 = resolveAdd({ ok: false });
  assert(s1.status === "addError", "adding -> addError on ok:false");
  const s2 = resolveAdd({ ok: true }); // ok:true but no id — defensive, must not crash/"done" with undefined id
  assert(s2.status === "addError", "adding -> addError when ok:true but id missing");
}

// --- addError -> adding again (retry add) ---------------------------------
{
  const s1 = startAdd();
  assert(s1.status === "adding", "addError -> adding on retry (startAdd has no memory of prior state, same transition)");
}

// --- done (undoable) -> undoing -> idle (undo succeeds) ------------------
{
  const done: AddWordState = { status: "done", savedWordId: "sw3", undoable: true };
  const undoing = startUndo(done);
  assert(undoing.status === "undoing" && undoing.savedWordId === "sw3", "done(undoable) -> undoing on startUndo");
  const back = resolveUndo(undoing, true);
  assert(back.status === "idle", "undoing -> idle when removeWord succeeds");
}

// --- done (undoable) -> undoing -> removeError (undo fails) --------------
{
  const done: AddWordState = { status: "done", savedWordId: "sw4", undoable: true };
  const undoing = startUndo(done);
  const failed = resolveUndo(undoing, false);
  assert(
    failed.status === "removeError" && failed.savedWordId === "sw4" && failed.undoable === true,
    "undoing -> removeError (keeps savedWordId/undoable) when removeWord fails"
  );
}

// --- removeError -> undoing again (retry undo, same savedWordId) ---------
{
  const removeError: AddWordState = { status: "removeError", savedWordId: "sw4", undoable: true };
  // startUndo only accepts "done" — removeError must go through the UI's
  // own retry path (re-dispatch startUndo on a state shaped like "done");
  // this asserts startUndo is a no-op (safe) when called directly on a
  // removeError state, documenting that the caller must not call it there.
  const noop = startUndo(removeError);
  assert(noop === removeError, "startUndo is a no-op on removeError (caller retries via its own done-shaped dispatch, not this function)");
}

// --- done (NOT undoable) -> startUndo is a no-op (guarded in the state machine too) ---
{
  const done: AddWordState = { status: "done", savedWordId: "sw5", undoable: false };
  const result = startUndo(done);
  assert(result === done, "startUndo on done(undoable:false) is a no-op — never transitions to undoing");
}

// --- startUndo on idle/adding/addError — all no-ops -----------------------
{
  const idle: AddWordState = { status: "idle" };
  const adding: AddWordState = { status: "adding" };
  const addErr: AddWordState = { status: "addError" };
  assert(startUndo(idle) === idle, "startUndo on idle is a no-op");
  assert(startUndo(adding) === adding, "startUndo on adding is a no-op");
  assert(startUndo(addErr) === addErr, "startUndo on addError is a no-op");
}

// --- resolveUndo only acts on "undoing" -----------------------------------
{
  const done: AddWordState = { status: "done", savedWordId: "sw6", undoable: true };
  assert(resolveUndo(done, true) === done, "resolveUndo on a non-undoing state is a no-op (true)");
  assert(resolveUndo(done, false) === done, "resolveUndo on a non-undoing state is a no-op (false)");
}

// --- isNotYetAdded / countsAsRemaining / isPending across all statuses ----
{
  const idle: AddWordState = { status: "idle" };
  const adding: AddWordState = { status: "adding" };
  const addErr: AddWordState = { status: "addError" };
  const done: AddWordState = { status: "done", savedWordId: "x", undoable: true };
  const undoing: AddWordState = { status: "undoing", savedWordId: "x", undoable: true };
  const removeErr: AddWordState = { status: "removeError", savedWordId: "x", undoable: true };

  assert(isNotYetAdded(idle) && isNotYetAdded(addErr), "isNotYetAdded: idle and addError are eligible for 'Додати всі'");
  assert(!isNotYetAdded(adding) && !isNotYetAdded(done) && !isNotYetAdded(undoing) && !isNotYetAdded(removeErr), "isNotYetAdded: adding/done/undoing/removeError are NOT eligible for 'Додати всі'");

  assert(countsAsRemaining(idle) && countsAsRemaining(addErr) && countsAsRemaining(adding), "countsAsRemaining: idle/addError/adding all count toward the >=2 threshold");
  assert(!countsAsRemaining(done) && !countsAsRemaining(undoing) && !countsAsRemaining(removeErr), "countsAsRemaining: done/undoing/removeError do not count");

  assert(isPending(adding) && isPending(undoing), "isPending: adding and undoing are pending");
  assert(!isPending(idle) && !isPending(addErr) && !isPending(done) && !isPending(removeErr), "isPending: idle/addError/done/removeError are not pending");
}

// --- "Додати всі" eligibility after an undo (задача, п.d) -----------------
{
  // 3 слова: 1 done (undoable), 1 idle, 1 addError — лише 2 з 3 проходять
  // isNotYetAdded (idle+addError) -> "Додати всі" з'являється (>=2).
  const states: AddWordState[] = [
    { status: "done", savedWordId: "a", undoable: true },
    { status: "idle" },
    { status: "addError" },
  ];
  const remainingForButton = states.filter(countsAsRemaining).length;
  assert(remainingForButton === 2, "3 words (done+idle+addError): 2 count as remaining, 'Додати всі' threshold (>=2) is met");

  // Undo скасовує "done" -> idle: тепер 3 з 3 countsAsRemaining (слово
  // знову рахується "не додано" — задача, п.d "after an undo, the word
  // counts as not-yet-added again").
  const afterUndo = [resolveUndo(startUndo(states[0]), true), states[1], states[2]];
  const remainingAfterUndo = afterUndo.filter(countsAsRemaining).length;
  assert(remainingAfterUndo === 3, "after undoing the done word, all 3 count as remaining again");
  assert(afterUndo.every(isNotYetAdded), "after undoing the done word, all 3 are isNotYetAdded (eligible for a fresh 'Додати всі')");
}

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll train5-add-word-state tests passed");
}
