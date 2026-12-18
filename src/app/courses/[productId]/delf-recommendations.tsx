import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

// Ті самі 5 категорій, що вже повертає essay_check (src/lib/delf/check-answer.ts).
const CATEGORIES = ["Grammaire", "Lexique", "Orthographe", "Cohérence", "Registre"] as const;
type Category = (typeof CATEGORIES)[number];

const MAX_EXAMPLES_PER_CATEGORY = 5;

type EssayError = {
  original: string;
  fix: string;
  category: string;
  rule: string;
  explanation: string;
};

// Лише PE (essay_check) — PO ще не має аудіо-інфраструктури, за домовленістю
// не включаємо. По всьому продукту (рівню), не по окремому тесту — загальна
// картина слабких місць корисніша, ніж розрізнена по 30 тестах.
export async function DelfRecommendations({ productId, lang }: { productId: string; lang: UiLang }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: essayTasks } = await supabase
    .from("tasks")
    .select("id, delf_kind, task_group_id")
    .eq("product_id", productId)
    .eq("type", "essay_check")
    .returns<{ id: string; delf_kind: string | null; task_group_id: string | null }[]>();

  // examens blancs/trial — окремі, ще не побудовані (examen_blanc) чи
  // навмисно ізольовані (trial, задача "isolate... recommendations")
  // студентські секції: essay_check-задача-член групи резолвить вид через
  // свою групу (delf_kind на самій задачі-члені лишається дефолтним
  // "test", той самий принцип, що progress-data.ts).
  const groupIds = [...new Set((essayTasks ?? []).filter((t) => t.task_group_id).map((t) => t.task_group_id as string))];
  const { data: groupRows } =
    groupIds.length > 0
      ? await supabase.from("task_groups").select("id, delf_kind").in("id", groupIds)
      : { data: [] as { id: string; delf_kind: string | null }[] };
  const groupKindById = new Map((groupRows ?? []).map((g) => [g.id, g.delf_kind]));

  const taskIds = (essayTasks ?? [])
    .filter((t) => (t.task_group_id ? groupKindById.get(t.task_group_id) : t.delf_kind) === "test")
    .map((t) => t.id);

  const { data: mistakeRows } =
    taskIds.length > 0
      ? await supabase
          .from("mistakes")
          .select("ai_feedback, created_at")
          .eq("user_id", user.id)
          .in("task_id", taskIds)
          .order("created_at", { ascending: false })
          .returns<{ ai_feedback: unknown; created_at: string }[]>()
      : { data: [] as { ai_feedback: unknown; created_at: string }[] };

  const byCategory = new Map<Category, EssayError[]>();
  for (const cat of CATEGORIES) byCategory.set(cat, []);

  for (const row of mistakeRows ?? []) {
    const feedback = row.ai_feedback as { errors?: unknown[] } | null;
    if (!feedback || !Array.isArray(feedback.errors)) continue;

    for (const raw of feedback.errors) {
      if (!raw || typeof raw !== "object") continue;
      const err = raw as Partial<EssayError>;
      if (!err.category || !CATEGORIES.includes(err.category as Category)) continue;
      if (!err.original || !err.fix || !err.explanation) continue;

      const list = byCategory.get(err.category as Category)!;
      // mistakeRows уже відсортовані created_at desc, тож перші N — і є
      // "кілька останніх прикладів".
      if (list.length < MAX_EXAMPLES_PER_CATEGORY) {
        list.push(err as EssayError);
      }
    }
  }

  const nonEmptyCategories = CATEGORIES.filter((c) => (byCategory.get(c) ?? []).length > 0);

  if (nonEmptyCategories.length === 0) {
    return (
      <p className="mt-4 text-neutral-500 dark:text-neutral-400">{t(lang, "delf.recommendations.empty")}</p>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-6">
      {nonEmptyCategories.map((category) => (
        <section key={category}>
          <h2 className="text-lg font-medium">{category}</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {byCategory.get(category)!.map((err, i) => (
              <li key={i} className="rounded-md border p-3 text-sm">
                <p>
                  <span className="text-red-600 line-through dark:text-red-400">{err.original}</span>
                  {" → "}
                  <span className="text-green-700 dark:text-green-400">{err.fix}</span>
                </p>
                <p className="mt-1 text-neutral-600 dark:text-neutral-400">{err.rule}</p>
                <p className="mt-1 text-neutral-600 dark:text-neutral-400">{err.explanation}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
