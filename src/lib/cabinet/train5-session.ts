// "Тренування 5 хв" — чиста (без DB/React) побудова змішаної сесії СЛІВ
// (задача-редизайн "10 words, each word gets ONE small question" —
// замінює попередні два проходи, 44a763e/3a99335, що рендерили цілі
// task-компоненти для mistake-елементів, навіть "слово-рівневих" типів:
// летер_gaps/letter_rearrangement теж несуть свою TaskPanelHeader/
// check-кнопку/лампочки — завелике для 5 хв). Тепер ОБИДВА джерела дають
// однорідні Train5Word, і buildSession (word-training-session.ts) сам
// перетворює слово на ОДНЕ питання, тим самим кодом, що "Тренувати мої
// слова" — жодного окремого UI-шляху для mistake-слів більше немає.
import {
  buildSession,
  foldForMatch,
  stripLeadingArticle,
  wordTokenRegex,
  type Question,
  type QuestionType,
  type SessionWord,
} from "./word-training-session";
import type { PartOfSpeech } from "@/lib/vocab-categories";

export const TRAIN5_TARGET = 10;
export const TRAIN5_MAX_PER_SOURCE = 5;
export const TRAIN5_MAX_PER_TASK_PRIMARY = 2;

// Увімкнені типи для train5 — той самий принцип, що enabledTypes уже
// завжди був у buildSession (per-caller allowed-types list), лише інший
// набір: без "cards" (немає "check", не вписується у футер train5-play-
// view.tsx — задача, п.3), з двома новими (lettersMissing/reverseChoice,
// word-training-session.ts). QUESTION_TYPES там (старий словник
// "Тренувати мої слова") лишається незмінним — цей масив ОКРЕМИЙ,
// train5-специфічна політика, не торкається setup-екрана.
export const TRAIN5_QUESTION_TYPES: QuestionType[] = ["lettersMissing", "unscramble", "choice", "reverseChoice", "gap"];

// Єдина форма слова для ОБОХ джерел (задача, п.1) — "saved" (словник
// студента, слабкі) і "mistake" (слова з летер_gaps/letter_rearrangement
// помилок, train5-loader.ts): той самий набір полів незалежно від
// джерела, щоб далі (квота/дедуп/побудова сесії) не розрізняти їх явно.
// key — нормалізований French-ключ (trim+lowercase, З діакритикою,
// train5-loader.ts) для дедуп/матчингу з saved_words — САМ по собі не
// йде на екран. savedWordId — не-null лише коли слово або прийшло з
// словника, або mistake-слово збіглося з ним за key (loader приєднує
// translation/contextFr від саме збіглого запису словника тоді).
// tier — ЛИШЕ для source==="saved" (задача "richer saved source": 1 =
// слабке/isWeak, 2 = ніколи не тренувалось/"new" (classifyWord,
// word-training.ts), 3 = решта, тренувалось, не слабке); null для
// source==="mistake" (поняття tier там не існує, той самий Train5Word,
// лише без цього поля). lastTrainedAt — лише для сортування tier 3
// (oldest first) у selectSavedWords нижче; null для tier 1/2 і для
// mistake-слів.
export type Train5Word = {
  key: string;
  fr: string;
  translation: string | null;
  pos: PartOfSpeech | null;
  contextFr: string | null;
  savedWordId: string | null;
  source: "saved" | "mistake";
  tier: 1 | 2 | 3 | null;
  lastTrainedAt: string | null;
};

// Кандидат mistake-слова ДО відбору квоти — той самий Train5Word плюс
// taskId (round-robin по задачі, той самий принцип, що колишній
// selectMistakeItems), lettered нижче ВІДКИДАЄ taskId, щойно квоту
// обрано: сама Train5Word (і далі сесія) про задачі більше нічого не
// знає — жодного task-рендеру немає взагалі.
export type Train5MistakeWordCandidate = Train5Word & { taskId: string };

