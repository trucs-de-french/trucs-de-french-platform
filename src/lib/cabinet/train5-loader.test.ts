// Немає тестового фреймворку в проєкті — той самий принцип, що
// train5-session.test.ts/word-training-session.test.ts. Тестується лише
// resolveMistakeWordEnrichment — ЄДИНА чиста (без Supabase) частина
// train5-loader.ts, саме та, що визначає порядок пошуку перекладу
// (задача, п.A.4): синтетичні фікстури замість реальних запитів.
// Запуск вручну:
// npx tsx src/lib/cabinet/train5-loader.test.ts
import { resolveMistakeWordEnrichment, type MistakeWordEnrichmentInput } from "./train5-loader";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL ${label}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

function baseInput(overrides: Partial<MistakeWordEnrichmentInput> = {}): MistakeWordEnrichmentInput {
  return {
    configWord: { word: "établissement", hintType: "definition", hintText: "" },
    matchedTranslation: null,
    matchedPos: null,
    matchedContextFr: null,
    matchedSavedWordId: null,
    sceneVocabTranslation: null,
    ...overrides,
  };
}

// (a) збіг у словнику студента — найвищий приорітет, навіть коли вокабуляр
// сцени і hintText теж доступні.
{
  const r = resolveMistakeWordEnrichment(
    baseInput({
      matchedTranslation: "заклад (зі словника)",
      matchedSavedWordId: "sw-1",
      sceneVocabTranslation: "заклад (зі сцени)",
      configWord: { word: "établissement", hintType: "definition", hintText: "заклад (з hint)" },
    })
  );
  assert(r.translation === "заклад (зі словника)", "saved-word match wins over scene vocab and hint");
  assert(r.translationSource === "saved", "translationSource === saved");
  assert(r.savedWordId === "sw-1", "savedWordId carried through from matched");
}

// (b) немає збігу в словнику — вокабуляр сцени, якій належить задача.
{
  const r = resolveMistakeWordEnrichment(
    baseInput({
      sceneVocabTranslation: "заклад (зі сцени)",
      configWord: { word: "établissement", hintType: "definition", hintText: "заклад (з hint)" },
    })
  );
  assert(r.translation === "заклад (зі сцени)", "scene vocab used when no saved-word match");
  assert(r.translationSource === "sceneVocab", "translationSource === sceneVocab");
  assert(r.savedWordId === null, "savedWordId stays null when no match");
}

// (c) немає ні словника, ні вокабуляру сцени — hintText, лише коли
// hintType === "definition".
{
  const r = resolveMistakeWordEnrichment(
    baseInput({ configWord: { word: "établissement", hintType: "definition", hintText: "заклад (з hint)" } })
  );
  assert(r.translation === "заклад (з hint)", "hintText (definition) used as last resort");
  assert(r.translationSource === "hint", "translationSource === hint");
}

// hintType === "sentence" — hintText НІКОЛИ не стає перекладом, лише
// contextFr (жоден переклад не знайдено — усі три джерела відсутні).
{
  const r = resolveMistakeWordEnrichment(
    baseInput({ configWord: { word: "établissement", hintType: "sentence", hintText: "Il travaille dans un grand établissement." } })
  );
  assert(r.translation === null, "sentence hintText never used as translation");
  assert(r.translationSource === "none", "translationSource === none when nothing matches");
  assert(r.contextFr === "Il travaille dans un grand établissement.", "sentence hintText used as contextFr");
}

// contextFr: збіг у словнику (matchedContextFr) переважає над
// config-реченням, коли обидва є.
{
  const r = resolveMistakeWordEnrichment(
    baseInput({
      matchedContextFr: "Контекст зі словника.",
      configWord: { word: "établissement", hintType: "sentence", hintText: "Контекст з hint." },
    })
  );
  assert(r.contextFr === "Контекст зі словника.", "matched contextFr wins over config sentence hint");
}

// pos — завжди лише від збігу в словнику (сценарій без enrichment з боку
// вокабуляру сцени/hintText, бо VocabItem/hintText не несуть pos).
{
  const r = resolveMistakeWordEnrichment(baseInput({ matchedPos: "nom" }));
  assert(r.pos === "nom", "pos carried through from matched saved word only");
}

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll train5-loader tests passed");
}
