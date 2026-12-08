import type {
  FillBlankConfig,
  FillBlankPublic,
  LetterGapsConfig,
  LetterGapsPublic,
  LetterRearrangementConfig,
  LetterRearrangementPublic,
  MultipleChoiceConfig,
  MultipleChoicePublic,
  MultipleChoiceItem,
  WordChoiceConfig,
  WordChoicePublic,
  WordSearchConfig,
  WordSearchPublic,
  TrueFalseConfig,
  TrueFalsePublic,
  TrueFalseStatement,
  MatchingConfig,
  MatchingPair,
  MatchingPublic,
  ListeningConfig,
  ListeningQuestion,
  ListeningPublic,
  ReorderConfig,
  ReorderPublic,
  ReorderSequence,
  DragDropConfig,
  DragDropPublic,
  DragDropSentence,
  SortColumnsConfig,
  SortColumnsItem,
  SortColumnsPublic,
  OpenAnswerConfig,
  OpenAnswerPublic,
  OpenAnswerQuestion,
  TableFillConfig,
  TableFillRow,
  TableFillPublic,
  ImageMatchConfig,
  ImageMatchItem,
  ImageMatchPublic,
  CheckboxGridConfig,
  CheckboxGridRow,
  CheckboxGridPublic,
  ChronologicalOrderConfig,
  ChronologicalOrderItem,
  ChronologicalOrderPublic,
  CrosswordConfig,
  CrosswordPublic,
  KaraokeConfig,
  KaraokePublic,
} from "./types";
import { type GradableTaskType, assertNeverGradableType } from "./gradable-types";
import { buildCrosswordOpenCells, buildCrosswordCellNumbers, buildCrosswordSolution } from "./crossword-grid";
import { normalizePartOfSpeech } from "@/lib/vocab-categories";
import { sanitizeWordForGrid } from "./grid-word";
import { chunkMatchingPairs } from "./exercise-blocks";
import { normalizeWordSearchConfig, normalizeCrosswordConfig, selectWordsForBlock } from "./grid-blocks";
import { deterministicShuffle } from "./deterministic-shuffle";

export const BLANK_RE = /\{\{([^}]*)\}\}/g;

const BLANK_HINT_MAX_LENGTH = 80;

// Маркер {{...}} fill_blank/drag_drop: "chien|chiot" (як і раніше) або
// "chien|chiot::собака" — переклад після "::" НІКОЛИ не потрапляє в answers
// (сервер звіряє лише цю частину з відповіддю студентки, grade.ts). Без
// "::" — повна зворотна сумісність, answers = raw.split("|") так само, як
// завжди. Єдина точка розбору маркера — уся логіка "::" живе тут, а не в
// кожному з місць, що раніше викликали raw.split("|") напряму.
export function parseBlankMarker(raw: string): { answers: string[]; hint?: string } {
  const sep = raw.indexOf("::");
  const answersPart = sep === -1 ? raw : raw.slice(0, sep);
  // Випадковий зайвий "|" ("chien|" замість "chien") інакше дає порожній
  // варіант відповіді — той самий join(" / ") у "Bonnes réponses" (fill_blank,
  // task-config-fields.tsx) показує зайву "/", а grade.ts зараховував би
  // порожню студентську відповідь як правильну (той самий корінь, що
  // getOpenAnswerQuestions вище). Фолбек на нефільтрований список лишається
  // для теоретично зовсім порожнього маркера "{{}}" (жодного варіанта) — щоб
  // answers[0] (drag_drop bank-слово, reveal-ендпойнт) не став undefined.
  const splitAnswers = answersPart.split("|");
  const nonEmpty = splitAnswers.filter((a) => a.trim().length > 0);
  const answers = nonEmpty.length ? nonEmpty : splitAnswers;
  if (sep === -1) return { answers };
  const hint = raw.slice(sep + 2).trim().slice(0, BLANK_HINT_MAX_LENGTH);
  return { answers, hint: hint || undefined };
}

// shuffle() (Math.random, не детермінований) і stableHash/stableShuffleBy
// (sort-за-хешем, лише для perBlockShuffle) — ОБИДВІ приватні копії
// прибрані звідси: deterministicShuffle (deterministic-shuffle.ts) тепер
// єдина спільна реалізація для всіх викликів нижче, seed-based, той самий
// принцип стабільності (той самий seed -> той самий порядок на кожен
// виклик/рендер), але одним спільним хелпером, не двома паралельними.

// Пілот системи балів, Група B, останній тип (див. resolveTrueFalsePoints)
// — дефолт 1. На відміну від решти resolveXxxPoints, приймає ЦІЛИЙ config,
// не елемент масиву — тут узагалі нема масиву, бали на всю вправу.
export function resolveFillBlankPoints(config: FillBlankConfig): number {
  return config.points ?? 1;
}

export function sanitizeFillBlank(config: FillBlankConfig): FillBlankPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    template: config.template.replace(BLANK_RE, "{{}}"),
    points: resolveFillBlankPoints(config),
    // Довідкові бульбашки — пропускаємо як є, не тасуємо (той самий
    // порядок, що вписав вчитель), нема що приховувати.
    wordBank: config.wordBank,
    hintsReducePoints: !!config.hintsReducePoints,
    // Переклад на пропуск (за індексом, той самий порядок, що й самі
    // пропуски в template) — лише hint з parseBlankMarker, answers сюди
    // НІКОЛИ не потрапляють.
    hints: [...config.template.matchAll(BLANK_RE)].map((m) => parseBlankMarker(m[1]).hint ?? null),
    hintLegend: config.hintLegend,
  };
}

