import { stripArticle } from "./exercises/article";
import { normalizeWordForMatch } from "./vocab-match";
import { firstVocabVariant, collectSceneVocab, type VocabItem } from "./vocab";

// "Додати слова з інших сцен" (review-scene vocab picker) — чисті функції,
// без "use client"/"use server", щоб і клієнтський діалог (vocab-picker-
// dialog.tsx), і серверний читальний екшен (vocab-picker-actions.ts), і
// pure-function тест (vocab-picker.test.ts) ділили ОДНУ логіку ключа/
// мерджу, а не три копії.

// Ключ зіставлення слова для "вже додано"/дублікатів між сценами: той самий
// normalizeWordForMatch, що вже матчить вокабуляр у тексті (vocab-match.ts),
// плюс firstVocabVariant (бере лише перший кома-варіант — vocab.ts, той
// самий принцип, що ImportVocabPanel) і stripArticle (article.ts, вже
// покриває le/la/les/l'/un/une/des/du/de la/de l' — той самий список, що
// задача явно просить, плюс du/de la/de l', якими нехтувати нема підстав).
export function vocabMatchKey(word: string): string {
  return normalizeWordForMatch(stripArticle(firstVocabVariant(word)).word);
}

// Рядок діалогу з позначкою "лише для вокабуляру" (vocabOnly: true,
// speaker/text порожні) — носій слів, доданих через цей пікер, замість
// типової репліки скрипту. Generic, не прив'язаний до конкретного Line-типу
// клієнта (dialogue-state.tsx) чи серверного DialogueEntry (студентська
// сторінка) — обидва структурно відповідають цьому мінімуму.
export function isVocabOnlyLine<L extends { vocabOnly?: boolean }>(line: L): boolean {
  return line.vocabOnly === true;
}

// Усі ключі слів, що вже є в dialogue (будь-якого рядка, не лише
// vocabOnly) — для "Вже додано"/блокування дублікатів. Порожні word
// ігноруються (той самий фільтр, що dialogueToSave у dialogue-editor.tsx).
export function collectExistingVocabKeys<L extends { vocab: VocabItem[] }>(lines: L[]): Set<string> {
  const keys = new Set<string>();
  for (const line of lines) {
    for (const v of line.vocab) {
      if (v.word.trim()) keys.add(vocabMatchKey(v.word));
    }
  }
  return keys;
}

// Поля одного обраного/вручну доданого слова в пікері — підмножина
// VocabItem, без id (генерується при мерджі) і без translatedForm(s)
// (пікер не читає переклад репліки-джерела, той механізм тут немає сенсу).
export type VocabPick = {
  word: string;
  translation: string;
  partOfSpeech?: string | null;
  note?: string;
  image_url?: string;
};

// Мердж обраних слів у vocabOnly-рядок — якщо такий уже є в lines, нові
// слова ДОДАЮТЬСЯ до його vocab[] (не створюють другий рядок); інакше новий
// рядок додається в кінець. Дублікати (за vocabMatchKey, уже присутні в
// БУДЬ-ЯКОМУ рядку сцени, не лише vocabOnly) пропускаються мовчки — те саме
// для дублікатів УСЕРЕДИНІ самого picks (той самий ключ обрано з кількох
// джерел-сцен одразу, оборона в глибину — UI-шар пікера сам блокує такий
// вибір, але мердж не покладається лише на це). makeEmptyLine — викликач
// сам вирішує форму "порожнього" рядка свого Line-типу (speaker/text/
// vocab/vocabOnly встановлює ця функція поверх, решта полів — викликача).
export function mergeVocabIntoDialogue<
  L extends { speaker: string; text: string; vocab: VocabItem[]; vocabOnly?: boolean },
