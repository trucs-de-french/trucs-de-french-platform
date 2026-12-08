import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { SavedWordSourceEntry } from "./saved-words";
import type { PartOfSpeech } from "@/lib/vocab-categories";
import { isWeak } from "@/lib/cabinet/word-training";

// Усе, що торкається Supabase server-клієнта (next/headers), живе ЛИШЕ
// тут — import "server-only" провалює збірку з чітким повідомленням,
// якщо якийсь клієнтський файл раптом імпортує цей модуль напряму
// (замість чистого saved-words.ts чи серверних дій у actions.ts).

// Для SavedWordsProvider (сторінка сцени) — які слова студент уже зберіг
// із конкретного джерела, з id (щоб "Прибрати" міг видалити рядок без
// додаткового запиту) і поточним перекладом (щоб показати його одразу,
// без повторного читання з БД).
export async function listSavedWordsForSource(sourceId: string): Promise<SavedWordSourceEntry[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("saved_words")
    .select("id, word_key, translation, part_of_speech")
    .eq("user_id", user.id)
    .eq("source_id", sourceId);

  return (data ?? []).map((row) => {
    const r = row as {
      id: string;
      word_key: string;
      translation: string | null;
      part_of_speech: PartOfSpeech | null;
    };
    return { id: r.id, wordKey: r.word_key, translation: r.translation, partOfSpeech: r.part_of_speech };
  });
}

export type ReviewWord = { id: string; word: string; translation: string | null };

// Аудитом (BILAN-редизайн) визначено найдешевше ЧЕСНЕ джерело "Mots à
// revoir": word_training_stats.isWeak() по словах, збережених ІЗ ЦІЄЇ
// сцени (saved_words.source_id) — жодної нової таблиці/колонки. Слова без
// жодного рядка статистики (ще не тренували) НЕ потрапляють у список
// (isWeak(null) === false) — "на повторення" означає "студент тренував і
// помилявся", не "новий", той самий принцип, що word-training.ts.
const MAX_REVIEW_WORDS = 6;

// Чим менша точність (accuracy), тим "слабше" слово; lastCorrect===false
// (щойно помилився) — найслабше з усіх, попереду будь-якої ratio-різниці
// (той самий пріоритет, що isWeak сам надає last_correct).
function weaknessScore(stats: { attempts: number; correct: number; lastCorrect: boolean | null }): number {
  if (stats.lastCorrect === false) return -1;
  return stats.attempts > 0 ? stats.correct / stats.attempts : 1;
}

export async function listReviewWordsForScene(sceneId: string): Promise<ReviewWord[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: wordRows } = await supabase
    .from("saved_words")
    .select("id, word, translation")
    .eq("user_id", user.id)
    .eq("source_type", "scene")
    .eq("source_id", sceneId);
  const words = (wordRows ?? []) as { id: string; word: string; translation: string | null }[];
  if (words.length === 0) return [];

  const { data: statsRows, error: statsError } = await supabase
    .from("word_training_stats")
    .select("saved_word_id, attempts, correct, last_correct")
    .eq("user_id", user.id)
    .in(
      "saved_word_id",
      words.map((w) => w.id)
    );
  // Таблиця недоступна (міграція 0070 ще не застосована) — та сама тиха
  // поведінка, що isUndefinedTableError у train/actions.ts: порожній
  // список, не падіння сторінки сцени.
  if (statsError) return [];

  const statsByWordId = new Map<string, { attempts: number; correct: number; lastCorrect: boolean | null }>();
  for (const row of statsRows ?? []) {
    statsByWordId.set(row.saved_word_id as string, {
      attempts: row.attempts as number,
      correct: row.correct as number,
      lastCorrect: row.last_correct as boolean | null,
    });
  }

  const weak = words
    .map((w) => ({ word: w, stats: statsByWordId.get(w.id) ?? null }))
    .filter(
      (
        entry
      ): entry is { word: (typeof words)[number]; stats: { attempts: number; correct: number; lastCorrect: boolean | null } } =>
        isWeak(entry.stats ? { ...entry.stats, lastTrainedAt: null } : null)
    );

  weak.sort((a, b) => weaknessScore(a.stats) - weaknessScore(b.stats));

  return weak.slice(0, MAX_REVIEW_WORDS).map((entry) => ({
    id: entry.word.id,
    word: entry.word.word,
    translation: entry.word.translation,
  }));
}