// Задача "fill_blank/drag_drop practice: word pool shows only what's
// needed" — спільний примітив для fill_blank (wordBank) і drag_drop
// (bank): видаляє з bank РІВНО ОДНЕ входження на кожен запис
// excludedVariants (список прийнятних варіантів слова, що більше НЕ
// потрібне в пулі — розв'язаний пропуск/речення поза практикою), звіряючи
// регістро-незалежно й без зайвих пробілів (case-insensitive, trimmed —
// НЕ grade.ts normalize(): той живе в grade.ts, яке САМЕ імпортує з
// sanitize.ts, тож normalize() сюди призвело б до циклічного імпорту;
// завдання прямо просить лише "case-insensitive, trimmed", не повну
// діакритико-незалежну звірку). Дублікати (те саме слово кілька разів у
// bank) — знімається стільки копій, скільки записів excludedVariants
// справді збіглося, не більше: слово, що лишилось потрібним (ще не
// розв'язаний пропуск/речення ПОЗА excludedVariants) чи є реальним
// "зайвим словом" (інтрудер, не прив'язаний до жодного пропуску), ніколи
// не видаляється. Порядок інших слів у bank НЕ змінюється (виклик
// deterministicShuffle лишається за викликачем, як і раніше).
export function filterWordBank(bank: string[], excludedVariants: string[][]): string[] {
  if (excludedVariants.length === 0) return bank;
  const remaining = [...bank];
  for (const variants of excludedVariants) {
    const variantSet = new Set(variants.map((v) => v.trim().toLowerCase()));
    const idx = remaining.findIndex((word) => variantSet.has(word.trim().toLowerCase()));
    if (idx !== -1) remaining.splice(idx, 1);
  }
  return remaining;
}

// Задача "fill_blank practice: show solved words instead of dashed dots"
// — той самий принцип, що sanitizeDragDropForPractice/sanitizeMatchingFor
// Practice: лише сервер, маючи повний (несанітизований) config, може
// дістати справжнє слово пропуску. solvedBlankIds — ВЖЕ звужений і
// перевірений викликачем список (confirmedSolvedBlankIds, error-review.ts
// — не імпортується сюди напряму, щоб не створювати циклічний імпорт із
// error-review.ts, який сам імпортує звідси BLANK_RE/parseBlankMarker):
// ця функція нічого не вирішує САМА про "підтверджено правильний".
// solvedTexts[id] — перший прийнятний варіант (parseBlankMarker.
// answers[0], той самий, що practice/reveal), для рядка в тексті вправи;
// wordBank — той самий filterWordBank вище, з УСІМА прийнятними
// варіантами кожного розв'язаного пропуску (не лише перший), бо вчителька
// могла покласти в банк будь-який із них (задача "pool shows only what's
// needed": лічильник "N sur M utilisés" після цього вже рахує САМЕ
// звужений банк, бо M = config.wordBank.length на клієнті).
export function sanitizeFillBlankForPractice(config: FillBlankConfig, solvedBlankIds: string[]): FillBlankPublic {
  const base = sanitizeFillBlank(config);
  if (solvedBlankIds.length === 0) return base;
  const matches = [...config.template.matchAll(BLANK_RE)];
  const solvedTexts: Record<string, string> = {};
  const solvedVariants: string[][] = [];
  for (const id of solvedBlankIds) {
    const raw = matches[Number(id)]?.[1];
    if (raw === undefined) continue;
    const { answers } = parseBlankMarker(raw);
    if (answers[0]) solvedTexts[id] = answers[0];
    if (answers.length > 0) solvedVariants.push(answers);
  }
  const wordBank = base.wordBank ? filterWordBank(base.wordBank, solvedVariants) : base.wordBank;
  return {
    ...base,
    ...(Object.keys(solvedTexts).length > 0 ? { solvedTexts } : {}),
    wordBank,
  };
}

export function resolveLetterGapsPoints(config: LetterGapsConfig): number {
  return config.points ?? 1;
}

// Явна маска на рівні символів (null на прихованих позиціях) — не просто
// word+hiddenIndices, бо це віддало б студенту прямий доступ до прихованих
// літер через сам word.
export function sanitizeLetterGaps(config: LetterGapsConfig): LetterGapsPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    points: resolveLetterGapsPoints(config),
    words: config.words.map((w) => ({
      chars: w.word.split("").map((c, i) => (w.hiddenIndices.includes(i) ? null : c)),
      // filter (не map+null) зберігає порядок зростання індексу — той самий
      // порядок, що клієнтський gapIndex у letter-gaps.tsx (groupChars іде
      // по chars зліва направо й рахує null-позиції підряд).
      hiddenLetters: w.word.split("").filter((_, i) => w.hiddenIndices.includes(i)),
      hintType: w.hintType,
      hintText: w.hintText,
      imageUrl: w.imageUrl,
      audioUrl: w.audioUrl,
    })),
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
  };
}

export function resolveLetterRearrangementPoints(config: LetterRearrangementConfig): number {
  return config.points ?? 1;
}

// deterministicShuffle (той самий seed на кожен виклик sanitize, не
// Math.random) — не збережене в БД, перераховується щоразу, але тепер
// однаково на сервері й клієнті (задача-виправлення "hydration mismatch").
// seed — за словом НЕМАЄ власного id (LetterRearrangementWord), тож індекс
// у масиві слів (стабільний для ОДНОГО й того самого task.config) — той
// самий принцип, що "task or block id plus item ids", лише item ids тут
// замінені на позицію, єдину стабільну альтернативу.
export function sanitizeLetterRearrangement(
  config: LetterRearrangementConfig,
  seed: string
): LetterRearrangementPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    points: resolveLetterRearrangementPoints(config),
    words: config.words.map((w, i) => ({
      shuffledLetters: deterministicShuffle(w.word.split(""), `${seed}:${i}`),
      hintType: w.hintType,
      hintText: w.hintText,
      imageUrl: w.imageUrl,
      audioUrl: w.audioUrl,
    })),
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
  };
}

