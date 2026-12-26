import Link from "next/link";
import { Lock, Check, RotateCcw } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { fetchPublishedDelfTestNumbers, computeUnlockedTestNumbers } from "@/lib/delf/test-visibility";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

// Фіксований розмір сітки курсу — узгоджено з користувачем ("набір з 30
// повних тестів"). Картки показуються всі 30 одразу, навіть якщо контент
// для якогось номера ще не авторений (такий номер просто лишається
// заблокованим, див. unlockedTestNumbers нижче).
const TOTAL_TESTS = 30;

type CardStatus = "locked" | "not_started" | "passed" | "failed";

// ТИМЧАСОВА евристика: середній score (0-100) усіх спроб студента в межах
// тесту, поріг 50%. Це НЕ офіційна DELF-агрегація CO/CE/PE/PO у /25 на
// секцію (для цього немає офіційної сітки CO/CE, лише PE) — коли дійдемо до
// реальних Examen-результатів, замінити на правильний розрахунок.
const PASS_THRESHOLD = 50;

export async function DelfTestGrid({ productId, lang }: { productId: string; lang: UiLang }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // "Доступний" (не заблокований) тест = опубліковано вчителем І має
  // реально авторений контент — спільна логіка test-visibility.ts
  // (той самий код, що tests/[testNumber]/page.tsx для редіректу із
  // замкненого тесту).
  const [publishedTestNumbers, { data: tasks }, { data: taskGroups }] = await Promise.all([
    fetchPublishedDelfTestNumbers(supabase, productId),
    supabase
      .from("tasks")
      .select("id, delf_test_number")
      .eq("product_id", productId)
      .eq("delf_kind", "test")
      .not("delf_test_number", "is", null)
      .is("material_id", null)
      .returns<{ id: string; delf_test_number: number }[]>(),
    supabase
      .from("task_groups")
      .select("id, delf_test_number")
      .eq("product_id", productId)
      .eq("delf_kind", "test")
      .not("delf_test_number", "is", null)
      .returns<{ id: string; delf_test_number: number }[]>(),
  ]);

  const hasContentTestNumbers = new Set<number>([
    ...(tasks ?? []).map((t) => t.delf_test_number),
    ...(taskGroups ?? []).map((g) => g.delf_test_number),
  ]);
  const unlockedTestNumbers = computeUnlockedTestNumbers(hasContentTestNumbers, publishedTestNumbers);

  const taskIds = (tasks ?? []).map((t) => t.id);

  const { data: progressRows } =
    user && taskIds.length > 0
      ? await supabase
          .from("progress")
          .select("task_id, score")
          .eq("user_id", user.id)
          .in("task_id", taskIds)
          .returns<{ task_id: string; score: number | null }[]>()
      : { data: [] as { task_id: string; score: number | null }[] };

  const scoreByTask = new Map((progressRows ?? []).map((p) => [p.task_id, p.score]));

  const scoresByTest = new Map<number, number[]>();
  for (const task of tasks ?? []) {
    if (!scoreByTask.has(task.id)) continue; // ще не спробована
    const scores = scoresByTest.get(task.delf_test_number) ?? [];
    scores.push(scoreByTask.get(task.id) ?? 0);
    scoresByTest.set(task.delf_test_number, scores);
  }

  function statusFor(testNumber: number): { status: CardStatus; avg?: number } {
    if (!unlockedTestNumbers.has(testNumber)) return { status: "locked" };
    const scores = scoresByTest.get(testNumber);
    if (!scores || scores.length === 0) return { status: "not_started" };
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    return { status: avg >= PASS_THRESHOLD ? "passed" : "failed", avg };
  }

  const STATUS_CLASS: Record<CardStatus, string> = {
    locked: "delf-course-test-card--locked",
    not_started: "delf-course-test-card--notstarted",
    passed: "delf-course-test-card--passed",
    failed: "delf-course-test-card--failed",
  };

  return (
    <div className="delf-course-panel delf-course-test-panel">
      <div className="delf-course-test-grid">
        {Array.from({ length: TOTAL_TESTS }, (_, i) => i + 1).map((n) => {
          const { status, avg } = statusFor(n);
          const cardClassName = `delf-course-card delf-course-test-card ${STATUS_CLASS[status]}`;

          if (status === "locked") {
            return (
              <div key={n} className={cardClassName} aria-label={t(lang, "delf.testGrid.lockedAria", { n })}>
                <Lock size={18} className="delf-course-test-lock" aria-hidden="true" />
                <span className="delf-course-test-num">{n}</span>
              </div>
            );
          }

          // Іконка статусу (п.4: "status must not be conveyed by colour
          // alone") — Check/RotateCcw у кутку плитки, та сама інформація,
          // що й aria-label нижче, для скрінрідерів.
          const statusIcon =
            status === "passed" ? (
              <Check size={16} className="delf-course-test-status-icon" aria-hidden="true" />
            ) : status === "failed" ? (
              <RotateCcw size={16} className="delf-course-test-status-icon" aria-hidden="true" />
            ) : null;
          const statusAria =
            status === "passed"
              ? t(lang, "delf.testGrid.passedAria", { n })
              : status === "failed"
                ? t(lang, "delf.testGrid.failedAria", { n })
                : undefined;

          return (
            <Link key={n} href={`/courses/${productId}/tests/${n}`} className={cardClassName} aria-label={statusAria}>
              {statusIcon}
              <span className="delf-course-test-label" aria-hidden="true">
                {t(lang, "delf.testGrid.label")}
              </span>
              <span className="delf-course-test-num">{n}</span>
              {avg !== undefined && <span className="delf-course-test-score">{Math.round(avg)}%</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
