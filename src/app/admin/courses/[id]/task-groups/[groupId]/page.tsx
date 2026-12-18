import Link from "next/link";
import { BookOpen, Plus, Trash2 } from "lucide-react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  updateTaskGroup,
  deleteTaskGroup,
  attachTaskToGroup,
} from "@/app/admin/task-groups/actions";
import { resolveGroupMaxPoints } from "@/app/admin/block-points";
import { SaveForm } from "@/components/save-form";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmForm } from "@/components/confirm-form";
import { pluralizePoints } from "@/lib/pluralize-points";
import { formatScore } from "@/lib/exercises/format-points";
import { TaskGroupFields, type TaskGroupInitial } from "../task-group-fields";
import { GroupMemberDragList } from "../group-member-drag-list";
import { TaskGroupStickyActions } from "./task-group-sticky-actions";
import { PageHeader } from "@/components/cabinet/page-header";
import { FIELD_LABEL_CLASS } from "../../gold-field-styles";
import { savePillClass } from "../../save-pill-style";
import {
  INDIGO_CHIP_CLASS,
  CONTENT_FIELD_SELECT_CLASS,
  ADD_EXISTING_CHIP_CLASS,
  DANGER_ZONE_PANEL_CLASS,
  DANGER_ZONE_LABEL_CLASS,
  DANGER_BTN_STRONG_CLASS,
} from "../../scenes/[sceneId]/scene-edit-styles";
import { collectSceneVocab, type VocabItem } from "@/lib/vocab";

type GroupDetail = TaskGroupInitial & {
  id: string;
  product_id: string;
  scene_id: string | null;
  material_id: string | null;
  scene_content_block_id: string | null;
};

type MemberTask = {
  id: string;
  type: string;
  title: string;
  order_index: number;
  config: Record<string, unknown> | null;
};