// Стара пласка форма ({question, display, options}, до багатореченнєвої
// версії) — виродковий випадок нової: одне речення без явного id;
// instructions у старих даних не було взагалі, лишається порожнім.
export function getMultipleChoiceItems(config: MultipleChoiceConfig): MultipleChoiceItem[] {
  if (config.items?.length) return config.items;
  const legacy = config as unknown as { question?: string; options?: MultipleChoiceItem["options"] };
  if (legacy.question !== undefined) {
    return [{ id: "legacy", sentence: legacy.question, options: legacy.options ?? [] }];
  }
  return [];
}

// Пілот системи балів (див. resolveTrueFalsePoints) — дефолт 1.
export function resolveMultipleChoicePoints(item: MultipleChoiceItem): number {
  return item.points ?? 1;
}

export function sanitizeMultipleChoice(config: MultipleChoiceConfig): MultipleChoicePublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    display: config.display,
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
    items: getMultipleChoiceItems(config).map((item) => {
      const correctCount = item.options.filter((o) => o.correct).length;
      // trim — пробільний рядок рахується як "нема підказки" (той самий
      // принцип, що sanitizeWordChoice).
      const hint = item.hint?.trim();
      return {
        id: item.id,
        sentence: item.sentence,
        multiple: correctCount > 1,
        correctCount,
        options: item.options.map(({ id, text, imageUrl }) => ({ id, text, imageUrl })),
        points: resolveMultipleChoicePoints(item),
        ...(hint ? { hint } : {}),
      };
    }),
  };
}

// На всю вправу (як resolveLetterGapsPoints), не на речення — на відміну
// від resolveMultipleChoicePoints.
export function resolveWordChoicePoints(config: WordChoiceConfig): number {
  return config.points ?? 1;
}

// correct ховається з options (як sanitizeMultipleChoice) — без mode-
// специфічної обробки тут: обидва режими (select/cross_out) на клієнті
// бачать той самий набір варіантів, різниться лише спосіб взаємодії.
export function sanitizeWordChoice(config: WordChoiceConfig): WordChoicePublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    mode: config.mode,
    points: resolveWordChoicePoints(config),
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
    sentences: config.sentences.map((s) => {
      const correctCount = s.options.filter((o) => o.correct).length;
      // trim — пробільний рядок рахується як "нема підказки" (той самий
      // принцип, що BLANK_HINT_MAX_LENGTH-обробка в parseBlankMarker).
      const hint = s.hint?.trim();
      return {
        id: s.id,
        sentence: s.sentence,
        multiple: correctCount > 1,
        correctCount,
        options: s.options.map(({ id, text }) => ({ id, text })),
        ...(hint ? { hint } : {}),
      };
    }),
  };
}

// На кожне слово (як resolveReorderPoints), не на всю вправу — на відміну
// від resolveWordChoicePoints.
// На всю вправу (як resolveLetterGapsPoints), не на слово.
export function resolveWordSearchPoints(config: WordSearchConfig): number {
  return config.points ?? 1;
}

// placements — ЄДИНЕ, що ховається (координати відповідей); grid і words
// передаються як є — не секрет, студент і так бачить усю сітку й список
// слів для пошуку.
// translation/imageUrl/audioUrl передаються як є — не секрет, це підказки
// в легенді (на відміну від placements, повного масиву якого тут немає).
// hintStart — виняток, лише СТАРТОВА клітинка (типографію самого placement
// — довжину/кінець/напрямок студент і так легко вирахує з grid+
// word.length щойно побачить старт, тож ховати решту додаткового сенсу не
// має) для підказки-блимання (word-search.tsx, той самий пошук за
// sanitizeWordForGrid+upper, що gradeWordSearch).
// ЯВНИЙ whitelist полів (не {...w}) — category (ЕТАП C/3, лише для
// конструктора/групування блоків) НЕ повинна потрапити в Public навіть
// якщо колись з'явиться ще одне внутрішнє поле на WordSearchWord.
function buildWordSearchPublicWords(
  words: WordSearchConfig["words"],
  placements: WordSearchConfig["placements"]
): WordSearchPublic["words"] {
  return words.map((w) => {
    const placement = (placements ?? []).find((p) => p.word === sanitizeWordForGrid(w.word).toUpperCase());
    return {
      word: w.word,
      translation: w.translation,
      imageUrl: w.imageUrl,
      audioUrl: w.audioUrl,
      hintStart: placement ? { row: placement.row, col: placement.col } : null,
    };
  });
}

// blocks — по одному WordSearchPublicBlock на кожен config.blocks[i]
// (normalizeWordSearchConfig, grid-blocks.ts): words блоку — лише ті
// config.words, що потрапили в нього (selectWordsForBlock, за
// block.wordKeys), grid — та сама, що в блоці. LEGACY top-level
// words/grid — рівно blocks[0] — етап 3/4: word-search.tsx вже читає
// blocks як основне джерело, ці поля лишаються лише для його власного
// фолбеку на випадок blocks:[] (помилка даних); порожні, якщо blocks: []
// (сітку ще не згенеровано).
// Назва блоку (ЕТАП A/3) — лише текст, без HTML (React сам екранує, але й
// без dangerouslySetInnerHTML тут нема де б йому взятись): керівні символи
// й переноси рядків (\x00-\x1F, \x7F — включно з \r\n\t) заміняються на
// пробіл, послідовні пробіли згортаються, обрізається пробілами з краю,
// обрізається до 40 символів. Порожньо (після очищення) → undefined, не
// порожній рядок — той самий сенс, що "немає назви", а не "назва з
// пробілів".
const BLOCK_TITLE_MAX_LENGTH = 40;
function sanitizeBlockTitle(title: string | undefined): string | undefined {
  if (!title) return undefined;
  const cleaned = title.replace(/[\x00-\x1F\x7F]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, BLOCK_TITLE_MAX_LENGTH) : undefined;
}

// Режим підказок блоку (ЕТАП A/3) — лише одне з трьох валідних значень,
// будь-що інше (зокрема застаріле/сфальшоване значення в jsonb) →
// undefined, той самий сенс, що "режим не заданий" (resolveClueView).
function sanitizeClueMode(mode: unknown): "short" | "long" | "image" | undefined {
  return mode === "short" || mode === "long" || mode === "image" ? mode : undefined;
}

