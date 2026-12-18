import type { SupabaseClient } from "@supabase/supabase-js";

// "Вид" DELF-тесту — задача "add 5 examens blancs, separate from the 30
// tests": номери перетинаються (examens blancs 1-5, ті самі значення вже
// зайняті звичайними тестами), тож kind — явний розрізнювач, скрізь, де
// запит фільтрує/групує за delf_test_number, має йти РАЗОМ із kind,
// інакше Тест №3 і Examen blanc №3 змішаються в один список/послідовність.
export type DelfTestKind = "test" | "examen_blanc" | "trial";
export const EXAMEN_BLANC_COUNT = 5;

// Спільна логіка "доступний для студента DELF-тест" — задача "make DELF
// test publishing really gate the student UI": тест доступний, лише якщо
// (а) delf_tests.is_published = true (0035_delf_test_published.sql,
// 0081_delf_tests_student_select.sql — нова студентська select-політика
// поряд із teacher-політикою) І (б) має реально авторений контент (задачі
// напряму або через task_groups). Викликачі: delf-test-grid.tsx (сітка 30
// карток, увесь продукт одразу) і tests/[testNumber]/page.tsx (один номер,
// для редіректу із замкненого тесту). kind="test" за замовчуванням скрізь
// нижче — обидва викликачі обслуговують ЛИШЕ звичайні тести (сторінка
// /tests/[n] лишається test-only, задача "students must not be able to
// open an examen blanc by URL" — немає жодного студентського маршруту для
// examens blancs узагалі, симуляція ще не побудована).
//
// .eq("is_published", true) — ЯВНО в запиті, не лише покладання на RLS:
// під учительською сесією (is_teacher()) RLS і так віддає ВСІ рядки
// delf_tests незалежно від is_published (teacher-політика не перевіряє цей
// прапорець) — без явного фільтра "Переглянути як студент" показував би
// вчителю неопубліковані тести як розблоковані.
export async function fetchPublishedDelfTestNumbers(
  supabase: SupabaseClient,
  productId: string,
  kind: DelfTestKind = "test"
): Promise<Set<number>> {
  const { data } = await supabase
    .from("delf_tests")
    .select("test_number")
    .eq("product_id", productId)
    .eq("kind", kind)
    .eq("is_published", true)
    .returns<{ test_number: number }[]>();

  return new Set((data ?? []).map((t) => t.test_number));
}

// Чисто обчислення, без запитів — перетин "опубліковано" з "має контент".
export function computeUnlockedTestNumbers(
  contentTestNumbers: Iterable<number>,
  publishedTestNumbers: Set<number>
): Set<number> {
  return new Set([...contentTestNumbers].filter((n) => publishedTestNumbers.has(n)));
}

// Таргетований чек ОДНОГО номера (без фетчу всього продукту) — для
// tests/[testNumber]/page.tsx: чи є в цього тесту бодай одна задача
// напряму або через task_groups.
export async function delfTestHasContent(
  supabase: SupabaseClient,
  productId: string,
  testNumber: number,
  kind: DelfTestKind = "test"
): Promise<boolean> {
  const [{ count: taskCount }, { count: groupCount }] = await Promise.all([
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("product_id", productId)
      .eq("delf_test_number", testNumber)
      .eq("delf_kind", kind)
      .is("material_id", null),
    supabase
      .from("task_groups")
      .select("id", { count: "exact", head: true })
      .eq("product_id", productId)
      .eq("delf_test_number", testNumber)
      .eq("delf_kind", kind),
  ]);

  return (taskCount ?? 0) > 0 || (groupCount ?? 0) > 0;
}

// Таргетований чек ОДНОГО номера — чи є опублікований рядок delf_tests.
export async function isDelfTestPublished(
  supabase: SupabaseClient,
  productId: string,
  testNumber: number,
  kind: DelfTestKind = "test"
): Promise<boolean> {
  const { data } = await supabase
    .from("delf_tests")
    .select("is_published")
    .eq("product_id", productId)
    .eq("test_number", testNumber)
    .eq("kind", kind)
    .eq("is_published", true)
    .maybeSingle();

  return !!data;
}