export type Train5Question = { word: Train5Word; question: Question };

export type BuildTrain5SessionResult = {
  questions: Train5Question[];
  wordCount: number;
  skippedWords: number;
};

function shuffleWith<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Перший прохід — round-robin по задачах, не більше
// TRAIN5_MAX_PER_TASK_PRIMARY слів із КОЖНОЇ (одна задача з багатьма
// помилками не заповнює всю квоту сама) — другий прохід без обмеження
// добирає решту, якщо квота після першого проходу ще не вичерпана
// (менше задач/слів, ніж квота потребує). Той самий алгоритм, що
// попередня версія selectMistakeItems (train5-session.ts, 3a99335),
// лише на Train5MistakeWordCandidate замість Train5MistakeCandidate.
export function selectMistakeWords(
  candidates: Train5MistakeWordCandidate[],
  quota: number,
  rng: () => number
): Train5MistakeWordCandidate[] {
  if (quota <= 0 || candidates.length === 0) return [];

  const byTask = new Map<string, Train5MistakeWordCandidate[]>();
  for (const c of shuffleWith(candidates, rng)) {
    const arr = byTask.get(c.taskId) ?? [];
    arr.push(c);
    byTask.set(c.taskId, arr);
  }
  const taskIds = shuffleWith([...byTask.keys()], rng);

  const selected: Train5MistakeWordCandidate[] = [];
  const used = new Set<string>();
  const takenPerTask = new Map<string, number>();

  let madeProgress = true;
  while (selected.length < quota && madeProgress) {
    madeProgress = false;
    for (const taskId of taskIds) {
      if (selected.length >= quota) break;
      const taken = takenPerTask.get(taskId) ?? 0;
      if (taken >= TRAIN5_MAX_PER_TASK_PRIMARY) continue;
      const next = (byTask.get(taskId) ?? []).find((c) => !used.has(c.key));
      if (!next) continue;
      used.add(next.key);
      takenPerTask.set(taskId, taken + 1);
      selected.push(next);
      madeProgress = true;
    }
  }

  if (selected.length < quota) {
    const remaining = shuffleWith(candidates.filter((c) => !used.has(c.key)), rng);
    for (const c of remaining) {
      if (selected.length >= quota) break;
      used.add(c.key);
      selected.push(c);
    }
  }

  return selected;
}

// До 5 із КОЖНОГО джерела, потім добір решти (до 10) з того джерела, де
// лишилось більше — той самий принцип/тести, що попередня версія
// (train5-session.test.ts).
function splitQuota(weakAvailable: number, mistakeAvailable: number): { wordQuota: number; mistakeQuota: number } {
  let wordQuota = Math.min(TRAIN5_MAX_PER_SOURCE, weakAvailable);
  let mistakeQuota = Math.min(TRAIN5_MAX_PER_SOURCE, mistakeAvailable);
  let deficit = TRAIN5_TARGET - wordQuota - mistakeQuota;

  if (deficit > 0) {
    const extraFromWord = Math.min(deficit, weakAvailable - wordQuota);
    wordQuota += extraFromWord;
    deficit -= extraFromWord;
  }
  if (deficit > 0) {
    const extraFromMistake = Math.min(deficit, mistakeAvailable - mistakeQuota);
    mistakeQuota += extraFromMistake;
    deficit -= extraFromMistake;
  }
  return { wordQuota, mistakeQuota };
}