export function sanitizeWordSearch(rawConfig: WordSearchConfig): WordSearchPublic {
  const config = normalizeWordSearchConfig(rawConfig);

  const blocks: WordSearchPublic["blocks"] = config.blocks.map((block) => ({
    words: buildWordSearchPublicWords(selectWordsForBlock(config.words, block.wordKeys), block.placements),
    grid: block.grid,
    title: sanitizeBlockTitle(block.title),
    clueMode: sanitizeClueMode(block.clueMode),
  }));

  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    words: blocks[0]?.words ?? [],
    grid: blocks[0]?.grid ?? [],
    blocks,
    points: resolveWordSearchPoints(config),
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
  };
}

export function resolveCrosswordPoints(config: CrosswordConfig): number {
  return config.points ?? 1;
}

// На відміну від sanitizeWordSearch (де секрет — лише placements, сітка
// літер видима повністю), тут секрет — САМІ ЛІТЕРИ: openCells/cellNumbers
// синтезуються з placements (форма+номери, без жодної літери), across/down
// будуються групуванням тих самих placements за напрямком, відсортованих
// за вже пораховним number (generateCrosswordGrid). placements студенту не
// передаються взагалі.
function buildCrosswordPublicBlock(
  placements: CrosswordConfig["placements"],
  gridWidth: number,
  gridHeight: number,
  title?: string,
  clueMode?: unknown
): CrosswordPublic["blocks"][number] {
  const list = placements ?? [];
  const byDirection = (direction: "horizontal" | "vertical") =>
    list
      .filter((p) => p.direction === direction)
      .sort((a, b) => a.number - b.number)
      .map((p) => ({
        number: p.number,
        clue: p.clue,
        clueStyle: p.clueStyle,
        length: p.word.length,
        imageUrl: p.imageUrl,
        audioUrl: p.audioUrl,
      }));

  return {
    gridWidth,
    gridHeight,
    openCells: buildCrosswordOpenCells(list, gridWidth, gridHeight),
    cellNumbers: buildCrosswordCellNumbers(list, gridWidth, gridHeight),
    solution: buildCrosswordSolution(list, gridWidth, gridHeight),
    across: byDirection("horizontal"),
    down: byDirection("vertical"),
    title: sanitizeBlockTitle(title),
    clueMode: sanitizeClueMode(clueMode),
  };
}

// blocks — по одному CrosswordPublicBlock на кожен config.blocks[i]
// (normalizeCrosswordConfig, grid-blocks.ts) — ВЛАСНИЙ bounding-box і
// локальна нумерація кожного блоку (не перераховуються тут, уже готові в
// block.gridWidth/gridHeight/placements[].number, той самий сенс, що для
// одноблочної вправи раніше). LEGACY top-level gridWidth/openCells/... —
// рівно blocks[0] (вправа з одним блоком, тотожно попередньому виводу) —
// етап 3/4: crossword.tsx вже читає blocks як основне джерело, ці поля
// лишаються лише для його власного фолбеку на випадок blocks:[] (помилка
// даних); порожні 0×0/[], якщо blocks: [] (сітку ще не згенеровано).
export function sanitizeCrossword(rawConfig: CrosswordConfig): CrosswordPublic {
  const config = normalizeCrosswordConfig(rawConfig);

  const blocks: CrosswordPublic["blocks"] = config.blocks.map((block) =>
    buildCrosswordPublicBlock(block.placements, block.gridWidth, block.gridHeight, block.title, block.clueMode)
  );
  const legacy = blocks[0] ?? {
    gridWidth: 0,
    gridHeight: 0,
    openCells: [] as boolean[][],
    cellNumbers: [] as (number | null)[][],
    solution: [] as string[][],
    across: [],
    down: [],
  };

  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    gridWidth: legacy.gridWidth,
    gridHeight: legacy.gridHeight,
    openCells: legacy.openCells,
    cellNumbers: legacy.cellNumbers,
    solution: legacy.solution,
    across: legacy.across,
    down: legacy.down,
    blocks,
    points: resolveCrosswordPoints(config),
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
  };
}

// Пілот системи балів (points_visible на tasks) — дефолт 1 бал для
// тверджень без явного значення, щоб наявні задачі й далі мали сенс без
// ретроактивного заповнення. grade.ts викликає цю саму функцію, той самий
// cross-import принцип, що вже є для getOpenAnswerQuestions/BLANK_RE.
export function resolveTrueFalsePoints(statement: TrueFalseStatement): number {
  return statement.points ?? 1;
}

export function sanitizeTrueFalse(config: TrueFalseConfig): TrueFalsePublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    statements: config.statements.map((s) => ({
      id: s.id,
      text: s.text,
      points: resolveTrueFalsePoints(s),
    })),
  };
}

// Стара форма (пари без id, до пілоту балів) — виродковий випадок нової:
// стабільний синтетичний id за позицією. НЕ рандомний (crypto.randomUUID
// на кожне читання зламав би адресацію балів між рендерами). id
// присвоюється ДО фільтрації неповних пар нижче — за позицією в
// ОРИГІНАЛЬНОМУ config.pairs, не в уже відфільтрованому списку, інакше
// видалення однієї неповної пари змістило б синтетичні id всіх наступних.
//
// Пара без лівої чи правої частини (незаповнена в конструкторі) — свідомо
// прибирається тут, у ЄДИНОМУ спільному джерелі, яким користуються і
// sanitizeMatching (що студент бачить), і gradeMatching (що зараховується) —
// гарантія, що обидва завжди пропускають РІВНО ті самі пари, індекси й бали
// ніколи не розійдуться.
export function getMatchingPairs(config: MatchingConfig): (MatchingPair & { id: string })[] {
  return config.pairs
    .map((p, i) => ({ ...p, id: p.id ?? `pair-${i}` }))
    .filter((p) => p.left.trim() && p.right.trim());
}

