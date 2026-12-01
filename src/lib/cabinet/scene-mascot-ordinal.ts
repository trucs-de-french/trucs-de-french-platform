// Задача "real scene ordinal for mascot picking" (owner report) —
// легка версія loadOverview (/cabinet/mistakes/page.tsx) ЛИШЕ для
// позиції ОДНІЄЇ сцени в тому самому списку, не для самого списку.
// Повторно використовує buildMistakesOverview (mistakes-overview.ts) —
// ТУ САМУ функцію групування/сортування, що список — замість копіювання
// її логіки; не змінює й не викликає сам список (жодного впливу на те,
// що студент бачить на /cabinet/mistakes).
//
// Вартість: 4 легкі запити (mistakes, tasks, task_groups — лише якщо є
// групові задачі, scenes) замість повного набору списку (той самий
// набір МІНУС products і МІНУС N RPC-викликів get_mistake_correction_
// state — по одному на кожну задачу з помилкою на ВЕСЬ акаунт, найдорожча
// частина списку, сюди взагалі не додана) плюс один додатковий
// (progress, для того самого фільтра "останній бал 100% — не рахувати").
// Це НЕ 1 запит — свідомий компроміс: без task_groups-переходу сцени з
// груповими задачами взагалі не знайшлись би в списку (не наближення —
// пряма помилка), тож цей перехід лишається; RPC-виклики (дорога,
// масштабована з кількістю задач частина) — єдине, що прибрано повністю.
// Наслідок наближення: задача, усі під-елементи якої виправлено
// пооб'єктно (matching/drag_drop/image_match/fill_blank), але чий
// останній бал не РІВНО 100%, тут і далі рахується "ще є помилка" (як і
// без RPC), тоді як справжній список її вже прибрав би — це могло б
// трохи змістити РАНЖУВАННЯ сцен одна проти одної (не включення/
// виключення — categoricaly інша сцена просто НЕ мала б жодної помилки
// взагалі й не потрапила б у tasks-запит). Виключно косметичний ризик
// (вибір маскотів), фолбек на stableIndexFromId (scene-mascot-base.ts)
// лишається, якщо сцена все ж не знайдена.
import { buildMistakesOverview, type MistakeTaskRow } from "./mistakes-overview";
import type { createClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function loadSceneMascotOrdinal(
  supabase: SupabaseClient,
  userId: string,
  sceneId: string
): Promise<number | null> {
  const { data: mistakeRows, error: mistakesError } = await supabase
    .from("mistakes")
    .select("task_id, ai_feedback, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (mistakesError) throw mistakesError;
  if (!mistakeRows || mistakeRows.length === 0) return null;

  const taskIds = [...new Set(mistakeRows.map((m) => m.task_id))];

  const { data: taskRows, error: tasksError } = await supabase
    .from("tasks")
    .select("id, type, title, config, scene_id, task_group_id, product_id, order_index")
    .in("id", taskIds);
  if (tasksError) throw tasksError;
  if (!taskRows || taskRows.length === 0) return null;

  const groupIds = [...new Set(taskRows.map((r) => r.task_group_id).filter((id): id is string => !!id))];
  const { data: groupRows, error: groupsError } = groupIds.length
    ? await supabase.from("task_groups").select("id, scene_id").in("id", groupIds)
    : { data: [], error: null };
  if (groupsError) throw groupsError;

  const taskGroups: { id: string; sceneId: string | null }[] = (groupRows ?? []).map((g) => ({
    id: g.id,
    sceneId: g.scene_id,
  }));
  const groupSceneById = new Map(taskGroups.map((g) => [g.id, g.sceneId]));

  const tasks: MistakeTaskRow[] = taskRows.map((r) => ({
    id: r.id,
    type: r.type,
    title: r.title,
    config: r.config as Record<string, unknown> | null,
    sceneId: r.scene_id,
    taskGroupId: r.task_group_id,
    productId: r.product_id,
    orderIndex: r.order_index,
  }));

  const effectiveSceneId = (task: MistakeTaskRow): string | null =>
    task.sceneId ?? (task.taskGroupId ? groupSceneById.get(task.taskGroupId) ?? null : null);
  const sceneIds = [...new Set(tasks.map(effectiveSceneId).filter((id): id is string => !!id))];

  // Якщо сам sceneId цієї сторінки навіть не серед кандидатів — не варто
  // вже й запитувати scenes/progress, однозначний fallback.
  if (!sceneIds.includes(sceneId)) return null;

  const [{ data: sceneRows, error: scenesError }, { data: progressRows, error: progressError }] =
    await Promise.all([
      supabase.from("scenes").select("id, title, product_id, order_index").in("id", sceneIds),
      supabase.from("progress").select("task_id, score").eq("user_id", userId).in("task_id", taskIds),
    ]);
  if (scenesError) throw scenesError;
  if (progressError) throw progressError;

  const overview = buildMistakesOverview({
    mistakeRows: mistakeRows.map((m) => ({ taskId: m.task_id, createdAt: m.created_at, detail: m.ai_feedback })),
    tasks,
    taskGroups,
    scenes: (sceneRows ?? []).map((s) => ({ id: s.id, title: s.title, productId: s.product_id, orderIndex: s.order_index })),
    products: [],
    progress: (progressRows ?? []).map((p) => ({ taskId: p.task_id, score: p.score })),
    correctionStates: [],
  });

  // buildMistakesOverview сортує totalUnresolved DESC, sceneOrderIndex
  // ASC — обидва можуть зійтись (різні продукти, той самий order_index):
  // tiebreak по sceneId тут, НЕ всередині buildMistakesOverview (та сама
  // функція, що й реальний список — її сортування не торкається, лише
  // локальна копія для позиції тут).
  const ordered = [...overview.scenes].sort((a, b) => {
    if (b.totalUnresolved !== a.totalUnresolved) return b.totalUnresolved - a.totalUnresolved;
    if (a.sceneOrderIndex !== b.sceneOrderIndex) return a.sceneOrderIndex - b.sceneOrderIndex;
    return a.sceneId < b.sceneId ? -1 : a.sceneId > b.sceneId ? 1 : 0;
  });

  const index = ordered.findIndex((s) => s.sceneId === sceneId);
  return index === -1 ? null : index;
}
