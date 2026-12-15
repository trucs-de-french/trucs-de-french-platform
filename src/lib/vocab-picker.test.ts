// Немає тестового фреймворку в проєкті — той самий принцип, що
// repeat-scenes.test.ts. Запуск вручну:
// npx tsx src/lib/vocab-picker.test.ts
import {
  vocabMatchKey,
  mergeVocabIntoDialogue,
  preserveVocabOnlyLines,
  type VocabPick,
} from "./vocab-picker";
import type { VocabItem } from "./vocab";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL ${label}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

type Line = { speaker: string; text: string; vocab: VocabItem[]; vocabOnly?: boolean; translationUk?: string | null };

function emptyLine(): Omit<Line, "speaker" | "text" | "vocab" | "vocabOnly"> {
  return {};
}

function line(partial: Partial<Line>): Line {
  return { speaker: "", text: "", vocab: [], ...partial };
}

// --- vocabMatchKey: article stripping + case/apostrophe fold -------------
{
  assert(vocabMatchKey("le chat") === vocabMatchKey("chat"), "key: strips 'le'");
  assert(vocabMatchKey("la maison") === vocabMatchKey("maison"), "key: strips 'la'");
  assert(vocabMatchKey("les enfants") === vocabMatchKey("enfants"), "key: strips 'les'");
  assert(vocabMatchKey("l'école") === vocabMatchKey("école"), "key: strips 'l''");
  assert(vocabMatchKey("un chien") === vocabMatchKey("chien"), "key: strips 'un'");
  assert(vocabMatchKey("une pomme") === vocabMatchKey("pomme"), "key: strips 'une'");
  assert(vocabMatchKey("des idées") === vocabMatchKey("idées"), "key: strips 'des'");
  assert(vocabMatchKey("Le Chat") === vocabMatchKey("le chat"), "key: case-insensitive");
  assert(vocabMatchKey("l’école") === vocabMatchKey("l'école"), "key: curly apostrophe folds to straight");
  assert(vocabMatchKey("signer, signe") === vocabMatchKey("signer"), "key: only first comma-variant counts");
}

// --- mergeVocabIntoDialogue: create / append / skip -----------------------
{
  const picks: VocabPick[] = [{ word: "le chat", translation: "кіт" }];
  const { lines, addedCount } = mergeVocabIntoDialogue<Line>(
    [line({ text: "Bonjour" })],
    picks,
    emptyLine
  );
  assert(addedCount === 1, "merge: adds a new word");
  assert(lines.length === 2, "merge: creates a new vocabOnly line when none exists");
  assert(lines[0].text === "Bonjour", "merge: existing script line untouched");
  assert(lines[1].vocabOnly === true, "merge: new line is flagged vocabOnly");
  assert(lines[1].speaker === "" && lines[1].text === "", "merge: new line has empty speaker/text");
  assert(lines[1].vocab[0].word === "le chat", "merge: new line carries the picked word");
  assert(typeof lines[1].vocab[0].id === "string" && lines[1].vocab[0].id!.length > 0, "merge: generates an id");
}

{
  const prev: Line[] = [
    line({ text: "Bonjour" }),
    line({ vocabOnly: true, vocab: [{ id: "a", word: "chien", translation: "пес" }] }),
  ];
  const { lines, addedCount } = mergeVocabIntoDialogue<Line>(
    prev,
    [{ word: "la maison", translation: "дім" }],
    emptyLine
  );
  assert(addedCount === 1, "merge: appends into the existing vocabOnly line");
  assert(lines.length === 2, "merge: does not create a second vocabOnly line");
  assert(lines[1].vocab.length === 2, "merge: both words present on the same vocabOnly line");
  assert(lines[1].vocab[0].word === "chien", "merge: existing vocabOnly word kept");
  assert(lines[1].vocab[1].word === "la maison", "merge: new word appended");
}

{
  // Слово вже є в ЗВИЧАЙНІЙ репліці скрипту (не лише у vocabOnly) — не
  // дублюється.
  const prev: Line[] = [
    line({ text: "Le chat dort", vocab: [{ id: "x", word: "chat", translation: "кіт" }] }),
  ];
  const { lines, addedCount } = mergeVocabIntoDialogue<Line>(
    prev,
    [{ word: "le chat", translation: "кіт (дубль)" }],
    emptyLine
  );
  assert(addedCount === 0, "merge: skips a word already present in a regular script line");
  assert(lines.length === 1, "merge: no vocabOnly line created when nothing was added");
}

// --- duplicate blocking across several source scenes ----------------------
{
  // Те саме слово обрано одночасно зі сцени A і сцени B (різний переклад)
  // — лише перше входження в picks потрапляє в результат, друге мовчки
  // відкидається (той самий ключ).
  const picks: VocabPick[] = [
    { word: "le chat", translation: "кіт (сцена А)" },
    { word: "chat", translation: "кіт (сцена Б)" },
  ];
  const { lines, addedCount } = mergeVocabIntoDialogue<Line>([], picks, emptyLine);
  assert(addedCount === 1, "merge: cross-scene duplicate picks collapse to one word");
  assert(lines[0].vocab.length === 1, "merge: only one vocab entry added for the duplicate key");
  assert(lines[0].vocab[0].translation === "кіт (сцена А)", "merge: first pick in the list wins");
}

{
  const { addedCount } = mergeVocabIntoDialogue<Line>([], [{ word: "   ", translation: "" }], emptyLine);
  assert(addedCount === 0, "merge: blank-word picks are ignored");
}

// --- preserveVocabOnlyLines -------------------------------------------------
{
  const prev: Line[] = [
    line({ text: "Bonjour" }),
    line({ vocabOnly: true, vocab: [{ id: "a", word: "chien", translation: "пес" }] }),
  ];
  const imported: Line[] = [line({ text: "Salut" }), line({ text: "Ça va ?" })];
  const result = preserveVocabOnlyLines(prev, imported);
  assert(result.length === 3, "preserve: vocabOnly line appended after the imported script lines");
  assert(result[0].text === "Salut" && result[1].text === "Ça va ?", "preserve: imported lines kept in order");
  assert(result[2].vocabOnly === true, "preserve: the vocabOnly line itself survives replacement");
  assert(result[2].vocab[0].word === "chien", "preserve: vocabOnly line's own words untouched");
}

{
  // Нема vocabOnly-рядка в prev — нічого зайвого не додається.
  const prev: Line[] = [line({ text: "Bonjour" })];
  const imported: Line[] = [line({ text: "Salut" })];
  const result = preserveVocabOnlyLines(prev, imported);
  assert(result.length === 1 && result[0] === imported[0], "preserve: no-op when prev has no vocabOnly line");
}

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll vocab-picker checks passed.");
}