// Задача "train5: missing translation hint fallback" — коли слово не має
// перекладу (ні свого, ні з вокабуляру сцени, ні з hintText-визначення),
// unscramble/lettersMissing лишались БЕЗ ЖОДНОЇ підказки взагалі (owner
// report: "capitale" — лише інструкція, нічого під нею). Тут — останній
// резерв: якщо є contextFr І ціле слово (не основа/stem — задача прямо
// забороняє "показати речення немасковане") знаходиться в ньому ТОЧНО
// (case+діакритика-нечутливо, той самий foldForMatch/wordTokenRegex, що
// findGapMatch, word-training-session.ts, застосовує для своєї
// exactTargets-гілки — жодної другої копії правила "що є точний збіг"),
// повертається саме речення зі словом, заміненим на "…". null — немає
// жодного точного токена, що збігається (стем теж не рахується) — тоді
// викликач (hasUsableHint нижче) трактує слово як "без підказки взагалі".
export function maskWordInSentence(sentence: string, word: string): string | null {
  const stripped = stripLeadingArticle(word);
  const targets = [foldForMatch(word), foldForMatch(stripped)].filter((f) => f.length > 0);
  if (targets.length === 0) return null;

  const re = wordTokenRegex();
  let m: RegExpExecArray | null;
  while ((m = re.exec(sentence))) {
    if (targets.includes(foldForMatch(m[0]))) {
      return sentence.slice(0, m.index) + "…" + sentence.slice(m.index + m[0].length);
    }
  }
  return null;
}

// Слово придатне для train5 (задача, п.3) — має реальний переклад АБО
// хоча б masked-context fallback вище; інакше unscramble/lettersMissing
// показали б голу інструкцію без жодної підказки, а choice/reverseChoice/
// gap УСЕ ОДНО вимагають того самого перекладу/contextFr для власної
// eligibility (buildChoiceOptions/findGapMatch, word-training-
// session.ts) — тож слово без жодного з двох тут просто НЕ варте місця
// серед 10 питань сесії, незалежно від типу, який йому б дістався.
export function hasUsableHint(word: Train5Word): boolean {
  if (word.translation && word.translation.trim().length > 0) return true;
  if (word.contextFr) return maskWordInSentence(word.contextFr, word.fr) !== null;
  return false;
}

// Поріг підняли з 1 до 3 (задача "train5: missing translation hint
// fallback", п.3) — savedCount/mistakeCount тепер рахують ЛИШЕ usable-
// слова (train5-loader.ts, counts.weak/counts.mistakes рахує через
// hasUsableHint вище): сесія з 1-2 придатними словами виглядала б як
// недоробка (раунд, що завершується за секунди), тож нижче 3 студент
// бачить той самий порожній екран, що й 0/0.
export function isTrain5Eligible(savedCount: number, mistakeCount: number): boolean {
  return savedCount + mistakeCount >= 3;
}

// "Жодних дублів між джерелами" (задача, п.1) — на рівні САМОЇ сесії
// (а не лише train5-loader.ts, що матчить mistake-слово з довільним
// saved_words-записом, незалежно від тіру): слово, що опинилось і
// saved-кандидатом (savedWords, будь-який tier), і mistake-кандидатом
// (той самий key — студент і зберіг його, і помилився на ньому в
// letter_gaps/letter_rearrangement), рахується ОДИН раз, як "saved"
// (savedWords-версія лишається — вона вже несе savedWordId/translation/
// contextFr від довідника, mistake-версія відкидається як чистий
// дублікат).
export function dedupeMistakeCandidates(
  savedWords: Train5Word[],
  mistakeCandidates: Train5MistakeWordCandidate[]
): Train5MistakeWordCandidate[] {
  const savedKeys = new Set(savedWords.map((w) => w.key));
  return mistakeCandidates.filter((c) => !savedKeys.has(c.key));
}

// Стабільне сортування за ключем (sortedBy, зростання) + дрібне
// seeded-перемішування ВСЕРЕДИНІ кожного "рівного" прогону (той самий
// ключ) — задача "richer saved source", п.2: tier 3 "oldest first with a
// small seeded shuffle among ties". Порядок МІЖ різними ключами завжди
// лишається зростаючим; лише слова з буквально однаковим lastTrainedAt
// переставляються одне з одним.
function shuffleEqualRuns<T>(sortedItems: T[], keyOf: (item: T) => string, rng: () => number): T[] {
  const result: T[] = [];
  let i = 0;
  while (i < sortedItems.length) {
    let j = i + 1;
    while (j < sortedItems.length && keyOf(sortedItems[j]) === keyOf(sortedItems[i])) j++;
    result.push(...shuffleWith(sortedItems.slice(i, j), rng));
    i = j;
  }
  return result;
}

