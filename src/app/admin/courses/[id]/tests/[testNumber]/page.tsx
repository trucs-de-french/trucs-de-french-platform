import Link from "next/link";
import { Trash2 } from "lucide-react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fetchGroupMemberTasks, resolveGroupMaxPoints, resolveMaxPoints } from "@/app/admin/block-points";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS, EXAM_STRUCTURE, type ExamSection } from "@/lib/delf/exam-structure";
import type { DelfLevel } from "@/lib/delf/evaluation-grids";
import { deleteTest, toggleTestPublish } from "@/app/admin/tests/actions";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmForm } from "@/components/confirm-form";
import { BUTTON_PRIMARY, BUTTON_SECONDARY, BUTTON_WARNING, BUTTON_DANGER } from "@/lib/button-styles";
import { ADMIN_PAGE_TITLE, H2_TEXT, BREADCRUMB_LINK, HINT_TEXT } from "@/lib/typography-styles";
import { TestSectionDragList } from "./test-section-drag-list";

type DelfKind = "test" | "examen_blanc";
const VALID_LEVELS: readonly string[] = ["A1", "A2", "B1", "B2"];

// Сторінка ОДНОГО DELF-тесту (номер 1-30) чи ОДНОГО examen blanc (номер
// 1-5, задача "add 5 examens blancs, separate from the 30 tests") — та сама
// сторінка, параметризована ?kind=examen_blanc (не окремий маршрут, задача
// "card opens the same editor as an ordinary test"), той самий принцип, що
// сторінка сцени фільму, лише замість однієї спільної послідовності задач
// тут ЧОТИРИ незалежні секції (CO/CE/PE/PO, EXAM_SECTIONS), кожна зі своїм
// власним order_index-скоупом (task-order.ts), тепер додатково скоупованим
// і за kind — номери 1-30 (звичайні тести) і 1-5 (examens blancs)
// перетинаються, delf_kind на tasks/task_groups і kind на delf_tests
// (0082_delf_exam_blanc_kind.sql) розрізняють їх.
export default async function AdminTestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; testNumber: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { id: productId, testNumber: testNumberParam } = await params;
  const { kind: kindParam } = await searchParams;
  const testNumber = Number(testNumberParam);
  const kind: DelfKind = kindParam === "examen_blanc" ? "examen_blanc" : "test";
  const maxTestNumber = kind === "examen_blanc" ? 5 : 30;
  if (!Number.isInteger(testNumber) || testNumber < 1 || testNumber > maxTestNumber) notFound();

  const supabase = await createClient();

  const [{ data: product }, { data: tasks }, { data: taskGroups }, { data: delfTest }] =
    await Promise.all([
      supabase.from("products").select("id, title, type, level").eq("id", productId).single(),
      supabase
        .from("tasks")
        .select("id, type, title, config, order_index, delf_section")
        .eq("product_id", productId)
        .eq("delf_test_number", testNumber)
        .eq("delf_kind", kind)
        .order("order_index"),
      supabase
        .from("task_groups")
        .select(
          "id, title, content_type, points_mode, flat_points, order_index, delf_section"
        )
        .eq("product_id", productId)
        .eq("delf_test_number", testNumber)
        .eq("delf_kind", kind)
        .order("order_index"),
      supabase
        .from("delf_tests")
        .select("is_published")
        .eq("product_id", productId)
        .eq("test_number", testNumber)
        .eq("kind", kind)
        .maybeSingle(),
    ]);
  const isTestPublished = delfTest?.is_published ?? false;

  // type !== "delf" — сторінка тесту не має сенсу для фільмів (немає
  // delf_section/delf_test_number), той самий guard, що isFilm на сторінці
  // курсу.
  if (!product || product.type !== "delf") notFound();

  const memberTasksByGroup = await fetchGroupMemberTasks(
    supabase,
    (taskGroups ?? []).map((g) => g.id)
  );

  type Row =
    | {
        kind: "task";
        id: string;
        type: string;
        title: string;
        config: Record<string, unknown> | null;
        order_index: number;
      }
    | {
        kind: "group";
        id: string;
        title: string | null;
        content_type: string;
        order_index: number;
        maxPoints: number;
      };

  // Групуємо за секцією ПІСЛЯ мержу задач+блоків (не до) — той самий
  // принцип сортування за спільним order_index, що на сторінці сцени, лише
  // застосований чотири рази (по одному на секцію), бо кожна секція має
  // власну незалежну послідовність.
  const rowsBySection: Record<ExamSection, Row[]> = { CO: [], CE: [], PE: [], PO: [] };
  for (const t of tasks ?? []) {
    const section = t.delf_section as ExamSection | null;
    if (section && section in rowsBySection) {
      rowsBySection[section].push({ kind: "task", ...t });
    }
  }
  for (const g of taskGroups ?? []) {
    const section = g.delf_section as ExamSection | null;
    if (section && section in rowsBySection) {
      rowsBySection[section].push({
        kind: "group",
        ...g,
        maxPoints: resolveGroupMaxPoints(g, memberTasksByGroup[g.id] ?? []),
      });
    }
  }
  for (const section of EXAM_SECTIONS) {
    rowsBySection[section].sort((a, b) => a.order_index - b.order_index);
  }

  // Задача "show for each section the sum of points N з 25, and the
  // section duration for the product level" — попередження, нічого не
  // блокує (сума може не збігатись із 25, якщо секція ще не заповнена чи
  // переповнена — вчителька сама вирішує, коли це виправити).
  function sectionPoints(section: ExamSection): number {
    return rowsBySection[section].reduce(
      (sum, row) => sum + (row.kind === "task" ? resolveMaxPoints(row.type, row.config) : row.maxPoints),
      0
    );
  }
  const level = product.level && VALID_LEVELS.includes(product.level) ? (product.level as DelfLevel) : null;
  const timing = level ? EXAM_STRUCTURE[level] : null;

  const title = kind === "examen_blanc" ? `Examen blanc № ${testNumber}` : `Тест ${testNumber}`;

  return (
    <div>
      <Link href={`/admin/courses/${productId}#tasks`} className={BREADCRUMB_LINK}>
        ← До курсу
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <h1 className={ADMIN_PAGE_TITLE}>
          {title}
          {product.level && (
            <span className="ml-2 text-base font-normal text-neutral-500 dark:text-neutral-400">
              {product.level}
            </span>
          )}
        </h1>
        <div className="flex items-center gap-2">
          <form action={toggleTestPublish.bind(null, productId, testNumber, !isTestPublished, kind)}>
            <SubmitButton
              pendingChildren="..."
              className={isTestPublished ? BUTTON_WARNING : BUTTON_PRIMARY}
            >
              {isTestPublished ? "Зняти з публікації" : "Опублікувати"}
            </SubmitButton>
          </form>
          <ConfirmForm
            action={deleteTest.bind(null, productId, testNumber, kind)}
            message={`${title} і всі його задачі (${(tasks?.length ?? 0) + (taskGroups?.length ?? 0)}) буде видалено назавжди. Це незворотно. Ви впевнені?`}
          >
            <SubmitButton
              pendingChildren="..."
              className={`inline-flex items-center gap-1.5 ${BUTTON_DANGER}`}
            >
              <Trash2 size={16} />
              Видалити {kind === "examen_blanc" ? "examen blanc" : "тест"}
            </SubmitButton>
          </ConfirmForm>
        </div>
      </div>

      {EXAM_SECTIONS.map((section) => {
        const points = sectionPoints(section);
        const minutes = timing?.minutes[section];
        return (
          <section key={section} id={`section-${section}`} className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className={H2_TEXT}>
                  {section} — {EXAM_SECTION_LABELS[section]}
                </h2>
                <p className={HINT_TEXT}>
                  {points} з 25 балів
                  {minutes != null && ` · ${minutes} хв${section === "PO" ? ` (+ ${timing?.poPrepMinutes} хв підготовки)` : ""}`}
                  {!level && " · рівень курсу не вказано, тривалість недоступна"}
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href={`/admin/courses/${productId}/task-groups/new?delfSection=${section}&delfTestNumber=${testNumber}&delfKind=${kind}`}
                  className={BUTTON_SECONDARY}
                >
                  + Блок
                </Link>
                <Link
                  href={`/admin/courses/${productId}/tasks/new?delfSection=${section}&delfTestNumber=${testNumber}&delfKind=${kind}&anchor=section-${section}`}
                  className={BUTTON_SECONDARY}
                >
                  + Нове завдання
                </Link>
              </div>
            </div>

            <div className="mt-2">
              <TestSectionDragList
                key={rowsBySection[section].map((r) => r.id).join(",")}
                productId={productId}
                delfSection={section}
                testNumber={testNumber}
                delfKind={kind}
                initialRows={rowsBySection[section]}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}
