import { createClient } from "@/lib/supabase/server";
import type { AdminSidebarCourse } from "@/components/admin/admin-sidebar";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

// Дерево курсів рейки адмінки (AdminSidebar/CourseTree) — перенесено сюди
// з колишнього admin/courses/[id]/layout.tsx (CourseSwitcherSidebar,
// видалено задачею-редизайном "reuse the cabinet shell"): тепер
// викликається РІВНО раз у кореневому admin/layout.tsx (єдиний каркас
// УСІХ /admin/** сторінок), а не лише всередині конкретного курсу —
// дерево видно під пунктом "Курси" на будь-якій /admin/courses/**
// сторінці, включно зі списком курсів.
export async function getAdminSidebarCourses(supabase: SupabaseClient): Promise<AdminSidebarCourse[]> {
  const { data: products } = await supabase
    .from("products")
    .select("id, title, type, is_published, archived_at")
    .is("archived_at", null)
    .order("title");

  const courses = products ?? [];
  const filmIds = courses.filter((c) => c.type === "film").map((c) => c.id);
  const delfIds = courses.filter((c) => c.type === "delf").map((c) => c.id);

  // Один пакетний запит на ВСІ фільм-курси одразу (не в циклі по курсу) —
  // кількість запитів не залежить від кількості курсів у списку.
  const { data: allScenes } = filmIds.length
    ? await supabase
        .from("scenes")
        .select("id, title, order_index, product_id")
        .in("product_id", filmIds)
        .order("order_index")
    : { data: [] };

  const scenesByProduct = new Map<string, { id: string; title: string }[]>();
  for (const scene of allScenes ?? []) {
    const list = scenesByProduct.get(scene.product_id) ?? [];
    list.push({ id: scene.id, title: scene.title });
    scenesByProduct.set(scene.product_id, list);
  }

  // Та сама derivation-логіка тестів, що в admin/courses/[id]/page.tsx —
  // номер тесту існує лише як delf_test_number на самостійних задачах/
  // блоках, окремої таблиці "тестів" немає. Тут — пакетно на всі DELF-курси.
  const { data: allDelfTasks } = delfIds.length
    ? await supabase
        .from("tasks")
        .select("product_id, delf_test_number")
        .in("product_id", delfIds)
        .is("scene_id", null)
        .is("material_id", null)
        .is("task_group_id", null)
        .not("delf_test_number", "is", null)
    : { data: [] };

  const { data: allDelfTaskGroups } = delfIds.length
    ? await supabase
        .from("task_groups")
        .select("product_id, delf_test_number")
        .in("product_id", delfIds)
        .is("scene_id", null)
        .is("material_id", null)
        .not("delf_test_number", "is", null)
    : { data: [] };

  const testNumbersByProduct = new Map<string, Set<number>>();
  for (const row of [...(allDelfTasks ?? []), ...(allDelfTaskGroups ?? [])]) {
    const set = testNumbersByProduct.get(row.product_id) ?? new Set<number>();
    set.add(row.delf_test_number as number);
    testNumbersByProduct.set(row.product_id, set);
  }

  return courses.map((c) => {
    if (c.type === "film") {
      const scenes = scenesByProduct.get(c.id) ?? [];
      return {
        id: c.id,
        title: c.title,
        type: c.type,
        isPublished: c.is_published,
        archivedAt: c.archived_at,
        children: scenes.map((scene, i) => ({
          key: scene.id,
          label: `${i + 1}. ${scene.title}`,
          href: `/admin/courses/${c.id}/scenes/${scene.id}`,
        })),
      };
    }

    const testNumbers = [...(testNumbersByProduct.get(c.id) ?? [])].sort((a, b) => a - b);
    return {
      id: c.id,
      title: c.title,
      type: c.type,
      isPublished: c.is_published,
      archivedAt: c.archived_at,
      children: testNumbers.map((n) => ({
        key: String(n),
        label: `Тест ${n}`,
        href: `/admin/courses/${c.id}/tests/${n}`,
      })),
    };
  });
}
