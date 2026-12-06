// Немає тестового фреймворку в проєкті — той самий принцип, що
// word-training-session.test.ts. Запуск вручну:
// npx tsx src/lib/cabinet/train5-session.test.ts
import {
  buildTrain5SaveResults,
  buildTrain5Session,
  dedupeMistakeCandidates,
  hasUsableHint,
  isTrain5Eligible,
  maskWordInSentence,
  selectAddableMistakeWords,
  selectMistakeWords,
  selectSavedWords,
  TRAIN5_MAX_PER_TASK_PRIMARY,
  type Train5MistakeWordCandidate,
  type Train5Word,
} from "./train5-session";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL ${label}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

function seededRng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

const ALPHA = "abcdefghijklmnopqrstuvwxyz";
// 4-літерне слово "mot"+літера — завжди 4-14 літер (unscramble/
// lettersMissing eligible), без пробілу/апострофа/дефіса, унікальне для
// i<26 (достатньо для будь-якого тестового сценарію нижче).
function wordAt(i: number): string {
  return "mot" + ALPHA[i % 26];
}

// errAt — ОКРЕМИЙ префікс (не "mot"+i%26, щоб жодна комбінація i/j не
// давала той самий рядок, що wordAt(j) при i%26===j%26 — саме так
// колись випадково зіткнулись "mota"(weak i=0) і те, що мало бути
// "mistake"-словом на offset 1000, бо 1000%26===0%26) — mistakeWord
// нижче завжди errAt, НІКОЛИ не збігається з wordAt навмисно.
function errAt(i: number): string {
  return "err" + ALPHA[i % 26];
}

// weakWord — завжди з перекладом+контекстом (eligible для БУДЬ-ЯКОГО з
// 5 train5-типів, лише коли пул достатньо великий для 3 дистракторів
// choice/reverseChoice).
// tier:1 за замовчуванням (слабке, той самий сенс, що "weakWord" до
// задачі "richer saved source") — overrides може підмінити на tier:2/3
// (нові тести tier-порядку нижче, через weakWord(i, {tier: 2, ...})).
function weakWord(i: number, overrides: Partial<Train5Word> = {}): Train5Word {
  const w = wordAt(i);
  return {
    key: w,
    fr: w,
    translation: `word${i}`,
    pos: "nom",
    contextFr: `J'aime ${w} beaucoup.`,
    savedWordId: `sw${i}`,
    source: "saved",
    tier: 1,
    lastTrainedAt: null,
    ...overrides,
  };
}

function mistakeWord(
  taskId: string,
  i: number,
  overrides: Partial<Train5MistakeWordCandidate> = {}
): Train5MistakeWordCandidate {
  const w = errAt(i);
  return {
    key: w,
    fr: w,
    translation: `errword${i}`,
    pos: "nom",
    contextFr: `Il regarde ${w} chaque jour.`,
    savedWordId: null,
    source: "mistake",
    tier: null,
    lastTrainedAt: null,
    taskId,
    ...overrides,
  };
}

function weakWords(n: number): Train5Word[] {
  return Array.from({ length: n }, (_, i) => weakWord(i));
}

function mistakeWords(spec: { taskId: string; count: number }[]): Train5MistakeWordCandidate[] {
  const out: Train5MistakeWordCandidate[] = [];
  let i = 0;
  for (const { taskId, count } of spec) {
    for (let k = 0; k < count; k++) out.push(mistakeWord(taskId, i++));
  }
  return out;
}

function countBySource(questions: { word: Train5Word }[]): { saved: number; mistake: number } {
  return {
    saved: questions.filter((q) => q.word.source === "saved").length,
    mistake: questions.filter((q) => q.word.source === "mistake").length,
  };
}

function maxRun(questions: { question: { type: string } }[]): number {
  let best = 0;
  let run = 0;
  let lastType: string | null = null;
  for (const q of questions) {
    if (q.question.type === lastType) run++;
    else {
      lastType = q.question.type;
      run = 1;
    }
    best = Math.max(best, run);
  }
  return best;
}

