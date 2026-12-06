// Симуляція розподілу типів питань у "Тренування 5 хв" (задача "fix
// choice/reverseChoice domination") — НЕ частина застосунку (ніде не
// імпортується), лише dev-скрипт для вимірювання before/after. Запуск
// вручну:
// npx tsx src/lib/cabinet/train5-distribution.sim.ts
//
// ФАКТИ реального студента (задача, прочитано READ-ONLY з продакшн-даних
// власником, тут лише відтворені як синтетичний генератор): 62 збережені
// слова; 50 мають переклад (~80%); 44 мають контекст-речення (~71%); 38 —
// просте слово 4-14 літер (~61%); 32 — і переклад, і проста форма
// одночасно; 18 — мультислівна фраза З перекладом (лише choice/
// reverseChoice і, за наявності контексту, gap); 12 без перекладу; 1
// "слабке" слово; 26 ніколи не тренувались. Типова сесія (10 слів) —
// здебільшого зі mistake-джерела (letter_gaps/letter_rearrangement: прості
// слова, часто без перекладу, контекст лише коли hintType === "sentence").
import { buildSession, type QuestionType, type SessionWord } from "./word-training-session";
import { buildTrain5Session, TRAIN5_QUESTION_TYPES, type Train5MistakeWordCandidate, type Train5Word } from "./train5-session";

function seededRng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

// Мультислівна фраза — перше "слово" фрази ≥4 літер і буквально
// повторюється в контексті (окремим токеном), щоб findGapMatch справді
// знаходив стем-збіг, коли задача каже "with context, gap is possible"
// для фраз. Без контексту фраза лишається eligible лише для choice/
// reverseChoice (задача, FACTS).
function makeWord(
  i: number,
  kind: "weak" | "mistake",
  rng: () => number,
  p: { translation: number; context: number; singleWord: number }
): SessionWord {
  const hasTranslation = rng() < p.translation;
  const hasContext = rng() < p.context;
  // mistake-слова завжди прості (letter_gaps/letter_rearrangement
  // оперують одним словом, задача FACTS) — лише "weak" слова кидають
  // монетку singleWord (мультислівні фрази можливі лише в saved-джерелі).
  const singleWord = kind === "mistake" ? true : rng() < p.singleWord;

  // Лише літери (без цифр) — findGapMatch токенізує за /[A-Za-z...]+/,
  // цифра розірвала б слово на два токени й зламала стем-збіг нижче.
  // Префікс залежить від kind ("mot"/"err") — weak і mistake слова з тим
  // самим i НІКОЛИ не збігаються рядком (той самий принцип, що wordAt/
  // errAt у train5-session.test.ts).
  const ALPHA = "abcdefghijklmnopqrstuvwxyz";
  const prefix = kind === "weak" ? "mot" : "err";
  const headWord = `${prefix}${ALPHA[i % 26]}${ALPHA[Math.floor(i / 26) % 26]}xyz`; // ≥4 літери, унікальне для i<676
  const word = singleWord ? headWord : `${headWord} deux`;
  const translation = hasTranslation ? `${kind}trad${i}` : null;
  const contextFr = hasContext
    ? singleWord
      ? `Il utilise ${headWord} chaque jour.`
      : `Il utilise ${headWord} deux fois.`
    : null;

  return {
    id: `${kind}-${i}`,
    word,
    translation,
    partOfSpeech: "nom",
    contextFr,
    contextUk: null,
  };
}

type Scenario = { name: string; build: (rng: () => number) => SessionWord[] };

const WEAK_P = { translation: 0.8, context: 0.7, singleWord: 0.61 };
const MISTAKE_P = { translation: 0.4, context: 0.5, singleWord: 1 };

