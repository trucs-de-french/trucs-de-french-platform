import type { CompetenceCode, CompetenceScore } from "@/lib/delf/results-data";

// Плоскі, серіалізовні типи передані з серверного delf-results-tab.tsx
// у клієнтський delf-results-switch.tsx (і далі вниз) — жодного
// SupabaseClient/async усередині клієнтських файлів.
export type TestRow = {
  kind: string;
  testNumber: number;
  title: string;
  competences: Record<CompetenceCode, CompetenceScore>;
  totalScore: number | null;
  totalMax: number;
  status: "passed" | "failed" | "in_progress";
  isExamComplete: boolean;
};

export type ExerciseRow = {
  exerciseNumber: number;
  attemptsCount: number;
  latestScore: number;
  latestMax: number;
  previousScore: number | null;
  href: string;
};
