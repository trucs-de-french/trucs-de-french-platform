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

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}
