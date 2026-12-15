"use server";

import { requireTeacher } from "@/lib/auth/require-teacher";
import { buildSourceSceneVocab, type SourceSceneVocab } from "@/lib/vocab-picker";

// Читальна дія, викликана НАПРЯМУ з клієнта (VocabPickerDialog), не форма —
// за чеклистом сценаріїв у admin/scenes/actions.ts (п.4: "Дія викликається
// напряму з клієнтського компонента ... -> повертай {ok, error}, клієнт сам
// оновлює... локальний стан") тут немає ні redirect(), ні revalidatePath():
// результат ніде не пишеться, лише читається для показу в діалозі.
export async function loadOtherScenesVocab(
  productId: string,
  currentSceneId: string
): Promise<{ ok: true; scenes: SourceSceneVocab[] } | { ok: false; error: string }> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const { data, error } = await supabase
    .from("scenes")
    .select("id, title, dialogue")
    .eq("product_id", productId)
    .order("order_index");

  if (error) return { ok: false, error: error.message };

  return { ok: true, scenes: buildSourceSceneVocab(data ?? [], currentSceneId) };
}
