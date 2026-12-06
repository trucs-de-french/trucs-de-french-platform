// Немає тестового фреймворку в проєкті — той самий принцип, що
// train5-session.test.ts/word-training-session.test.ts. Тестується лише
// чисті (без Supabase) частини train5-loader.ts: resolveMistakeWordEnrichment
// (порядок пошуку перекладу, задача, п.A.4) і matchFoldKey/stripTrailing-
// Punctuation/foldAccents (нечіткий матчинг, задача "train5: missing
// translation hint fallback", п.1) — синтетичні фікстури замість реальних
// запитів. Запуск вручну:
// npx tsx src/lib/cabinet/train5-loader.test.ts
import {
  foldAccents,
  matchFoldKey,
  resolveMistakeWordEnrichment,
  stripTrailingPunctuation,
  type MistakeWordEnrichmentInput,
} from "./train5-loader";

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

// --- matchFoldKey (задача "train5: missing translation hint fallback", п.1/5) ---

// Article-stripped match — "la capitale" (так, як студентка/вчителька
// могла зберегти в словнику) і "capitale" (так, як воно трапляється
// голим у config.words mistake-слова) мають давати ТОЙ САМИЙ ключ.
assert(matchFoldKey("la capitale") === matchFoldKey("capitale"), "matchFoldKey: leading article stripped (la capitale == capitale)");

// Accent-folded match — "ecole" (без діакритики, напр. OCR/ручний ввід
// без accents) і "école" (правильна форма) мають давати той самий ключ.
assert(matchFoldKey("ecole") === matchFoldKey("école"), "matchFoldKey: accent-folded match (ecole == école)");

// Trailing punctuation — "capitale." (крапка в кінці) і "capitale" дають
// той самий ключ.
assert(matchFoldKey("capitale.") === matchFoldKey("capitale"), "matchFoldKey: trailing period stripped before matching");
assert(matchFoldKey("capitale,") === matchFoldKey("capitale"), "matchFoldKey: trailing comma stripped before matching");

// Case-insensitive (успадковано від computeWordKey, той самий принцип,
// що й byKey-точний пошук — matchFoldKey не повинен бути СТРОГІШИМ).
assert(matchFoldKey("Capitale") === matchFoldKey("capitale"), "matchFoldKey: case-insensitive");

// stripTrailingPunctuation/foldAccents — прямі перевірки будівельних
// блоків matchFoldKey вище (не лише композиції).
assert(stripTrailingPunctuation("capitale.") === "capitale", "stripTrailingPunctuation: strips a single trailing period");
assert(stripTrailingPunctuation("capitale") === "capitale", "stripTrailingPunctuation: no-op when nothing to strip");
assert(foldAccents("école") === "ecole", "foldAccents: strips diacritics (é -> e)");

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll train5-loader tests passed");
}