const scenarios: Scenario[] = [
  {
    name: "3 weak + 7 mistake (типова сесія)",
    build: (rng) => [
      ...Array.from({ length: 3 }, (_, i) => makeWord(i, "weak", rng, WEAK_P)),
      ...Array.from({ length: 7 }, (_, i) => makeWord(i, "mistake", rng, MISTAKE_P)),
    ],
  },
  {
    name: "10 weak (лише словник)",
    build: (rng) => Array.from({ length: 10 }, (_, i) => makeWord(i, "weak", rng, WEAK_P)),
  },
  {
    name: "10 mistake (лише помилки)",
    build: (rng) => Array.from({ length: 10 }, (_, i) => makeWord(i, "mistake", rng, MISTAKE_P)),
  },
];

const TRIALS = 2000;

function runScenario(scenario: Scenario, baseSeed: number) {
  const totals: Record<QuestionType, number[]> = {
    cards: [],
    choice: [],
    unscramble: [],
    gap: [],
    lettersMissing: [],
    reverseChoice: [],
  };
  const zeroSessions: Record<QuestionType, number> = {
    cards: 0,
    choice: 0,
    unscramble: 0,
    gap: 0,
    lettersMissing: 0,
    reverseChoice: 0,
  };
  let totalQuestions = 0;
  let choicePlusReverseChoice = 0;

  for (let trial = 0; trial < TRIALS; trial++) {
    const rng = seededRng(baseSeed + trial * 7919);
    const words = scenario.build(rng);
    const pool = words; // той самий принцип, що train5-session.ts: пул = усі доступні слова обох джерел.
    const { questions } = buildSession(words, TRAIN5_QUESTION_TYPES, rng, pool);
    const counts: Record<QuestionType, number> = {
      cards: 0,
      choice: 0,
      unscramble: 0,
      gap: 0,
      lettersMissing: 0,
      reverseChoice: 0,
    };
    for (const q of questions) counts[q.type]++;
    for (const t of TRAIN5_QUESTION_TYPES) {
      totals[t].push(counts[t]);
      if (counts[t] === 0) zeroSessions[t]++;
    }
    totalQuestions += questions.length;
    choicePlusReverseChoice += counts.choice + counts.reverseChoice;
  }

  console.log(`\nScenario: ${scenario.name}`);
  console.log("type            avg   min   max   %zero-sessions");
  for (const t of TRAIN5_QUESTION_TYPES) {
    const arr = totals[t];
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const zeroPct = ((zeroSessions[t] / TRIALS) * 100).toFixed(1);
    console.log(`${t.padEnd(15)} ${avg.toFixed(2).padStart(5)} ${String(min).padStart(5)} ${String(max).padStart(5)}   ${zeroPct}%`);
  }
  const avgTotal = totalQuestions / TRIALS;
  const choiceSharePct = ((choicePlusReverseChoice / totalQuestions) * 100).toFixed(1);
  console.log(`avg questions/session: ${avgTotal.toFixed(2)}, choice+reverseChoice share: ${choiceSharePct}%`);
}

for (const scenario of scenarios) {
  runScenario(scenario, 1000);
}

// --- задача "richer saved source" — повний пайплайн (loader-тіри +
// buildTrain5Session), не лише buildSession — перевіряє, що багатший
// saved-джерело (1 слабке + пул "нових"/"залежаних" замість лише 1
// слабкого слова з усього словника) справді дає 5 saved + 5 mistake
// замість 1 saved + 9 mistake, і що розподіл ПИТАНЬ (не лише ДЖЕРЕЛ)
// лишається тим самим балансом, що фікс 362959e вже дає. ------------
function makeTrain5Word(
  i: number,
  tier: 1 | 2 | 3,
  rng: () => number,
  p: { translation: number; context: number; singleWord: number },
  lastTrainedAt: string | null
): Train5Word {
  const hasTranslation = rng() < p.translation;
  const hasContext = rng() < p.context;
  const singleWord = rng() < p.singleWord;
  const ALPHA = "abcdefghijklmnopqrstuvwxyz";
  const headWord = `mot${ALPHA[i % 26]}${ALPHA[Math.floor(i / 26) % 26]}xyz`;
  const fr = singleWord ? headWord : `${headWord} deux`;
  return {
    key: fr,
    fr,
    translation: hasTranslation ? `trad${i}` : null,
    pos: "nom",
    contextFr: hasContext ? (singleWord ? `Il utilise ${headWord} chaque jour.` : `Il utilise ${headWord} deux fois.`) : null,
    savedWordId: `sw${i}`,
    source: "saved",
    tier,
    lastTrainedAt,
  };
}