// Відбір saved-кандидатів за тіром (задача "richer saved source", п.2) —
// тіри НЕ перемішуються МІЖ собою (tier 1 завжди перед tier 2, завжди
// перед tier 3 — пріоритет), лише ВСЕРЕДИНІ кожного:
// - tier 1 (слабкі) — лишається порядком train5-loader.ts (найслабше
//   першим, за точністю) — БЕЗ shuffle, той самий порядок, що й ДО цієї
//   задачі (candidates.filter тут лише перегруповує, не чіпає відносний
//   порядок — Array.prototype.filter стабільний).
// - tier 2 (ніколи не тренувались) — повний seeded shuffle (немає
//   природного критерію "кращого" порядку серед них).
// - tier 3 (решта) — найдавніше треноване першим (lastTrainedAt
//   зростання, null трактується як "найдавніше"), дрібний shuffle лише
//   серед буквально однакового lastTrainedAt (shuffleEqualRuns вище).
export function selectSavedWords(candidates: Train5Word[], quota: number, rng: () => number): Train5Word[] {
  if (quota <= 0) return [];

  const tier1 = candidates.filter((w) => w.tier === 1);
  const tier2 = shuffleWith(candidates.filter((w) => w.tier === 2), rng);
  const tier3Sorted = [...candidates.filter((w) => w.tier === 3)].sort((a, b) =>
    (a.lastTrainedAt ?? "").localeCompare(b.lastTrainedAt ?? "")
  );
  const tier3 = shuffleEqualRuns(tier3Sorted, (w) => w.lastTrainedAt ?? "", rng);

  return [...tier1, ...tier2, ...tier3].slice(0, quota);
}

// SessionWord.id, що проходить крізь buildSession, — synthetic ключ:
// savedWordId, коли є (реальний запис словника, той самий id, що
// recordTrainingResults очікує), інакше сам Train5Word.key (mistake-
// слово без збігу в словнику — немає savedWordId, статистика для нього
// не пишеться взагалі, крок 5). byWordId нижче мапить його НАЗАД до
// повного Train5Word після buildSession (той самий id, Question.
// savedWordId несе його без змін).
function toSessionWordId(word: Train5Word): string {
  return word.savedWordId ?? word.key;
}

function toSessionWord(word: Train5Word): SessionWord {
  return {
    id: toSessionWordId(word),
    word: word.fr,
    translation: word.translation,
    partOfSpeech: word.pos,
    contextFr: word.contextFr,
    contextUk: null,
  };
}

// "Ніколи більше 2 того самого типу підряд, коли можливо" (задача, п.2)
// — той самий принцип, що колишній interleave() (train5-session.ts,
// 3a99335), узагальнений на БУДЬ-ЯКУ кількість типів (не лише 2 kind):
// кожен тип — своя "черга" (уже перемішана), на кожному кроці обирається
// випадково серед типів, що МАЮТЬ ще елемент, виключаючи lastType, якщо
// streak>=2 І є інший непорожній тип. Неможливо лише коли лишився рівно
// один тип із елементами — природний хвіст, не помилка.
function declumpByType(questions: Train5Question[], rng: () => number): Train5Question[] {
  const buckets = new Map<QuestionType, Train5Question[]>();
  for (const q of shuffleWith(questions, rng)) {
    const arr = buckets.get(q.question.type) ?? [];
    arr.push(q);
    buckets.set(q.question.type, arr);
  }
  const types = [...buckets.keys()];
  const result: Train5Question[] = [];
  let lastType: QuestionType | null = null;
  let streak = 0;

  while (result.length < questions.length) {
    let choices = types.filter((t) => (buckets.get(t)?.length ?? 0) > 0);
    if (streak >= 2 && choices.length > 1) {
      choices = choices.filter((t) => t !== lastType);
    }
    const type = choices[Math.floor(rng() * choices.length)];
    const item = buckets.get(type)!.shift()!;
    result.push(item);
    if (type === lastType) streak++;
    else {
      lastType = type;
      streak = 1;
    }
  }
  return result;
}

