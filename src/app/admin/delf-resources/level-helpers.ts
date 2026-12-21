import { DELF_RESOURCE_LEVELS, type DelfResourceLevel } from "@/lib/delf/resources-types";

// "Від цього рівня й вище" — напр. B1 -> [B1, B2]. DELF_RESOURCE_LEVELS
// лишається єдиним порядком правди (A1 < A2 < B1 < B2).
export function levelsFromAndAbove(level: DelfResourceLevel): DelfResourceLevel[] {
  const index = DELF_RESOURCE_LEVELS.indexOf(level);
  if (index === -1) return [level];
  return DELF_RESOURCE_LEVELS.slice(index);
}

// Підпис рядка файлу: [] означає "усі рівні".
export function levelsSummary(levels: DelfResourceLevel[]): string {
  return levels.length === 0 ? "Усі рівні" : levels.join(", ");
}

// Читабельний підпис для рядка файлу (задача "readable levels in the
// meta line"): [] -> "Усі рівні"; суцільний діапазон від якогось рівня ДО
// САМОГО B2 (найвищого в DELF_RESOURCE_LEVELS) -> "{рівень} і вище" (напр.
// B1 -> "B1 і вище"); інакше (розрив або верхня межа не B2) — явний список
// у канонічному порядку A1<A2<B1<B2, напр. "A1, B1".
export function levelsDisplayText(levels: DelfResourceLevel[]): string {
  if (levels.length === 0) return "Усі рівні";

  const indices = levels.map((l) => DELF_RESOURCE_LEVELS.indexOf(l)).sort((a, b) => a - b);
  const reachesTop = indices[indices.length - 1] === DELF_RESOURCE_LEVELS.length - 1;
  const isContiguous = indices.every((idx, i) => i === 0 || idx === indices[i - 1] + 1);

  if (reachesTop && isContiguous) {
    return `${DELF_RESOURCE_LEVELS[indices[0]]} і вище`;
  }
  return indices.map((idx) => DELF_RESOURCE_LEVELS[idx]).join(", ");
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}
