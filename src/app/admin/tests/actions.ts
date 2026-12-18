"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherOrThrow } from "@/lib/auth/require-teacher";

// Видаляє ВЕСЬ DELF-тест — усі задачі й блоки з цим product_id+
// delf_test_number, безповоротно. Немає окремого рядка "тест" для
// видалення (той самий підхід, що вже скрізь у цій фічі — номер тесту
// існує лише як значення на задачах/блоках), тож це два DELETE, не один.
//
// Порядок не має значення: task_groups.delete() каскадно видаляє СВОЇХ
// членів через tasks.task_group_id FK (0031_task_groups.sql) — на відміну
// від deleteTaskGroup (яка НЕ покладається на каскад для ОДНОГО блоку, щоб
// не губити задачі поза контекстом видалення), тут каскад — саме те, що
// треба: весь тест видаляється разом, члени блоків цього тесту й так
// мають зникнути. Самостійні задачі тесту (delf_test_number=N напряму, без
// task_group_id) — окремий, неперетинний набір рядків, той самий принцип
// взаємовиключності контексту.
// kind — задача "examens blancs, separate from the 30 tests": номери
// перетинаються (examens blancs 1-5, ті самі значення, що вже зайняті
// звичайними тестами), тож і видалення, і публікація мусять фільтрувати за
// delf_kind/kind, інакше "Видалити тест 3" видалив би заразом і Examen
// blanc №3. Дефолт "test" — старі виклики (GoToTestForm/admin course page,
// ще не знають про examens blancs) лишаються коректними без змін.
export async function deleteTest(
  productId: string,
  testNumber: number,
  kind: "test" | "examen_blanc" | "trial" = "test"
) {
  const { supabase } = await requireTeacherOrThrow();

  const { error: groupsError } = await supabase
    .from("task_groups")
    .delete()
    .eq("product_id", productId)
    .eq("delf_test_number", testNumber)
    .eq("delf_kind", kind);

  const { error: tasksError } = await supabase
    .from("tasks")
    .delete()
    .eq("product_id", productId)
    .eq("delf_test_number", testNumber)
    .eq("delf_kind", kind);

  const error = groupsError ?? tasksError;
  if (error) {
    redirect(`/admin/courses/${productId}?error=${encodeURIComponent(error.message)}`);
  }

  redirect(`/admin/courses/${productId}`);
}

// Суто візуальний статус для сітки тестів на сторінці курсу (delf_tests,
// 0035_delf_test_published.sql) — НЕ впливає на реальний доступ студентів
// до ЗВИЧАЙНИХ тестів (той керується RLS/is_published, 0081) — ЄДИНИЙ
// прапорець, що реально відкриває студенту контент. Викликається зі
// сторінки ОКРЕМОГО тесту, тож без revalidatePath курс-сторінка (де й видно
// сітку) лишалась би зі старим кольором плитки до наступного повного заходу.
export async function toggleTestPublish(
  productId: string,
  testNumber: number,
  next: boolean,
  kind: "test" | "examen_blanc" | "trial" = "test"
) {
  const { supabase } = await requireTeacherOrThrow();

  const { error } = await supabase
    .from("delf_tests")
    .upsert(
      { product_id: productId, test_number: testNumber, kind, is_published: next },
      { onConflict: "product_id,kind,test_number" }
    );

  if (error) {
    redirect(
      `/admin/courses/${productId}/tests/${testNumber}?error=${encodeURIComponent(error.message)}`
    );
  }

  revalidatePath(`/admin/courses/${productId}`);
}