export function buildTrain5Session(
  savedCandidatesRaw: Train5Word[],
  mistakeCandidatesRaw: Train5MistakeWordCandidate[],
  rng: () => number = Math.random
): BuildTrain5SessionResult {
  // Слова без жодної підказки (ні перекладу, ні masked-context — задача
  // "train5: missing translation hint fallback", п.3) НІКОЛИ не
  // потрапляють у сесію: фільтр ДО дедуп/квоти/вибору тіру, тож "взяти
  // наступного кандидата за тим самим порядком тіру" відбувається сам —
  // непридатне слово просто відсутнє в списку, звідки обирають. Mistake-
  // слово, відкинуте тут, лишається у своєму джерелі (train5-loader.ts)
  // без змін — цей фільтр існує ЛИШЕ для побудови сесії, не для mistake-
  // workflow десь іще.
  const savedCandidates = savedCandidatesRaw.filter(hasUsableHint);
  const mistakeCandidatesUsable = mistakeCandidatesRaw.filter(hasUsableHint);

  const mistakeCandidates = dedupeMistakeCandidates(savedCandidates, mistakeCandidatesUsable);
  const { wordQuota, mistakeQuota } = splitQuota(savedCandidates.length, mistakeCandidates.length);

  // Tier-за-тіром (задача "richer saved source", п.2) — selectSavedWords
  // бере tier 1 (слабкі, найслабше першим) цілком перед tier 2 (ніколи не
  // тренувались, seeded shuffle), цілком перед tier 3 (решта, найдавніше
  // треноване першим); перемішування МІЖ обраними словами різних джерел
  // (різноманітність сесії) відбувається нижче, у declumpByType, вже на
  // обраному підмножині.
  const chosenSaved = selectSavedWords(savedCandidates, wordQuota, rng);
  const chosenMistakes = selectMistakeWords(mistakeCandidates, mistakeQuota, rng);

  const chosenWords: Train5Word[] = [...chosenSaved, ...chosenMistakes];
  const byWordId = new Map(chosenWords.map((w) => [toSessionWordId(w), w]));

  // Пул дистракторів — УСІ доступні слова ОБОХ джерел (задача, п.2:
  // "saved words plus all mistake words"), не лише обрані 10 — більший
  // пул дає choice/reverseChoice/gap більше варіантів дистракторів,
  // той самий принцип, що train/actions.ts buildDistractorPool.
  const pool = [...savedCandidates, ...mistakeCandidates].map(toSessionWord);
  const sessionWords = chosenWords.map(toSessionWord);

  const { questions: rawQuestions, skippedCount } = buildSession(sessionWords, TRAIN5_QUESTION_TYPES, rng, pool);

  // "Якщо лишилось < 3 дистракторів — пропустити цей тип" (задача, п.2) —
  // РІШЕННЯ: НЕ застосовано як окремий пост-фільтр. buildSession уже сам
  // відкидає choice/reverseChoice для слова, коли пул не дає БОДАЙ 1
  // дистрактора (buildChoiceOptions/buildGapOptions, word-training-
  // session.ts) — той самий, НЕзмінений для "Тренувати мої слова" поріг.
  // Жорсткіший поріг (≥3 дистракторів) ЛИШЕ для train5, застосований ЯК
  // ПОСТ-фільтр після buildSession (а не як власна eligibility-перевірка
  // передана в buildSession), на практиці просто ВИКИДАВ слово з сесії
  // замість спроби ІНШОГО типу — buildSession уже одноразово обрав тип
  // за своїм least-used балансом і не вміє "спробувати ще раз" на тому ж
  // слові; у малих пулах (типово для нового студента з кількома словами
  // чи 1-2 mistake-словами з однієї задачі) це систематично зменшувало
  // сесію нижче 10 питань — саме те, що задача хотіла уникнути, а не
  // спричинити. Тож лишено ТОЙ САМИЙ поріг (≥1 дистрактор), що й "Тренувати
  // мої слова" — choice/reverseChoice з 2-3 варіантами так само чинні
  // питання, як і там.
  const skippedWords = skippedCount;
  const questions: Train5Question[] = [];
  for (const q of rawQuestions) {
    const word = byWordId.get(q.savedWordId);
    if (!word) continue;
    questions.push({ word, question: q });
  }

  const ordered = declumpByType(questions, rng);

  return { questions: ordered, wordCount: ordered.length, skippedWords };
}