// Пілот системи балів, Група B (див. resolveTrueFalsePoints) — дефолт 1.
export function resolveMatchingPoints(pair: MatchingPair): number {
  return pair.points ?? 1;
}

export function sanitizeMatching(config: MatchingConfig, seed: string): MatchingPublic {
  // left/right тепер похідні з ТІЄЇ САМОЇ відфільтрованої pairs (не сирого
  // config.pairs) — неповна пара (без лівої чи правої частини) не потрапляє
  // студенту в жодному з трьох полів, той самий принцип, що вже нижче для
  // pairs.
  const pairs = getMatchingPairs(config);
  // right — перемішано В МЕЖАХ кожного блоку chunkMatchingPairs (задача
  // "unify matching group splitting, no singleton rule" — ЄДИНИЙ спільний
  // helper, той самий, що matching.tsx leftBlocks/rightBlocks: межі блоків
  // МАЮТЬ лишатись узгодженими між санітайзером і компонентом, інакше
  // right студента не збігся б позиційно з тим, як matching.tsx нарізає
  // config.left), НЕ глобально по всій вправі: matching.tsx ділить
  // велику вправу на незалежні блоки, і кожен блок мусить бачити серед
  // своїх right ХОЧА Б усі власні правильні відповіді — глобальний шафл
  // міг би закинути їх усі в ІНШИЙ блок, залишивши поточний нерозв'язним.
  // Для ≤5 пар це рівно ОДИН чанк = уся вправа — тобто той самий
  // результат, що старий shuffle(pairs.map(...)) без чанкування, поведінка
  // для наявних коротких вправ НЕ змінюється. seed на кожну групу — task
  // seed + id пар цієї групи (той самий принцип "task/block id plus item
  // ids"), щоб групи з однаковою кількістю пар не отримали однаковий
  // підсумковий порядок.
  const right = chunkMatchingPairs(pairs).flatMap((group) =>
    deterministicShuffle(
      group.map((p) => p.right),
      `${seed}:${group.map((p) => p.id).join(",")}`
    )
  );
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    left: pairs.map((p) => p.left),
    right,
    // left тут НЕ перемішаний — той самий порядок, що в left[] вище.
    pairs: pairs.map((p) => ({ id: p.id, left: p.left, points: resolveMatchingPoints(p) })),
  };
}

// Скоуп для практики "Робота над помилками" (частина 5, error-review-
// block.tsx) — на відміну від sanitizeMatching (увесь config), сюди йдуть
// ЛИШЕ пари pairIds (невиправлені помилки): left/right/pairs містять ТІЛЬКИ
// ці пари. right перемішується в межах цього малого набору (shuffle, той
// самий принцип, що chunk-шафл у sanitizeMatching) — лишається секретом,
// яке саме right відповідає якому left, попри вузький скоуп. Викликач —
// scenes/[sceneId]/page.tsx (інлайн-картка error_correction, без 3-го
// аргументу, поведінка НЕЗМІННА) і scene-error-review.ts (мистейки-
// сторінка, "Робота над помилками", крок 4 — сцена-вигляд блоків).
//
// perBlockShuffle=true (лише мистейки-сторінка) — right перемішується В
// МЕЖАХ кожного блоку chunkMatchingPairs, той самий helper, що
// sanitizeMatching для звичайної (не практичної) вправи: глобальний шафл
// міг би закинути ВСІ правильні відповіді блоку в ІНШИЙ блок, лишивши
// поточний нерозв'язним — без цього matching.tsx (сцена-вигляд) не зможе
// позиційно нарізати config.right тим самим chunkMatchingPairs, що й
// config.left.
export function sanitizeMatchingForPractice(
  config: MatchingConfig,
  pairIds: string[],
  perBlockShuffle: boolean,
  seed: string
): MatchingPublic {
  const idSet = new Set(pairIds);
  const pairs = getMatchingPairs(config).filter((p) => idSet.has(p.id));
  const right = perBlockShuffle
    ? chunkMatchingPairs(pairs).flatMap((group) =>
        deterministicShuffle(group, `${seed}:${group.map((p) => p.id).join(",")}`, (p) => p.id).map((p) => p.right)
      )
    : deterministicShuffle(pairs.map((p) => p.right), seed);
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    left: pairs.map((p) => p.left),
    right,
    pairs: pairs.map((p) => ({ id: p.id, left: p.left, points: resolveMatchingPoints(p) })),
  };
}

// Пілот системи балів (див. resolveTrueFalsePoints) — дефолт 1.
export function resolveListeningPoints(question: ListeningQuestion): number {
  return question.points ?? 1;
}

export function sanitizeListening(config: ListeningConfig): ListeningPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    audioUrl: config.audioUrl,
    questions: config.questions.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options.map(({ id, text, imageUrl }) => ({ id, text, imageUrl })),
      points: resolveListeningPoints(q),
    })),
  };
}

// Стара пласка форма ({instructions?, items}, до багатопослідовної версії) —
// виродковий випадок нової: одна послідовність без явного id. Той самий
// принцип, що getOpenAnswerQuestions.
export function getReorderSequences(config: ReorderConfig): ReorderSequence[] {
  if (config.sequences?.length) return config.sequences;
  const legacy = config as unknown as { items?: string[] };
  if (legacy.items !== undefined) {
    return [{ id: "legacy", items: legacy.items }];
  }
  return [];
}

// Пілот системи балів (див. resolveTrueFalsePoints) — дефолт 1.
export function resolveReorderPoints(sequence: ReorderSequence): number {
  return sequence.points ?? 1;
}