>(lines: L[], picks: VocabPick[], makeEmptyLine: () => Omit<L, "speaker" | "text" | "vocab" | "vocabOnly">): {
  lines: L[];
  addedCount: number;
} {
  const existingKeys = collectExistingVocabKeys(lines);
  const seenNew = new Set<string>();
  const toAdd: VocabItem[] = [];

  for (const pick of picks) {
    if (!pick.word.trim()) continue;
    const key = vocabMatchKey(pick.word);
    if (existingKeys.has(key) || seenNew.has(key)) continue;
    seenNew.add(key);
    toAdd.push({
      id: crypto.randomUUID(),
      word: pick.word,
      translation: pick.translation,
      partOfSpeech: (pick.partOfSpeech ?? null) as VocabItem["partOfSpeech"],
      note: pick.note,
      image_url: pick.image_url,
    });
  }

  if (toAdd.length === 0) return { lines, addedCount: 0 };

  const vocabOnlyIndex = lines.findIndex((line) => isVocabOnlyLine(line));
  if (vocabOnlyIndex === -1) {
    const newLine = { ...makeEmptyLine(), speaker: "", text: "", vocab: toAdd, vocabOnly: true } as L;
    return { lines: [...lines, newLine], addedCount: toAdd.length };
  }

  const updated = lines.map((line, i) =>
    i === vocabOnlyIndex ? { ...line, vocab: [...line.vocab, ...toAdd] } : line
  );
  return { lines: updated, addedCount: toAdd.length };
}

// "Імпорт із субтитрів відео замінити скрипт"/"Замінити наявні репліки" —
// обидва шляхи будують НОВИЙ масив lines і повністю ним заміняють старий;
// vocabOnly-рядок (без реального французького тексту, тож ніколи не
// матчиться жодному новому рядку за текстом) інакше мовчки губиться.
// Дописуємо його в кінець нового масиву — порядок vocabOnly-рядка серед
// інших ніколи не рендериться як "репліка", тож позиція в масиві не
// впливає на вигляд скрипту.
export function preserveVocabOnlyLines<L extends { vocabOnly?: boolean }>(prevLines: L[], newLines: L[]): L[] {
  const vocabOnly = prevLines.filter((line) => isVocabOnlyLine(line));
  if (vocabOnly.length === 0) return newLines;
  return [...newLines, ...vocabOnly];
}

// Лексика ОДНІЄЇ сцени-джерела для пікера — number у порядку курсу (1-based
// позиція в ПОВНОМУ, невідфільтрованому списку сцен курсу, той самий
// порядок, що бачить учителька на сторінці курсу/рейці сцен).
export type SourceSceneVocab = {
  sceneId: string;
  sceneTitle: string;
  sceneNumber: number;
  items: VocabPick[];
};

// Будує по-сценний (НЕ змерджений між сценами) список лексики — задача
// явно вимагає не зливати через collectSceneVocab одразу, бо "перше
// входження виграє" там мовчки загубило б альтернативний переклад того
// самого слова з іншої сцени. Сцени без жодного слова словника (vocab
// порожній) відфільтровуються тут-таки (порожню групу нема що показувати в
// пікері — той самий принцип, що "групи без видимих рядків приховані").
export function buildSourceSceneVocab(
  scenes: { id: string; title: string; dialogue: unknown }[],
  currentSceneId: string
): SourceSceneVocab[] {
  const numberById = new Map(scenes.map((s, i) => [s.id, i + 1]));
  const result: SourceSceneVocab[] = [];

  for (const scene of scenes) {
    if (scene.id === currentSceneId) continue;
    const vocab = collectSceneVocab((scene.dialogue ?? []) as { vocab?: VocabItem[] }[]);
    if (vocab.length === 0) continue;
    result.push({
      sceneId: scene.id,
      sceneTitle: scene.title,
      sceneNumber: numberById.get(scene.id) ?? 0,
      items: vocab.map((v) => ({
        word: v.word,
        translation: v.translation,
        partOfSpeech: v.partOfSpeech,
        note: v.note,
        image_url: v.image_url,
      })),
    });
  }

  return result;
}