// --- Крок 4: "Додати до словника" ---------------------------------------

// Слово, придатне для пропозиції "Додати до словника" на екрані
// результатів (задача, п.5): mistake-слово БЕЗ savedWordId (той, що вже
// має savedWordId, уже в словнику — нічого пропонувати) і З перекладом
// (saveWord, actions.ts, технічно НЕ вимагає translation — поле
// nullable у БД — але слово без перекладу в словнику не несе користі,
// тож тут свідомо не пропонується; картка просто не отримує кнопки,
// задача сама це дозволяє: "do not offer that word, show it without a
// button"). translation тут УЖЕ non-null/non-empty (обрізаний) — рівно
// те поле, що SavedWordInput.translation очікує.
export type Train5AddableWord = {
  key: string;
  fr: string;
  translation: string;
  pos: PartOfSpeech | null;
  contextFr: string | null;
};

export function selectAddableMistakeWords(words: Train5Word[]): Train5AddableWord[] {
  const seen = new Set<string>();
  const out: Train5AddableWord[] = [];
  for (const w of words) {
    if (w.source !== "mistake" || w.savedWordId !== null) continue;
    const translation = w.translation?.trim();
    if (!translation) continue;
    if (seen.has(w.key)) continue;
    seen.add(w.key);
    out.push({ key: w.key, fr: w.fr, translation, pos: w.pos, contextFr: w.contextFr });
  }
  return out;
}

// --- Крок 4-фікс: payload для recordTrainingResults ----------------------

export type Train5SaveResult = { savedWordId: string; correct: boolean };

// Білдер payload'у для recordTrainingResults (train/actions.ts) — ЄДИНЕ
// місце, що вирішує, які з відповідей сесії взагалі йдуть на статистику
// словника (задача-фікс "SAVE FAILS"): лише слова з реальним savedWordId
// (mistake-слово без збігу в словнику не має, куди писати) І без
// дублів за savedWordId (keep-first — якщо той самий збережений запис
// колись опиниться представлений двічі в одній сесії, другий запис
// лише зіпсував би весь upsert-батч на сервері: Postgres ON CONFLICT DO
// UPDATE кидає "cannot affect row a second time", коли один saved_word_id
// трапляється в батчі більше разу, і ЦЯ помилка валить ВЕСЬ батч, не
// лише дубльований рядок — саме так "Не вдалося зберегти результати"
// показувався навіть при 10/10 правильних). train5-play-view.tsx
// викликає ЦЮ функцію замість inline filter+map — результат, порожній
// масив у тому числі, напряму підказує, чи варто кликати
// recordTrainingResults взагалі (0 — ні, пропустити без помилки).
export function buildTrain5SaveResults(results: { word: Train5Word; correct: boolean }[]): Train5SaveResult[] {
  const seen = new Set<string>();
  const out: Train5SaveResult[] = [];
  for (const r of results) {
    const id = r.word.savedWordId;
    if (!id) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ savedWordId: id, correct: r.correct });
  }
  return out;
}