function makeTrain5Mistake(i: number, taskId: string, rng: () => number): Train5MistakeWordCandidate {
  const ALPHA = "abcdefghijklmnopqrstuvwxyz";
  const headWord = `err${ALPHA[i % 26]}${ALPHA[Math.floor(i / 26) % 26]}xyz`;
  const hasTranslation = rng() < MISTAKE_P.translation;
  const hasContext = rng() < MISTAKE_P.context;
  return {
    key: headWord,
    fr: headWord,
    translation: hasTranslation ? `errtrad${i}` : null,
    pos: "nom",
    contextFr: hasContext ? `Il regarde ${headWord} chaque jour.` : null,
    savedWordId: null,
    source: "mistake",
    tier: null,
    lastTrainedAt: null,
    taskId,
  };
}

function runTieredScenario(name: string, baseSeed: number) {
  const totals: Record<QuestionType, number[]> = { cards: [], choice: [], unscramble: [], gap: [], lettersMissing: [], reverseChoice: [] };
  const zeroSessions: Record<QuestionType, number> = { cards: 0, choice: 0, unscramble: 0, gap: 0, lettersMissing: 0, reverseChoice: 0 };
  let totalQuestions = 0;
  let choicePlusReverseChoice = 0;
  let savedCount = 0;
  let mistakeCount = 0;

  for (let trial = 0; trial < TRIALS; trial++) {
    const rng = seededRng(baseSeed + trial * 7919);
    const saved: Train5Word[] = [
      makeTrain5Word(0, 1, rng, WEAK_P, null), // 1 weak
      ...Array.from({ length: 20 }, (_, i) => makeTrain5Word(i + 1, 2, rng, WEAK_P, null)), // 20 new
      ...Array.from({ length: 20 }, (_, i) => makeTrain5Word(i + 21, 3, rng, WEAK_P, `2024-0${(i % 9) + 1}-01`)), // 20 stale
    ];
    const mistakes = Array.from({ length: 7 }, (_, i) => makeTrain5Mistake(i, `t${i}`, rng));
    const { questions } = buildTrain5Session(saved, mistakes, rng);

    const counts: Record<QuestionType, number> = { cards: 0, choice: 0, unscramble: 0, gap: 0, lettersMissing: 0, reverseChoice: 0 };
    for (const q of questions) {
      counts[q.question.type]++;
      if (q.word.source === "saved") savedCount++;
      else mistakeCount++;
    }
    for (const t of TRAIN5_QUESTION_TYPES) {
      totals[t].push(counts[t]);
      if (counts[t] === 0) zeroSessions[t]++;
    }
    totalQuestions += questions.length;
    choicePlusReverseChoice += counts.choice + counts.reverseChoice;
  }

  console.log(`\nScenario: ${name}`);
  console.log("type            avg   min   max   %zero-sessions");
  for (const t of TRAIN5_QUESTION_TYPES) {
    const arr = totals[t];
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const zeroPct = ((zeroSessions[t] / TRIALS) * 100).toFixed(1);
    console.log(`${t.padEnd(15)} ${avg.toFixed(2).padStart(5)} ${String(min).padStart(5)} ${String(max).padStart(5)}   ${zeroPct}%`);
  }
  const avgTotal = totalQuestions / TRIALS;
  const choiceSharePct = ((choicePlusReverseChoice / totalQuestions) * 100).toFixed(1);
  console.log(`avg questions/session: ${avgTotal.toFixed(2)}, choice+reverseChoice share: ${choiceSharePct}%`);
  console.log(`avg saved/mistake per session: ${(savedCount / TRIALS).toFixed(2)} / ${(mistakeCount / TRIALS).toFixed(2)}`);
}

runTieredScenario("1 weak + 7 mistake + new and stale pool (tiered saved source)", 5000);
