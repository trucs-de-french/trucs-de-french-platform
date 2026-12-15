import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { bulkCreateTasksFromVocab } from "@/app/admin/tasks/actions";
import { collectSceneVocab, type VocabItem } from "@/lib/vocab";
import { blockDomId } from "@/lib/block-dom-id";
import { PageHeader } from "@/components/cabinet/page-header";
import { BulkFromVocabForm } from "./bulk-from-vocab-form";

// Лише для сцен — словник (dialogue.vocab) є тільки в них, на відміну від
// матеріалів/DELF-тестів. taskGroupId — опційний: коли є, нові задачі йдуть
// у цей блок (вхід "Вправи блоку"), інакше — прямо в список "Завдання"
// сцени (вхід там-таки, поруч із "+ Нове завдання").
export default async function BulkFromVocabPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; sceneId: string }>;
  searchParams: Promise<{ taskGroupId?: string; anchor?: string }>;
}) {
  const { id: productId, sceneId } = await params;
  const { taskGroupId, anchor } = await searchParams;

  const supabase = await createClient();
  const { data: scene } = await supabase
    .from("scenes")
    .select("id, title, dialogue")
    .eq("id", sceneId)
    .eq("product_id", productId)
    .single();

  if (!scene) notFound();

  const sceneVocab: VocabItem[] = collectSceneVocab((scene.dialogue ?? []) as { vocab?: VocabItem[] }[]);

  // Той самий якір, куди приведе й сам сабміт (bulkCreateTasksFromVocab) —
  // "До сцени"/"Переглянути як студент" (у sticky-барі форми нижче) і
  // "після створення" ведуть в те саме місце, звідки прийшли.
  const resolvedAnchor = anchor ?? (taskGroupId ? null : blockDomId("task"));

  return (
    // admin-course-page — задача "fixed bottom bar, no top link": без
    // цього класу ні FIELD_LABEL_CLASS (ImportVocabPanel), ні .task-
    // sticky-bar/.task-sticky-outline-pill (globals.css, обидва
    // буквально селектор ".admin-course-page .task-sticky-bar") узагалі
    // не отримали б жодного зі своїх правил — сторінка досі була
    // звичайним <div> без цього класу (на відміну від сторінки
    // редагування задачі, tasks/[taskId]/page.tsx, де він уже є).
    <div className="admin-course-page">
      <PageHeader title="Створити вправи зі словника" />

      <BulkFromVocabForm
        action={bulkCreateTasksFromVocab}
        productId={productId}
        sceneId={sceneId}
        taskGroupId={taskGroupId ?? null}
        anchor={resolvedAnchor}
        sceneVocab={sceneVocab}
      />
    </div>
  );
}