// Задача "correct order reaching the client before a check" — раніше тут
// була умова liveFeedback, що (за замовчуванням, для БУДЬ-ЯКОГО завдання
// без явного поля) додавала sequences[].correctOrder — НЕперемішаний
// правильний порядок — прямо в публічний config, видимий студенту в
// мережевих запитах/React-пропсах ще ДО "Перевірити". Прибрано цілком:
// correctOrder більше ніколи не йде в ReorderPublic, незалежно від
// жодного поля конфіга. items нижче лишається ЄДИНИМ джерелом порядку
// для студента — перемішаним (shuffle), gradeReorder звіряє з серверним
// ReorderSequence.items (не публічним), той самий шлях, що вже був.
export function sanitizeReorder(config: ReorderConfig, seed: string): ReorderPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
    // shuffle ОКРЕМО на кожну послідовність — інакше плитки з різних речень
    // перемішалися б між собою. seed на послідовність — task seed + її
    // власний id.
    sequences: getReorderSequences(config).map((s) => {
      // trim — пробільний рядок рахується як "нема підказки" (той самий
      // принцип, що sanitizeMultipleChoice).
      const hint = s.hint?.trim();
      return {
        id: s.id,
        items: deterministicShuffle(s.items, `${seed}:${s.id}`),
        points: resolveReorderPoints(s),
        imageUrl: s.imageUrl,
        audioUrl: s.audioUrl,
        ...(hint ? { hint } : {}),
      };
    }),
  };
}

// Стара пласка форма ({instructions?, template, bank}, до багатореченнєвої
// версії) — виродковий випадок нової: одне речення без явного id. bank у
// цій формі вже плаский, нормалізації не потребує.
export function getDragDropSentences(config: DragDropConfig): DragDropSentence[] {
  if (config.sentences?.length) return config.sentences;
  const legacy = config as unknown as { template?: string };
  if (legacy.template !== undefined) {
    return [{ id: "legacy", template: legacy.template }];
  }
  return [];
}

// Пілот системи балів, Група B (див. resolveTrueFalsePoints) — дефолт 1.
export function resolveDragDropPoints(sentence: DragDropSentence): number {
  return sentence.points ?? 1;
}

export function sanitizeDragDrop(config: DragDropConfig, seed: string): DragDropPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    sentences: getDragDropSentences(config).map((s) => ({
      id: s.id,
      template: s.template.replace(BLANK_RE, "{{}}"),
      points: resolveDragDropPoints(s),
      // Той самий принцип, що FillBlankPublic.hints — переклад на пропуск,
      // answers з parseBlankMarker сюди не потрапляють.
      hints: [...s.template.matchAll(BLANK_RE)].map((m) => parseBlankMarker(m[1]).hint ?? null),
    })),
    // Один спільний банк на всю вправу (не по реченню) — свідоме рішення.
    bank: deterministicShuffle(config.bank, seed),
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
  };
}

// Скоуп для практики "Робота над помилками" (частина 6, хвиля 1,
// error-review-block.tsx) — той самий принцип, що sanitizeMatchingForPractice:
// bank тут СПІЛЬНИЙ пул, прив'язка слова до конкретного пропуску — секрет,
// тож лише сервер (маючи повний, несанітизований config) може звузити його
// до слів, потрібних САМЕ реченням sentenceIds. Задача "pool shows only
// what's needed" (ревізія попередньої версії цієї функції — коментар
// нижче лишений як історія): РАНІШЕ bank тут перебудовувався з нуля лише
// з відповідей речень sentenceIds, тож жодний справжній "зайвий" дистрактор
// адміна (config.bank може мати БІЛЬШЕ слів, ніж усього пропусків —
// intruderCount у drag-drop.tsx рахує саме цю різницю) ніколи не потрапляв
// у практику. Тепер: filterWordBank прибирає з АДМІНСЬКОГО config.bank
// РІВНО ОДНЕ слово на кожен пропуск речень ПОЗА sentenceIds (вирішених чи
// просто ніколи не помилкових — обидва випадки тут не практикуються,
// рівна причина не показувати їхнє слово) — і лишає все інше: слова
// пропусків речень sentenceIds (ніколи не видаляються) і справжні
// дистрактори (не збігаються з жодним пропуском узагалі). Перший варіант
// ({{chien|chiot}} -> "chien") кожного пропуску цих речень, перемішаний.
export function sanitizeDragDropForPractice(
  config: DragDropConfig,
  sentenceIds: string[],
  seed: string
): DragDropPublic {
  const idSet = new Set(sentenceIds);
  const allSentences = getDragDropSentences(config);
  const sentences = allSentences.filter((s) => idSet.has(s.id));
  const excludedVariants = allSentences
    .filter((s) => !idSet.has(s.id))
    .flatMap((s) => [...s.template.matchAll(BLANK_RE)].map((m) => parseBlankMarker(m[1]).answers));
  const bank = filterWordBank(config.bank, excludedVariants);
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    sentences: sentences.map((s) => ({
      id: s.id,
      template: s.template.replace(BLANK_RE, "{{}}"),
      points: resolveDragDropPoints(s),
      hints: [...s.template.matchAll(BLANK_RE)].map((m) => parseBlankMarker(m[1]).hint ?? null),
    })),
    bank: deterministicShuffle(bank, seed),
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
  };
}

// Пілот системи балів (див. resolveTrueFalsePoints) — дефолт 1.
export function resolveSortColumnsPoints(item: SortColumnsItem): number {
  return item.points ?? 1;
}

export function sanitizeSortColumns(config: SortColumnsConfig, seed: string): SortColumnsPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    columns: config.columns,
    items: deterministicShuffle(
      config.items.map((i) => ({ id: i.id, text: i.text, points: resolveSortColumnsPoints(i) })),
      seed,
      (item) => item.id
    ),
    hintsEnabled: !!config.hintsEnabled,
    hintLegend: config.hintLegend,
  };
}