// --- isTrain5Eligible ----------------------------------------------------
// Поріг піднятий з 1 до 3 (задача "train5: missing translation hint
// fallback", п.3) — counts тепер рахують лише usable-слова, тож менше
// 3 придатних лишає той самий порожній екран, що й 0/0 (сесія з 1-2
// словами виглядала б як недоробка).
assert(!isTrain5Eligible(0, 0), "isTrain5Eligible: 0/0 is not eligible");
assert(!isTrain5Eligible(1, 0), "isTrain5Eligible: 1 usable word total is NOT eligible (below the 3 floor)");
assert(!isTrain5Eligible(0, 2), "isTrain5Eligible: 2 usable words total is NOT eligible (below the 3 floor)");
assert(!isTrain5Eligible(1, 1), "isTrain5Eligible: 1+1=2 usable words total is NOT eligible (below the 3 floor)");
assert(isTrain5Eligible(3, 0), "isTrain5Eligible: 3 usable saved words is eligible");
assert(isTrain5Eligible(0, 3), "isTrain5Eligible: 3 usable mistake words is eligible");
assert(isTrain5Eligible(1, 2), "isTrain5Eligible: 1+2=3 usable words total is eligible");

// --- buildTrain5Session: quota table -----------------------------------
{
  const r = buildTrain5Session([], [], seededRng(1));
  assert(r.questions.length === 0, "0/0: empty plan");
  assert(r.wordCount === 0, "0/0: wordCount zero");
}
{
  const r = buildTrain5Session(weakWords(3), [], seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 3 && counts.mistake === 0, "3 weak/0 mistakes: 3+0");
  assert(r.questions.length === 3, "3 weak/0 mistakes: total 3, no padding");
}
{
  const r = buildTrain5Session([], mistakeWords([{ taskId: "t1", count: 12 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 0 && counts.mistake === 10, "0 weak/12 mistakes: capped at 10");
  assert(r.questions.length === 10, "0 weak/12 mistakes: total capped at 10");
}
{
  const r = buildTrain5Session(weakWords(8), mistakeWords([{ taskId: "t1", count: 8 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 5 && counts.mistake === 5, "8 weak/8 mistakes: 5+5");
}
{
  const r = buildTrain5Session(weakWords(2), mistakeWords([{ taskId: "t1", count: 20 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 2 && counts.mistake === 8, "2 weak/20 mistakes: 2+8");
}
{
  const r = buildTrain5Session(weakWords(20), mistakeWords([{ taskId: "t1", count: 1 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 9 && counts.mistake === 1, "20 weak/1 mistake: 9+1");
}
{
  const r = buildTrain5Session(weakWords(4), mistakeWords([{ taskId: "t1", count: 4 }]), seededRng(1));
  const counts = countBySource(r.questions);
  assert(counts.saved === 4 && counts.mistake === 4, "4 weak/4 mistakes: 4+4");
  assert(r.questions.length === 8, "4 weak/4 mistakes: total 8, no padding");
}

// --- selectMistakeWords: max-2-per-task first pass ----------------------
{
  const candidates = mistakeWords([
    { taskId: "A", count: 1 },
    { taskId: "B", count: 1 },
    { taskId: "C", count: 6 },
  ]);
  const selected = selectMistakeWords(candidates, 5, seededRng(7));
  const byTask = new Map<string, number>();
  for (const c of selected) byTask.set(c.taskId, (byTask.get(c.taskId) ?? 0) + 1);
  assert(selected.length === 5, "max-2-per-task: selects full quota (5)");
  assert((byTask.get("A") ?? 0) <= TRAIN5_MAX_PER_TASK_PRIMARY, "max-2-per-task: A within first-pass cap");
  assert((byTask.get("B") ?? 0) <= TRAIN5_MAX_PER_TASK_PRIMARY, "max-2-per-task: B within first-pass cap");
  assert((byTask.get("C") ?? 0) > TRAIN5_MAX_PER_TASK_PRIMARY, "max-2-per-task: C exceeds 2 via second-pass top-up");
}

// --- dedupeMistakeCandidates: no duplicates between sources -------------
{
  // Те саме слово (той самий key) і слабке, і mistake — mistake-версія
  // відкидається, не з'являється в сесії ДРУГИЙ раз.
  const shared = wordAt(0);
  const weak = [weakWord(0)]; // key === shared
  const mistakeShared: Train5MistakeWordCandidate = {
    key: shared,
    fr: shared,
    translation: "dup",
    pos: "nom",
    contextFr: null,
    savedWordId: null,
    source: "mistake",
    tier: null,
    lastTrainedAt: null,
    taskId: "tDup",
  };
  const mistakeOther = mistakeWord("tOther", 1);
  const deduped = dedupeMistakeCandidates(weak, [mistakeShared, mistakeOther]);
  assert(deduped.length === 1 && deduped[0].key === mistakeOther.key, "dedupeMistakeCandidates: drops the mistake candidate sharing a key with a weak word");

  const r = buildTrain5Session(weak, [mistakeShared, mistakeOther], seededRng(1));
  const keys = r.questions.map((q) => q.word.key);
  assert(new Set(keys).size === keys.length, "buildTrain5Session: no word key appears twice in the final session");
  assert(r.questions.length === 2, "buildTrain5Session: deduped mistake candidate still leaves room for the other one (1 weak + 1 mistake)");
}

// --- interleave/declump: no more than 2 consecutive same type ----------
{
  const r = buildTrain5Session(weakWords(10), [], seededRng(3));
  assert(maxRun(r.questions) <= 2, "declump: never more than 2 of the same question type in a row (10 weak words, all 5 types eligible)");
}

// --- type balancing: with enough eligible words, several types appear --
{
  const r = buildTrain5Session(weakWords(10), [], seededRng(5));
  const types = new Set(r.questions.map((q) => q.question.type));
  assert(types.size > 1, "type balancing: more than one question type appears across a fully-eligible 10-word session");
}

// --- задача-фікс "type distribution balance" ---------------------------

// Мультислівна фраза З перекладом, БЕЗ контексту — eligible лише для
// choice/reverseChoice (не unscramble/lettersMissing — "single word"
// правило, не gap — немає contextFr). Той самий зразок, що FACTS задачі
// описують як "18 multi-word phrases with translation, only choice/
// reverseChoice/gap possible" — тут без контексту, тож gap теж
// ineligible, лишаючи рівно 2 вузькі типи.
function phraseWord(i: number, overrides: Partial<Train5Word> = {}): Train5Word {
  const w = errAt(i) + " deux";
  return {
    key: w,
    fr: w,
    translation: `phrase${i}`,
    pos: "nom",
    contextFr: null,
    savedWordId: `sp${i}`,
    source: "saved",
    tier: 1,
    lastTrainedAt: null,
    ...overrides,
  };
}

function typeCounts(questions: { question: { type: string } }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const q of questions) out[q.question.type] = (out[q.question.type] ?? 0) + 1;
  return out;
}

// Повністю eligible 10-слівна сесія — рівно 2 на кожен з 5 train5-типів,
// для БУДЬ-ЯКОГО seed (не лише "кілька типів", а точний баланс:
// targetPerType = ceil(10/5) = 2 — задача, п.3-б/в).
{
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const r = buildTrain5Session(weakWords(10), [], seededRng(seed));
    const counts = typeCounts(r.questions);
    assert(
      counts.lettersMissing === 2 &&
        counts.unscramble === 2 &&
        counts.choice === 2 &&
        counts.reverseChoice === 2 &&
        counts.gap === 2,
      `type balancing: exactly 2/2/2/2/2 on a fully-eligible 10-word session, seed ${seed} (got ${JSON.stringify(counts)})`
    );
  }
}

// Вузькі слова (4 фрази, лише choice/reverseChoice eligible) серед 6
// широких (усі 5 типів eligible) — ФІКС гарантує: (а) кожна фраза таки
// отримує choice чи reverseChoice (ніколи не skip); (б) широкі слова НЕ
// тиснуться в choice/reverseChoice понад вузькі (вузькі опрацьовуються
// першими — задача, п.3-а), тож підсумковий баланс лишається рівно
// 2/2/2/2/2, а не "choice/reverseChoice по 4-5, решта по 1".
{
  for (const seed of [1, 2, 3, 4, 5]) {
    const words = [...Array.from({ length: 4 }, (_, i) => phraseWord(i)), ...Array.from({ length: 6 }, (_, i) => weakWord(i + 20))];
    const r = buildTrain5Session(words, [], seededRng(seed));
    assert(r.questions.length === 10, `narrow+wide: all 10 words produce a question, seed ${seed}`);
    const phraseTypes = r.questions.filter((q) => q.word.fr.includes(" ")).map((q) => q.question.type);
    assert(
      phraseTypes.length === 4 && phraseTypes.every((t) => t === "choice" || t === "reverseChoice"),
      `narrow+wide: every multi-word phrase is forced into choice/reverseChoice (its only eligible types), seed ${seed} (got ${JSON.stringify(phraseTypes)})`
    );
    const counts = typeCounts(r.questions);
    assert(
      counts.lettersMissing === 2 &&
        counts.unscramble === 2 &&
        counts.choice === 2 &&
        counts.reverseChoice === 2 &&
        counts.gap === 2,
      `narrow+wide: narrow words claim their forced types FIRST, final balance still 2/2/2/2/2, seed ${seed} (got ${JSON.stringify(counts)})`
    );
  }
}

// М'яка стеля (softCap, "не більше 3 з 10, коли є альтернатива") — 4
// вузькі (choice/reverseChoice-only) серед 6 широких слів: достатньо
// широких слів-альтернатив, тож жоден тип не перевищує 3, навіть якщо
// випадково міг би (широкі слова уступають тип, щойно він упирається в
// стелю, бо для НИХ завжди лишається інший eligible тип).
{
  for (let seed = 1; seed <= 40; seed++) {
    const words = [...Array.from({ length: 4 }, (_, i) => phraseWord(i)), ...Array.from({ length: 6 }, (_, i) => weakWord(i + 40))];
    const r = buildTrain5Session(words, [], seededRng(seed));
    const counts = typeCounts(r.questions);
    const max = Math.max(...Object.values(counts));
    assert(max <= 3, `softCap: no type exceeds 3 of 10 when alternatives exist, seed ${seed} (got ${JSON.stringify(counts)})`);
  }
}

// Детермінізм нового алгоритму — той самий seed, той самий змішаний
// вузько/широкий набір дає байтово ідентичний план.
{
  const words = [...Array.from({ length: 4 }, (_, i) => phraseWord(i)), ...Array.from({ length: 6 }, (_, i) => weakWord(i + 60))];
  const r1 = buildTrain5Session(words, [], seededRng(77));
  const r2 = buildTrain5Session(words, [], seededRng(77));
  assert(JSON.stringify(r1) === JSON.stringify(r2), "type balancing determinism: same seed, narrow+wide mix, identical plan");
}

// --- задача "richer saved source": tiered saved candidates --------------

// newWord (tier 2, "ніколи не тренувались") і staleWord (tier 3, "решта,
// тренувались, не слабкі") — той самий принцип, що weakWord (tier 1),
// лише інший tier/lastTrainedAt.
function newWord(i: number): Train5Word {
  return weakWord(i, { tier: 2 });
}
function staleWord(i: number, lastTrainedAt: string): Train5Word {
  return weakWord(i, { tier: 3, lastTrainedAt });
}

// (a) 1 weak + 30 new + 20 stale + 7 mistake -> 5 saved у тір-порядку
// (1 weak, 4 new — tier 2 іде одразу після tier 1, tier 3 не торкнутий,
// бо квота вичерпалась на tier 2) + 5 mistake.
{
  const saved: Train5Word[] = [
    weakWord(0, { tier: 1 }),
    ...Array.from({ length: 30 }, (_, i) => newWord(i + 1)),
    ...Array.from({ length: 20 }, (_, i) => staleWord(i + 31, `2024-01-${String((i % 28) + 1).padStart(2, "0")}`)),
  ];
  const mistakes = mistakeWords(Array.from({ length: 7 }, (_, i) => ({ taskId: `t${i}`, count: 1 })));
  const r = buildTrain5Session(saved, mistakes, seededRng(1));
  const savedChosen = r.questions.filter((q) => q.word.source === "saved");
  const mistakeChosen = r.questions.filter((q) => q.word.source === "mistake");
  assert(savedChosen.length === 5 && mistakeChosen.length === 5, `tiered: 1 weak+30 new+20 stale+7 mistake gives 5 saved + 5 mistake (got saved=${savedChosen.length}, mistake=${mistakeChosen.length})`);
  const tiers = savedChosen.map((q) => q.word.tier).sort();
  assert(JSON.stringify(tiers) === JSON.stringify([1, 2, 2, 2, 2]), `tiered: 5 saved words are 1 weak + 4 new, tier 3 untouched (got tiers ${JSON.stringify(tiers)})`);
}

// (b) no weak, no new -> saved words come from tier 3, oldest (smallest
// lastTrainedAt) first.
{
  const saved: Train5Word[] = [
    staleWord(0, "2024-06-01"),
    staleWord(1, "2024-01-01"), // найдавніше — має бути першим
    staleWord(2, "2024-03-01"),
  ];
  const r = buildTrain5Session(saved, [], seededRng(2));
  const savedChosen = r.questions.filter((q) => q.word.source === "saved");
  assert(savedChosen.length === 3, "tiered: no weak/new, all 3 stale words produce a question");
  const chosenWord = selectSavedWords(saved, 1, seededRng(2))[0];
  assert(chosenWord.key === wordAt(1), `tiered: tier 3 oldest (lastTrainedAt) picked first (got ${chosenWord.key}, expected ${wordAt(1)})`);
}

// (c) saved source empty -> 10 from mistakes, as before (не зламано
// задачею "richer saved source").
{
  const mistakes = mistakeWords([{ taskId: "t1", count: 12 }]);
  const r = buildTrain5Session([], mistakes, seededRng(3));
  const counts = countBySource(r.questions);
  assert(counts.saved === 0 && counts.mistake === 10, "tiered: empty saved source still gives 10 from mistakes");
}

// (d) mistake source empty -> 10 from saved, у тір-порядку (tier 1 full,
// потім tier 2, потім tier 3 лише якщо потрібно).
{
  const saved: Train5Word[] = [
    ...Array.from({ length: 2 }, (_, i) => weakWord(i, { tier: 1 })),
    ...Array.from({ length: 3 }, (_, i) => newWord(i + 2)),
    ...Array.from({ length: 10 }, (_, i) => staleWord(i + 5, `2024-0${(i % 9) + 1}-01`)),
  ];
  const r = buildTrain5Session(saved, [], seededRng(4));
  assert(r.questions.length === 10, "tiered: empty mistake source still gives 10 from saved");
  const tiers = r.questions.map((q) => q.word.tier).sort();
  assert(JSON.stringify(tiers) === JSON.stringify([1, 1, 2, 2, 2, 3, 3, 3, 3, 3]), `tiered: 2 weak + 3 new + 5 stale (quota 10 drains tier 1 and 2 fully, tops up from tier 3), got ${JSON.stringify(tiers)}`);
}

// (e) determinism — same seed, mixed tiers, identical plan.
{
  const saved: Train5Word[] = [
    weakWord(0, { tier: 1 }),
    ...Array.from({ length: 5 }, (_, i) => newWord(i + 1)),
    ...Array.from({ length: 5 }, (_, i) => staleWord(i + 6, `2024-0${(i % 9) + 1}-01`)),
  ];
  const mistakes = mistakeWords([{ taskId: "t1", count: 5 }]);
  const r1 = buildTrain5Session(saved, mistakes, seededRng(99));
  const r2 = buildTrain5Session(saved, mistakes, seededRng(99));
  assert(JSON.stringify(r1) === JSON.stringify(r2), "tiered: determinism — same seed, mixed-tier saved pool, identical plan");
}

// (f) dedupe between sources — a mistake word sharing a key with a tier
// 2/3 saved candidate (not just tier 1/weak) is still dropped, keeping
// its mistake-sourced info only when it is NOT a dup (existing word
// never appears twice).
{
  const staleShared = staleWord(0, "2024-01-01"); // key === wordAt(0)
  const mistakeDup: Train5MistakeWordCandidate = { ...mistakeWord("tDup", 50), key: wordAt(0), fr: wordAt(0) };
  const mistakeOther = mistakeWord("tOther", 51);
  const deduped = dedupeMistakeCandidates([staleShared], [mistakeDup, mistakeOther]);
  assert(deduped.length === 1 && deduped[0].key === mistakeOther.key, "tiered dedupe: mistake candidate sharing a key with a tier-3 saved word is dropped");

  const r = buildTrain5Session([staleShared], [mistakeDup, mistakeOther], seededRng(5));
  const keys = r.questions.map((q) => q.word.key);
  assert(new Set(keys).size === keys.length, "tiered dedupe: no word key appears twice in the final session (tier 3 saved word vs. mistake dup)");
}

// --- words without translation: still eligible via unscramble/lettersMissing/gap, never choice/reverseChoice ---
{
  const noTranslation: Train5Word[] = [
    weakWord(0, { translation: null }),
    weakWord(1, { translation: null }),
    weakWord(2, { translation: null }),
  ];
  const r = buildTrain5Session(noTranslation, [], seededRng(9));
  assert(r.questions.length === 3, "no translation: all 3 words still produce a question (unscramble/lettersMissing/gap all work without translation)");
  assert(
    r.questions.every((q) => q.question.type !== "choice" && q.question.type !== "reverseChoice"),
    "no translation: never assigned to choice/reverseChoice (both require a translation)"
  );
}

// --- words without context: still eligible via unscramble/lettersMissing/choice/reverseChoice, never gap ---
{
  const noContext: Train5Word[] = [
    weakWord(0, { contextFr: null }),
    weakWord(1, { contextFr: null }),
    weakWord(2, { contextFr: null }),
  ];
  const r = buildTrain5Session(noContext, [], seededRng(13));
  assert(r.questions.length === 3, "no context: all 3 words still produce a question (unscramble/lettersMissing/choice/reverseChoice all work without context)");
  assert(
    r.questions.every((q) => q.question.type !== "gap"),
    "no context: never assigned to gap (requires contextFr containing the word)"
  );
}

// --- задача "train5: missing translation hint fallback" ------------------

// maskWordInSentence — точний (не stem) токен-збіг, case+діакритика-
// нечутливо, артикль на слові знятий перед пошуком.
assert(
  maskWordInSentence("J'aime capitale beaucoup.", "capitale") === "J'aime … beaucoup.",
  "maskWordInSentence: exact token match masked with an ellipsis"
);
assert(
  maskWordInSentence("J'aime Capitale beaucoup.", "capitale") === "J'aime … beaucoup.",
  "maskWordInSentence: case-insensitive"
);
assert(
  maskWordInSentence("J'aime Cápitale beaucoup.", "capitale") === "J'aime … beaucoup.",
  "maskWordInSentence: accent-insensitive"
);
assert(
  maskWordInSentence("La capitale de la France.", "la capitale") === "La … de la France.",
  "maskWordInSentence: leading article on the WORD is stripped before matching (la capitale -> capitale token in the sentence)"
);
assert(
  maskWordInSentence("Il visite une capitaleville lointaine.", "capitale") === null,
  "maskWordInSentence: a stem-only match (capitaleville starts with capitale) is NOT usable — exact token required"
);
assert(
  maskWordInSentence("Aucun mot ne correspond ici.", "capitale") === null,
  "maskWordInSentence: no match at all -> null (never show the sentence unmasked)"
);

// hasUsableHint — переклад ПЕРШИЙ пріоритет; masked-context — лише
// коли перекладу взагалі немає; жодного з двох — слово непридатне.
assert(hasUsableHint(weakWord(0, { translation: "word0" })) === true, "hasUsableHint: real translation -> usable");
assert(
  hasUsableHint(weakWord(0, { translation: null, contextFr: "J'aime mota beaucoup." })) === true,
  "hasUsableHint: no translation but exact masked-context match -> usable"
);
assert(
  hasUsableHint(weakWord(0, { translation: null, contextFr: null })) === false,
  "hasUsableHint: no translation and no context at all -> NOT usable"
);
assert(
  hasUsableHint(weakWord(0, { translation: "   ", contextFr: null })) === false,
  "hasUsableHint: blank translation (whitespace only) and no context -> NOT usable"
);
assert(
  hasUsableHint(weakWord(0, { translation: null, contextFr: "Une phrase sans rapport." })) === false,
  "hasUsableHint: no translation and context that does not contain the word -> NOT usable"
);

// buildTrain5Session: a word with neither translation nor usable masked
// context is excluded ENTIRELY from the session (not just hint-less) —
// the remaining usable words still produce questions, and skipping it
// does not blow up the pipeline.
{
  const words: Train5Word[] = [
    weakWord(0, { translation: "word0" }),
    weakWord(1, { translation: "word1" }),
    weakWord(2, { translation: null, contextFr: null }), // no hint at all -> excluded
  ];
  const r = buildTrain5Session(words, [], seededRng(21));
  assert(r.questions.length === 2, "no hint at all: the hint-less word is excluded, only the 2 usable words produce questions");
  assert(
    r.questions.every((q) => q.word.key !== wordAt(2)),
    "no hint at all: the excluded word's key never appears in the session"
  );
}

// Session size shrinks when fewer words are usable overall (не 10, бо
// лише 4 з 6 кандидатів придатні) — той самий принцип, що "session size
// with fewer usable words" (задача, п.5).
{
  const words: Train5Word[] = [
    weakWord(0, { translation: "word0" }),
    weakWord(1, { translation: "word1" }),
    weakWord(2, { translation: "word2" }),
    weakWord(3, { translation: "word3" }),
    weakWord(4, { translation: null, contextFr: null }),
    weakWord(5, { translation: null, contextFr: null }),
  ];
  const r = buildTrain5Session(words, [], seededRng(22));
  assert(r.questions.length === 4, "session size with fewer usable words: only the 4 usable candidates produce questions, not 6");
}

// --- determinism ---------------------------------------------------------
{
  const w = weakWords(8);
  const m = mistakeWords([
    { taskId: "t1", count: 4 },
    { taskId: "t2", count: 4 },
  ]);
  const r1 = buildTrain5Session(w, m, seededRng(42));
  const r2 = buildTrain5Session(w, m, seededRng(42));
  assert(JSON.stringify(r1) === JSON.stringify(r2), "determinism: same seed gives identical plan");
}

// --- selectAddableMistakeWords (крок 4: "Додати до словника") ----------
{
  const savedAlready: Train5Word = { ...weakWord(0), source: "mistake", savedWordId: "sw-already" };
  const noTranslation: Train5Word = mistakeWord("t1", 1, { translation: null });
  const blankTranslation: Train5Word = mistakeWord("t1", 2, { translation: "   " });
  const addable1 = mistakeWord("t1", 3);
  const addable1Dup = mistakeWord("t2", 3); // той самий key (errAt(3)), інша задача
  const addable2 = mistakeWord("t1", 4);

  const result = selectAddableMistakeWords([
    savedAlready,
    noTranslation,
    blankTranslation,
    addable1,
    addable1Dup,
    addable2,
  ]);
  const keys = result.map((w) => w.key);
  assert(!keys.includes(savedAlready.key), "selectAddableMistakeWords: excludes a word that already has savedWordId");
  assert(!keys.includes(noTranslation.key), "selectAddableMistakeWords: excludes a word with no translation");
  assert(!keys.includes(blankTranslation.key), "selectAddableMistakeWords: excludes a word with a blank translation");
  assert(keys.includes(addable1.key) && keys.includes(addable2.key), "selectAddableMistakeWords: includes mistake words with a translation and no savedWordId");
  assert(
    result.filter((w) => w.key === addable1.key).length === 1,
    "selectAddableMistakeWords: dedupes by key even across different tasks"
  );
  assert(
    result.find((w) => w.key === addable1.key)!.translation === addable1.translation!.trim(),
    "selectAddableMistakeWords: translation is trimmed"
  );

  assert(selectAddableMistakeWords([]).length === 0, "selectAddableMistakeWords: empty input -> empty output");
  assert(
    selectAddableMistakeWords([weakWord(5)]).length === 0,
    "selectAddableMistakeWords: a saved (non-mistake) word is never offered"
  );
}

// --- buildTrain5SaveResults (крок 4-фікс "SAVE FAILS") ------------------
{
  const saved1: Train5Word = weakWord(10);
  const saved2: Train5Word = weakWord(11);
  const mistakeNoSave: Train5Word = { ...mistakeWord("t1", 20), savedWordId: null };
  const mistakeMatched: Train5Word = { ...mistakeWord("t1", 21), savedWordId: "saved-mistake-id" };

  const out = buildTrain5SaveResults([
    { word: saved1, correct: true },
    { word: mistakeNoSave, correct: false },
    { word: saved2, correct: false },
    { word: mistakeMatched, correct: true },
  ]);
  assert(out.length === 3, "buildTrain5SaveResults: drops the mistake word with no savedWordId, keeps the rest");
  assert(
    out.every((r) => r.savedWordId !== null && r.savedWordId !== ""),
    "buildTrain5SaveResults: every entry has a real, non-empty savedWordId"
  );
  assert(
    out.find((r) => r.savedWordId === saved1.savedWordId)!.correct === true &&
      out.find((r) => r.savedWordId === saved2.savedWordId)!.correct === false &&
      out.find((r) => r.savedWordId === mistakeMatched.savedWordId)!.correct === true,
    "buildTrain5SaveResults: correctness is preserved per word"
  );

  assert(buildTrain5SaveResults([]).length === 0, "buildTrain5SaveResults: empty input -> empty output");
  assert(
    buildTrain5SaveResults([{ word: mistakeNoSave, correct: true }]).length === 0,
    "buildTrain5SaveResults: all-mistake-no-save input -> empty output (caller must then skip the server call entirely)"
  );

  // Дедуп за savedWordId (keep-first) — те саме слово "двічі" в одній
  // сесії (той самий saved_word_id, навіть якщо кореспондує різним
  // Train5Word-об'єктам/типам питань) не повинно потрапити в payload
  // двічі: другий запис зіпсував би весь upsert-батч на сервері.
  const sameSavedWordTwiceFirstWrong = { ...saved1 };
  const sameSavedWordTwiceSecondRight: Train5Word = { ...saved1 }; // той самий savedWordId
  const dedupOut = buildTrain5SaveResults([
    { word: sameSavedWordTwiceFirstWrong, correct: false },
    { word: sameSavedWordTwiceSecondRight, correct: true },
  ]);
  assert(dedupOut.length === 1, "buildTrain5SaveResults: dedupes by savedWordId even across two different question entries");
  assert(dedupOut[0].correct === false, "buildTrain5SaveResults: keep-first on a savedWordId duplicate");
}

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll train5-session checks passed.");
}