export default async function EditTaskGroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; groupId: string }>;
  searchParams: Promise<{ newTasks?: string; warning?: string }>;
}) {
  const { id: productId, groupId } = await params;
  const { newTasks, warning } = await searchParams;
  const supabase = await createClient();

  const [{ data: group }, { data: product }] = await Promise.all([
    supabase
      .from("task_groups")
      .select(
        "id, product_id, scene_id, material_id, delf_section, delf_test_number, delf_kind, scene_content_block_id, title, content_type, content_text, media_url, media_provider, points_mode, flat_points"
      )
      .eq("id", groupId)
      .single<GroupDetail>(),
    supabase.from("products").select("type").eq("id", productId).single(),
  ]);

  if (!group) notFound();

  // Ця сторінка — не основний UI для груп, прикріплених до scene_content_
  // block (0040, той UI — інлайн на сторінці сцени), лише запасний прямий
  // маршрут (напр. якщо хтось відкрив старе посилання) — тому не власний
  // scene_id, а резолвиться через сам content-блок.
  let effectiveSceneId = group.scene_id;
  if (!effectiveSceneId && group.scene_content_block_id) {
    const { data: contentBlock } = await supabase
      .from("scene_content_blocks")
      .select("scene_id")
      .eq("id", group.scene_content_block_id)
      .single();
    effectiveSceneId = contentBlock?.scene_id ?? null;
  }

  // Для кнопки "Створити вправи зі словника" — лише коли блок належить
  // сцені (пряме scene_id чи через content-блок) І в її словнику є слова.
  const { data: sceneForVocab } = effectiveSceneId
    ? await supabase.from("scenes").select("dialogue").eq("id", effectiveSceneId).single()
    : { data: null };
  const hasSceneVocab =
    sceneForVocab != null &&
    collectSceneVocab((sceneForVocab.dialogue ?? []) as { vocab?: VocabItem[] }[]).length > 0;
  const newTaskIds = newTasks ? newTasks.split(",").filter(Boolean) : [];

  const backHref = effectiveSceneId
    ? `/admin/courses/${productId}/scenes/${effectiveSceneId}`
    : group.material_id
      ? `/admin/courses/${productId}/materials/${group.material_id}`
      : group.delf_test_number
        ? `/admin/courses/${productId}/tests/${group.delf_test_number}${group.delf_kind === "examen_blanc" ? "?kind=examen_blanc" : group.delf_kind === "trial" ? "?kind=trial" : ""}`
        : `/admin/courses/${productId}#tasks`;
  const backLabel = effectiveSceneId
    ? "← До сцени"
    : group.material_id
      ? "← До матеріалу"
      : group.delf_test_number
        ? "← До тесту"
        : "← До курсу";

  // Студентська сторінка, де цей блок реально відображається — той самий
  // розподіл, що backHref, але веде на публічну сторону (сцени/матеріали
  // спільні з backHref, DELF — окремо, за номером тесту, той самий принцип,
  // що вже на сторінці редагування задачі). #group-{id} — якір на сам блок
  // (не лише на батьківську сторінку загалом), доданий на всіх трьох
  // студентських рендер-сайтах (Крок 3). null — коли для блоку взагалі
  // немає валідного студентського місця (сирота без номера DELF-тесту).
  const studentHref = effectiveSceneId
    ? `/courses/${productId}/scenes/${effectiveSceneId}#group-${group.id}`
    : group.material_id
      ? `/courses/${productId}/materials/${group.material_id}#group-${group.id}`
      : group.delf_test_number
        ? group.delf_kind === "examen_blanc"
          ? `/courses/${productId}?tab=examens_blancs`
          : group.delf_kind === "trial"
            ? `/admin/courses/${productId}#trial-test`
            : `/courses/${productId}/tests/${group.delf_test_number}#group-${group.id}`
        : null;

  const { data: members } = await supabase
    .from("tasks")
    .select("id, type, title, order_index, config")
    .eq("task_group_id", groupId)
    .order("order_index")
    .returns<MemberTask[]>();

  const maxPoints = resolveGroupMaxPoints(group, members ?? []);

  // Кандидати для "додати наявну задачу" — вільні задачі (без свого блоку)
  // того самого батьківського контексту, що й сам блок.
  let candidateQuery = supabase
    .from("tasks")
    .select("id, type, title")
    .eq("product_id", productId)
    .is("task_group_id", null);
  if (group.scene_id) {
    candidateQuery = candidateQuery.eq("scene_id", group.scene_id);
  } else if (group.material_id) {
    candidateQuery = candidateQuery.eq("material_id", group.material_id);
  } else {
    candidateQuery = candidateQuery
      .is("scene_id", null)
      .is("material_id", null)
      .eq("delf_section", group.delf_section ?? "")
      .eq("delf_test_number", group.delf_test_number ?? -1)
      .eq("delf_kind", group.delf_kind ?? "test");
  }
  const { data: candidates } = await candidateQuery.order("order_index");

  return (
    <div className="admin-course-page">
      <PageHeader
        title="Редагування блоку"
        titleBadge={
          maxPoints > 0 ? (
            <span className="inline-flex h-[26px] shrink-0 items-center rounded-full bg-[#FAF1D6] px-[14px] text-[13px] font-bold text-[#7A5E10]">
              Максимум: {formatScore(maxPoints)} {pluralizePoints(maxPoints)}
            </span>
          ) : undefined
        }
      />

      {/* Задача "task-group editor restyle" — власна форма ПРИХОВУЄ свій
          action-bar (hideActionBar): "Задачі блоку"/"Небезпечна зона"
          нижче НЕ належать цій формі (своя логіка/дії), тож той самий
          закріплений низ сторінки — TaskGroupStickyActions, ОКРЕМИЙ
          компонент в самому кінці дерева (той самий принцип, що
          SceneStickyActions) — лишається прилиплим, доки гортаєш їх усі,
          submit'ячи цю форму через id+requestSubmit(). TaskGroupFields
          малює власну кремову панель (CONTENT_FIELDS_PANEL_CLASS) — без
          додаткової білої картки-обгортки навколо SaveForm. */}
      <SaveForm
        id="task-group-form"
        action={updateTaskGroup.bind(null, productId, group.id)}
        className="mt-4 flex flex-col"
        hideActionBar
      >
        <TaskGroupFields initialGroup={group} productType={product?.type} materialId={group.material_id} />
      </SaveForm>

      <section id="tasks-section" className="scroll-mt-4 mt-6">
        <div className={FIELD_LABEL_CLASS}>
          Задачі блоку
          {maxPoints > 0 ? ` · ${formatScore(maxPoints)} ${pluralizePoints(maxPoints)}` : ""}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {effectiveSceneId && hasSceneVocab && (
            <Link
              href={`/admin/courses/${productId}/scenes/${effectiveSceneId}/tasks/bulk-from-vocab?taskGroupId=${group.id}&anchor=tasks-section`}
              title="Створити вправи зі словника"
              aria-label="Створити вправи зі словника"
              className={`inline-flex items-center gap-1.5 ${INDIGO_CHIP_CLASS}`}
            >
              <BookOpen size={15} aria-hidden="true" />
              Вправи зі словника
            </Link>
          )}
          <Link
            href={`/admin/courses/${productId}/tasks/new?taskGroupId=${group.id}&anchor=tasks-section`}
            title="+ Нова задача в блоці"
            aria-label="+ Нова задача в блоці"
            className={`ml-auto ${savePillClass("compact")}`}
          >
            <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
            Нова задача
          </Link>
        </div>

        {warning && (
          <p className="mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
            ⚠ {warning}
          </p>
        )}

        <div className="mt-2">
          <GroupMemberDragList
            key={members?.map((m) => m.id).join(",") ?? ""}
            groupId={group.id}
            productId={productId}
            initialMembers={members ?? []}
            sceneId={effectiveSceneId}
            delfTestNumber={group.delf_test_number}
            newTaskIds={newTaskIds}
            variant="card"
          />
        </div>

        {candidates && candidates.length > 0 && (
          <form action={attachTaskToGroup} className="add-existing-row mt-3">
            <input type="hidden" name="task_group_id" value={group.id} />
            <div className="add-existing-row-inner">
              <select
                name="task_id"
                required
                defaultValue=""
                className={`${CONTENT_FIELD_SELECT_CLASS} min-w-0 flex-1`}
              >
                <option value="" disabled>
                  — обрати наявну задачу —
                </option>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.type}] {c.title}
                  </option>
                ))}
              </select>
              <SubmitButton pendingChildren="Додаю..." className={ADD_EXISTING_CHIP_CLASS}>
                Додати до блоку
              </SubmitButton>
            </div>
          </form>
        )}
      </section>

      {/* pb-[94px] — те саме запасне місце, що сторінка сцени/задачі,
          під закріпленим 78px-баром (94 = 78 + 16 запасу), на ОСТАННЬОМУ
          видимому контенті, не на самому барі. */}
      <section className="mt-6 pb-[94px]">
        <div className={DANGER_ZONE_PANEL_CLASS}>
          <span className={DANGER_ZONE_LABEL_CLASS}>Небезпечна зона</span>
          <ConfirmForm
            action={deleteTaskGroup.bind(null, group.id)}
            message="Блок буде видалено. Задачі всередині НЕ видаляться — повернуться в контекст блоку. Продовжити?"
          >
            <SubmitButton pendingChildren="..." className={DANGER_BTN_STRONG_CLASS}>
              <Trash2 size={14} />
              Видалити блок
            </SubmitButton>
          </ConfirmForm>
        </div>
        <p className="mt-2 text-[13px] text-[#7A789A]">
          Видалення блоку не видаляє задачі всередині — вони повертаються туди, де живе сам блок
          (сцена/матеріал/DELF-тест), і лишаються редагованими окремо.
        </p>
      </section>

      <TaskGroupStickyActions
        formId="task-group-form"
        backHref={backHref}
        backLabel={backLabel.replace(/^←\s*/, "")}
        productId={productId}
        studentHref={studentHref}
      />
    </div>
  );
}