// Стара пласка форма ({question, answers}, до багатопитальної версії) —
// виродковий випадок нової: одне питання без явного id. Нормалізується тут
// (не в БД), і grade.ts, і sanitize.ts викликають цю саму функцію — той самий
// принцип спільного імпорту з sanitize.ts, що вже є для BLANK_RE.
// Порожній варіант відповіді (незаповнений рядок "Варіант відповіді" у
// конструкторі) не повинен ні зараховуватись у isCorrect (grade.ts), ні
// з'являтись у склеєному через " / " списку (table-fill.tsx тип "Bonnes
// réponses" тощо) — toleranntний читач і для вже збережених старих даних з
// такою порожньою варіацією (точкова причина, не потребує редагування
// вчителькою).
function nonEmptyAnswers(answers: string[]): string[] {
  return answers.filter((a) => a.trim().length > 0);
}

export function getOpenAnswerQuestions(config: OpenAnswerConfig): OpenAnswerQuestion[] {
  if (config.questions?.length) {
    return config.questions.map((q) => ({ ...q, answers: nonEmptyAnswers(q.answers) }));
  }
  const legacy = config as unknown as { question?: string; answers?: string[] };
  if (legacy.question !== undefined) {
    return [{ id: "legacy", question: legacy.question, answers: nonEmptyAnswers(legacy.answers ?? []) }];
  }
  return [];
}

// Пілот системи балів (див. resolveTrueFalsePoints) — дефолт 1.
export function resolveOpenAnswerPoints(question: OpenAnswerQuestion): number {
  return question.points ?? 1;
}

export function sanitizeOpenAnswer(config: OpenAnswerConfig): OpenAnswerPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    questions: getOpenAnswerQuestions(config).map((q) => ({
      id: q.id,
      question: q.question,
      points: resolveOpenAnswerPoints(q),
      imageUrl: q.imageUrl,
      audioUrl: q.audioUrl,
      hint: q.hint,
    })),
    hintLegend: config.hintLegend,
  };
}

// Рядок без лівої чи правої частини (незаповнений у конструкторі) — не
// показується студенту і не враховується в балах. Спільне джерело для
// sanitizeTableFill і gradeTableFill (grade.ts) — той самий принцип, що
// getMatchingPairs: обидва завжди пропускають РІВНО ті самі рядки.
export function getTableFillRows(config: TableFillConfig): TableFillRow[] {
  return config.rows.filter((r) => r.left.trim() && r.right.trim());
}

// Пілот системи балів, Група B (див. resolveTrueFalsePoints) — дефолт 1.
export function resolveTableFillPoints(row: TableFillRow): number {
  return row.points ?? 1;
}

// columnLabels — обов'язкове поле в типі TableFillConfig, але вправи,
// створені в обхід звичайної форми (напр. масове створення зі словника до
// виправлення task-config-builder.ts), могли зберегтись без нього —
// дефолт тут захищає й уже наявні в БД такі вправи, не лише нові.
export function resolveTableFillColumnLabels(config: TableFillConfig): [string, string] {
  return config.columnLabels ?? ["Французька", "Переклад"];
}

export function sanitizeTableFill(config: TableFillConfig): TableFillPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    columnLabels: resolveTableFillColumnLabels(config),
    rows: getTableFillRows(config).map((r) => ({
      id: r.id,
      left: r.leftHidden ? null : r.left,
      right: r.rightHidden ? null : r.right,
      points: resolveTableFillPoints(r),
      // normalizePartOfSpeech — той самий легасі-ключ "adverbe_locution" ->
      // "adverbe" і невідомі/порожні значення -> null, що вже вокабуляр.
      partOfSpeech: normalizePartOfSpeech(r.partOfSpeech),
    })),
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
  };
}

// Пілот системи балів (див. resolveTrueFalsePoints) — дефолт 1.
export function resolveImageMatchPoints(item: ImageMatchItem): number {
  return item.points ?? 1;
}

export function sanitizeImageMatch(config: ImageMatchConfig, seed: string): ImageMatchPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    items: config.items.map((i) => ({
      id: i.id,
      imageUrl: i.imageUrl,
      points: resolveImageMatchPoints(i),
    })),
    bank: deterministicShuffle(config.items.map((i) => i.name), seed),
  };
}

// Скоуп для практики "Робота над помилками" (частина 6, хвиля 1) — той
// самий принцип, що sanitizeDragDropForPractice/sanitizeMatchingForPractice:
// bank тут СПІЛЬНИЙ пул назв, прив'язка назви до картинки — секрет, тож
// лише сервер (повний config) може звузити його до назв САМЕ items
// itemIds, без зайвих дистракторів з інших, уже виправлених/непрактикованих
// картинок.
export function sanitizeImageMatchForPractice(
  config: ImageMatchConfig,
  itemIds: string[],
  seed: string
): ImageMatchPublic {
  const idSet = new Set(itemIds);
  const items = config.items.filter((i) => idSet.has(i.id));
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    items: items.map((i) => ({ id: i.id, imageUrl: i.imageUrl, points: resolveImageMatchPoints(i) })),
    bank: deterministicShuffle(items.map((i) => i.name), seed),
  };
}

// Той самий пілот, що resolveTrueFalsePoints — дефолт 1. На рівні РЯДКА
// (не клітинки, той самий компроміс, що resolveTableFillPoints).
export function resolveCheckboxGridPoints(row: CheckboxGridRow): number {
  return row.points ?? 1;
}

export function sanitizeCheckboxGrid(config: CheckboxGridConfig): CheckboxGridPublic {
  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    columns: config.columns,
    rows: config.rows.map((r) => ({
      id: r.id,
      label: r.label,
      points: resolveCheckboxGridPoints(r),
    })),
  };
}

// Той самий пілот, що resolveImageMatchPoints — дефолт 1, на рівні елемента
// (тут кожен елемент самодостатній, немає групування по "рядку").
export function resolveChronologicalOrderPoints(item: ChronologicalOrderItem): number {
  return item.points ?? 1;
}

