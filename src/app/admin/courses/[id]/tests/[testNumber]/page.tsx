import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fetchGroupMemberTasks, resolveGroupMaxPoints, resolveMaxPoints } from "@/app/admin/block-points";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS, EXAM_STRUCTURE, type ExamSection } from "@/lib/delf/exam-structure";
import type { DelfLevel } from "@/lib/delf/evaluation-grids";
import { PageHeader } from "@/components/cabinet/page-header";
import { BUTTON_SECONDARY } from "@/lib/button-styles";
import { H2_TEXT, HINT_TEXT } from "@/lib/typography-styles";
import Link from "next/link";
import { TestSectionDragList } from "./test-section-drag-list";
import { TestStickyActions } from "./test-sticky-actions";

type DelfKind = "test" | "examen_blanc" | "trial";
const VALID_LEVELS: readonly string[] = ["A1", "A2", "B1", "B2"];

// Пілюлі під заголовком (рівень курсу + статус публікації ЦЬОГО тесту) —
// задача "Header: ... level chip, publish status chip, ... like the course
// page": той самий вигляд, що TYPE_PILL/STATUS_PILL/STATUS_DOT_CLASS на
// admin/courses/[id]/page.tsx (не експортовані звідти — локальні
// константи тут, той самий принцип дублювання невеликих рядків стилю, що
// вже скрізь у /admin/courses/[id]/**, не спільний імпорт заради кількох
// рядків).
const LEVEL_CHIP_CLASS =
  "inline-flex h-8 items-center gap-[7px] rounded-full bg-[linear-gradient(90deg,#E8CC7A,#D9B95E)] py-1.5 pl-[11px] pr-3.5 text-[13px] font-extrabold uppercase tracking-[0.1em] text-[#2A2160]";
const STATUS_CHIP_CLASS =
  "inline-flex h-8 items-center gap-2 rounded-full bg-[#EEEDFB] px-3.5 py-1.5 text-[13.5px] font-extrabold text-[#2E2A9A]";
const STATUS_DOT_PUBLISHED_CLASS = "bg-[#3DD68C] shadow-[0_0_0_3px_rgba(61,214,140,0.25)]";
const STATUS_DOT_DRAFT_CLASS = "bg-[#9A98B5] shadow-[0_0_0_3px_rgba(154,152,181,0.25)]";

// Картка секції — задача "white card with gold border and radius 22px".
const SECTION_CARD_CLASS = "rounded-[22px] border-[1.5px] border-[#D9B95E] bg-white p-5";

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
//
// Задача-редизайн "fixed bottom pill bar" — усі дії заголовка (До курсу/
// Переглянути як студент/публікація/видалення) переїхали в TestStickyActions
// (той самий .task-sticky-bar шелл, що SceneStickyActions/
// TaskGroupStickyActions), звідси й немає жодної форми/кнопки вгорі.
// pb-[94px] на останньому видимому контенті (не на самому барі) — той
// самий запас, що вже на сторінці блоку (94 = 78px бар + 16px запасу).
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
  const kind: DelfKind =
    kindParam === "examen_blanc" ? "examen_blanc" : kindParam === "trial" ? "trial" : "test";
  const maxTestNumber = kind === "examen_blanc" ? 5 : kind === "trial" ? 1 : 30;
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

  const title =
    kind === "examen_blanc" ? `Examen blanc № ${testNumber}` : kind === "trial" ? "Пробний тест" : `Тест ${testNumber}`;
  const itemCount = (tasks?.length ?? 0) + (taskGroups?.length ?? 0);

  return (
    <div className="admin-course-page">
      {/* Задача "wider DELF constructor on desktop" — та сама lg-колонка
          (1120px + 32px padding), що тепер і на admin/courses/[id]/
          page.tsx; сторінка тесту ЗАВЖДИ DELF (немає кіно-еквівалента),
          тож без умовного гейту. TestStickyActions — ЗА межами цієї
          обгортки (сестра, не нащадок), той самий принцип, що вже
          CourseStickyActions на сторінці курсу — бар лишається на всю
          ширину .admin-course-page, лише його пілюлі (BUTTON_SECONDARY/
          SAVE_PILL_CLASS, test-sticky-actions.tsx) вирівняні з колонкою
          через ту саму внутрішню max-width-обгортку в TestStickyActions
          нижче. */}
      <div className="mx-auto flex w-full flex-col lg:max-w-[1120px] lg:px-8">
      <PageHeader title={title} />

      <div className="mt-4 flex flex-wrap items-center gap-[10px]">
        {product.level && (
          <span className={LEVEL_CHIP_CLASS}>{product.level}</span>
        )}
        <span className={STATUS_CHIP_CLASS}>
          <span
            className={`h-[9px] w-[9px] shrink-0 rounded-full ${isTestPublished ? STATUS_DOT_PUBLISHED_CLASS : STATUS_DOT_DRAFT_CLASS}`}
            aria-hidden="true"
          />
          {isTestPublished ? "Опубліковано" : "Чернетка"}
        </span>
      </div>

      <div className="mt-6 flex flex-col gap-5 pb-[94px]">
        {EXAM_SECTIONS.map((section) => {
          const points = sectionPoints(section);
          const minutes = timing?.minutes[section];
          return (
            <div key={section} id={`section-${section}`} className={`scroll-mt-4 ${SECTION_CARD_CLASS}`}>
              <h2 className={H2_TEXT}>
                {section} — {EXAM_SECTION_LABELS[section]}
              </h2>
              <p className={HINT_TEXT}>
                {minutes != null
                  ? `${minutes} хв${section === "PO" ? ` (+ ${timing?.poPrepMinutes} хв підготовки)` : ""} · `
                  : !level
                    ? "рівень курсу не вказано, тривалість недоступна · "
                    : ""}
                {points} з 25 балів
              </p>

              <div className="mt-3">
                <TestSectionDragList
                  key={rowsBySection[section].map((r) => r.id).join(",")}
                  productId={productId}
                  delfSection={section}
                  testNumber={testNumber}
                  delfKind={kind}
                  initialRows={rowsBySection[section]}
                />
              </div>

              <div className="mt-3 flex gap-2">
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
          );
        })}
      </div>
      </div>

      <TestStickyActions
        productId={productId}
        testNumber={testNumber}
        kind={kind}
        isPublished={isTestPublished}
        itemCount={itemCount}
        title={title}
      />
    </div>
  );
}
