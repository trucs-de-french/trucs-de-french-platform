import type { DelfResourceLevel, DelfResourceSkill } from "@/lib/delf/resources-types";
import { levelsFromAndAbove } from "./level-helpers";

export const BULK_UPLOAD_MAX_FILES = 50;

// Натуральне (numeric-aware) сортування за ім'ям файлу — "2" перед "10"
// (задача "bulk upload"): Intl.Collator з numeric:true — вбудований,
// локаль-незалежний спосіб, без ручного парсингу цифрових підрядків.
const NATURAL_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function sortFilesNaturally(files: File[]): File[] {
  return [...files].sort((a, b) => NATURAL_COLLATOR.compare(a.name, b.name));
}

// Назва uk за замовчуванням з імені файлу: прибрати .pdf, підкреслення/
// дефіси -> пробіл, схлопнути повтори пробілів, обрізати, велика перша
// літера. fr/en лишаються порожніми (задача, п.2).
export function deriveTitleFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.pdf$/i, "");
  const spaced = withoutExt
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!spaced) return fileName;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export type LevelPresetValue = "all" | "a1" | "a2" | "b1" | "b2";

export const LEVEL_PRESET_OPTIONS: { value: LevelPresetValue; label: string }[] = [
  { value: "all", label: "Усі рівні" },
  { value: "a1", label: "A1 і вище" },
  { value: "a2", label: "A2 і вище" },
  { value: "b1", label: "B1 і вище" },
  { value: "b2", label: "B2" },
];

export function levelPresetToLevels(preset: LevelPresetValue): DelfResourceLevel[] {
  if (preset === "all") return [];
  if (preset === "b2") return ["B2"];
  const fromLevel = preset.toUpperCase() as DelfResourceLevel;
  return levelsFromAndAbove(fromLevel);
}

export const SKILL_PRESET_OPTIONS: { value: DelfResourceSkill | "none"; label: string }[] = [
  { value: "none", label: "Без навички" },
  { value: "CO", label: "CO" },
  { value: "CE", label: "CE" },
  { value: "PE", label: "PE" },
  { value: "PO", label: "PO" },
];

// Обмежує одночасні воркери (задача "run at most 3 uploads in parallel") —
// результати лишаються у ВХІДНОМУ порядку (results[i] відповідає items[i]),
// незалежно від порядку фактичного завершення.
export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;
  async function runner() {
    while (nextIndex < items.length) {
      const i = nextIndex++;
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner));
  return results;
}