export function sanitizeChronologicalOrder(
  config: ChronologicalOrderConfig,
  seed: string
): ChronologicalOrderPublic {
  const hint = config.hint?.trim();
  return {
    instructions: config.instructions,
    ...(hint ? { hint } : {}),
    hintsReducePoints: !!config.hintsReducePoints,
    hintLegend: config.hintLegend,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    mode: config.mode,
    // Перемішуємо самі елементи (не окремий "банк", як image_match) — тут
    // немає окремого набору відповідей, порядок показу і є тим, що
    // приховує правильну хронологію.
    items: deterministicShuffle(
      config.items.map((i) => ({
        id: i.id,
        content: i.content,
        text: i.text,
        points: resolveChronologicalOrderPoints(i),
      })),
      seed,
      (item) => item.id
    ),
  };
}

// Часткові бали за пропуск (не на всю вправу) — один спільний коефіцієнт,
// не масив (на відміну від MatchingPair.points — тут немає структурної
// адресації окремого пропуску, як і немає в FillBlankConfig).
export function resolveKaraokePoints(config: KaraokeConfig): number {
  return config.pointsPerGap ?? 1;
}

// tokens -> маска (null на позиціях пропуску), той самий принцип, що
// sanitizeLetterGaps.chars. gapOptions ("вибір") — правильне слово + до 2
// відволікачів з ІНШИХ пропусків цієї ж пісні (пул рахуємо один раз, не на
// кожен пропуск окремо), перемішані — сама наявність правильної відповіді
// серед options НЕ видає, яка саме правильна (порядок randomized).
export function sanitizeKaraoke(config: KaraokeConfig, seed: string): KaraokePublic {
  const allGapWords = config.lines.flatMap((line) => line.gapTokenIndices.map((i) => line.tokens[i]));

  return {
    instructions: config.instructions,
    subInstructions: config.subInstructions,
    subInstructionsEn: config.subInstructionsEn,
    videoUrl: config.videoUrl,
    answerMode: config.answerMode,
    pauseOnGap: config.pauseOnGap,
    pointsPerGap: resolveKaraokePoints(config),
    lines: config.lines.map((line, lineIndex) => ({
      start: line.start,
      end: line.end,
      tokens: line.tokens.map((t, i) => (line.gapTokenIndices.includes(i) ? null : t)),
      // seed на кожен пропуск — task seed + індекс рядка + індекс пропуску
      // в рядку (той самий принцип, що letter_rearrangement — немає
      // власного id на окремий gap, позиція стабільна для того самого
      // task.config); ДВА окремих суфікси (distractors/order) — обрання
      // відволікачів і фінальний порядок карток НЕ повинні корелювати між
      // собою через той самий seed.
      gapOptions:
        config.answerMode === "choice"
          ? line.gapTokenIndices.map((i, gapIndex) => {
              const correct = line.tokens[i];
              const gapSeed = `${seed}:${lineIndex}:${gapIndex}`;
              const distractors = deterministicShuffle(
                allGapWords.filter((w) => w !== correct),
                `${gapSeed}:distractors`
              ).slice(0, 2);
              return deterministicShuffle([correct, ...distractors], `${gapSeed}:order`);
            })
          : undefined,
    })),
  };
}

// seed — задача-виправлення "hydration mismatch": task.id (стабільний,
// той самий на сервері й клієнті для ОДНОГО й того самого завдання) —
// кожен викликач (exercise-block.tsx/page.tsx/scene-error-review.ts)
// передає його сюди, не вигадує власний. Типи без власного shuffle
// (fill_blank/letter_gaps/multiple_choice/word_choice/word_search/
// crossword/true_false/listening/open_answer/table_fill/checkbox_grid)
// seed просто ігнорують — параметр обов'язковий тут заради ОДНАКОВОГО
// сигнатурного контракту для switch, не тому що кожна гілка його читає.
export function sanitizeConfigForStudent(
  type: GradableTaskType,
  config: Record<string, unknown>,
  seed: string
): Record<string, unknown> {
  switch (type) {
    case "fill_blank":
      return sanitizeFillBlank(config as unknown as FillBlankConfig);
    case "letter_gaps":
      return sanitizeLetterGaps(config as unknown as LetterGapsConfig);
    case "letter_rearrangement":
      return sanitizeLetterRearrangement(config as unknown as LetterRearrangementConfig, seed);
    case "multiple_choice":
      return sanitizeMultipleChoice(config as unknown as MultipleChoiceConfig);
    case "word_choice":
      return sanitizeWordChoice(config as unknown as WordChoiceConfig);
    case "word_search":
      return sanitizeWordSearch(config as unknown as WordSearchConfig);
    case "crossword":
      return sanitizeCrossword(config as unknown as CrosswordConfig);
    case "true_false":
      return sanitizeTrueFalse(config as unknown as TrueFalseConfig);
    case "matching":
      return sanitizeMatching(config as unknown as MatchingConfig, seed);
    case "listening":
      return sanitizeListening(config as unknown as ListeningConfig);
    case "reorder":
      return sanitizeReorder(config as unknown as ReorderConfig, seed);
    case "drag_drop":
      return sanitizeDragDrop(config as unknown as DragDropConfig, seed);
    case "sort_columns":
      return sanitizeSortColumns(config as unknown as SortColumnsConfig, seed);
    case "open_answer":
      return sanitizeOpenAnswer(config as unknown as OpenAnswerConfig);
    case "table_fill":
      return sanitizeTableFill(config as unknown as TableFillConfig);
    case "checkbox_grid":
      return sanitizeCheckboxGrid(config as unknown as CheckboxGridConfig);
    case "image_match":
      return sanitizeImageMatch(config as unknown as ImageMatchConfig, seed);
    case "chronological_order":
      return sanitizeChronologicalOrder(config as unknown as ChronologicalOrderConfig, seed);
    case "karaoke":
      return sanitizeKaraoke(config as unknown as KaraokeConfig, seed);
    default:
      return assertNeverGradableType(type);
  }
}
