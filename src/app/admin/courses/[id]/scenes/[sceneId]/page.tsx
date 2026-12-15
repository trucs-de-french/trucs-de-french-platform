import Link from "next/link";
import { Trash2, Film, Plus, Coins, BookOpen, ChevronDown } from "lucide-react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  updateSceneTitle,
  updateSceneThumbnail,
  updateSceneVideo,
  updateSceneDialogue,
  addLink,
} from "@/app/admin/scenes/actions";
import { CoverFocusField } from "../../cover-focus-field";
import { SceneBasicInfoSave } from "./scene-basic-info-save";
import { FIELD_LABEL_CLASS, GOLD_INPUT_CLASS } from "../../gold-field-styles";
import {
  SCENE_CARD_CLASS,
  SCENE_CARD_TITLE_CLASS,
  GOLD_UNDERLINE_SM_STYLE,
  ADD_BLOCK_PLATE_CLASS,
  INDIGO_CHIP_CLASS,
  ADD_EXISTING_CHIP_CLASS,
  DANGER_ZONE_PANEL_CLASS,
  DANGER_ZONE_LABEL_CLASS,
  DANGER_BTN_CLASS,
  DANGER_BTN_STRONG_CLASS,
  CONTENT_FIELD_SELECT_CLASS,
} from "./scene-edit-styles";
import { savePillClass } from "../../save-pill-style";
import { PageHeader } from "@/components/cabinet/page-header";
import {
  updateSceneContentBlock,
  updateScriptContentBlock,
  deleteSceneContentBlock,
} from "@/app/admin/scene-content-blocks/actions";
import {
  attachTaskGroupToContentBlock,
  attachTaskToGroup,
  deleteTaskGroup,
} from "@/app/admin/task-groups/actions";
import { fetchGroupMemberTasks, resolveGroupMaxPoints } from "@/app/admin/block-points";
import { SaveForm } from "@/components/save-form";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmForm } from "@/components/confirm-form";
import { DialogueEditor } from "./dialogue-editor";
import { DialogueStateProvider } from "./dialogue-state";
import { VideoSubtitlesProvider } from "./video-subtitles-state";
import { VocabTable } from "./vocab-table";
import { VocabPickerDialog } from "./vocab-picker-dialog";
import { SceneBlockList } from "./scene-block-list";
import { blockDomId } from "@/lib/block-dom-id";
import { SceneStickyActions } from "./scene-sticky-actions";
import { TaskDragList } from "./task-drag-list";
import { LinkDragList } from "./link-drag-list";
import { AddLinkForm } from "./add-link-form";
import { GroupMemberDragList } from "../../task-groups/group-member-drag-list";
import { ContentBlockFields } from "../../scene-content-blocks/content-block-fields";
import { InlineSaveButton } from "../../inline-save-button";
import { SceneVideoFields } from "./scene-video-fields";
import { BUTTON_SECONDARY } from "@/lib/button-styles";
import { HINT_TEXT } from "@/lib/typography-styles";
import { pluralizePoints } from "@/lib/pluralize-points";
import { formatScore } from "@/lib/exercises/format-points";
import { pluralizeExercisesAccusative } from "@/lib/pluralize-exercises";
import { DEFAULT_SCENE_BLOCK_ORDER, type SceneBlockType } from "@/lib/scene-block-order";
import { collectSceneVocab, type VocabItem } from "@/lib/vocab";
import { isGradableTaskType } from "@/lib/exercises/gradable-types";
import { distributeSceneTaskPoints } from "@/app/admin/scenes/actions";

const BLOCK_LABELS: Record<SceneBlockType, string> = {
  video: "Відео",
  script: "Скрипт",
  link: "Практика",
  task: "Завдання",
  vocab: "Вокабуляр",
};

export default async function AdminScenePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; sceneId: string }>;
  searchParams: Promise<{ error?: string; newTasks?: string; warning?: string }>;
}) {
  const { id: productId, sceneId } = await params;
  const { error, newTasks, warning } = await searchParams;
  const supabase = await createClient();

  const [{ data: scene, error: sceneError }, { data: product }] = await Promise.all([
    supabase
      .from("scenes")
      .select(
        "id, title, short_title, order_index, thumbnail_url, thumbnail_focus_x, thumbnail_focus_y, video_url, video_provider, subtitles, dialogue"
      )
      .eq("id", sceneId)
      .eq("product_id", productId)
      .single(),
    supabase.from("products").select("title").eq("id", productId).single(),
  ]);

  // notFound() — ЛИШЕ коли запису справді нема (0 рядків, без помилки).
  // Раніше error тут узагалі не читався — .single() повертає error і на
  // "0 рядків" (легітимне 404, код PGRST116), і на РЕАЛЬНУ проблему запиту
  // (RLS відхилив, збій з'єднання тощо), обидва варіанти давали data=null і
  // мовчки ставали 404 — сцена, що насправді існує, виглядала видаленою, без
  // жодного сліду в логах чому. Кидаємо помилку (сторінка error.tsx/дефолтна
  // 500, явно відмінна від 404) лише коли error вказує НЕ на "0 рядків".
  if (sceneError && sceneError.code !== "PGRST116") {
    console.error(`Не вдалося завантажити сцену ${sceneId}:`, sceneError.message);
    throw new Error(`Не вдалося завантажити сцену: ${sceneError.message}`);
  }
  if (!scene) notFound();

  // Для кнопки "Створити вправи зі словника" (блок "Завдання" і "Вправи
  // блоку" нижче) — показуємо її лише коли є що обирати.
  const sceneVocab = collectSceneVocab((scene.dialogue ?? []) as { vocab?: VocabItem[] }[]);
  const hasSceneVocab = sceneVocab.length > 0;
  const newTaskIds = newTasks ? newTasks.split(",").filter(Boolean) : [];

  const [
    { data: links },
    { data: tasks },
    { data: taskGroups },
    { data: blocks, error: blocksError },
    { data: contentBlocks },
  ] = await Promise.all([
    supabase
      .from("scene_links")
      .select("id, platform, url, label")
      .eq("scene_id", sceneId)
      .order("order_index"),
    supabase
      .from("tasks")
      .select("id, type, title, config, order_index")
      .eq("scene_id", sceneId)
      .order("order_index"),
    supabase
      .from("task_groups")
      .select("id, title, content_type, points_mode, flat_points, order_index")
      .eq("scene_id", sceneId)
      .order("order_index"),
    supabase
      .from("scene_blocks")
      .select("block_type, ref_id")
      .eq("scene_id", sceneId)
      .order("position")
      .returns<{ block_type: SceneBlockType | "content"; ref_id: string | null }[]>(),
    // Крок 2: сам порядок (включно з довільними content-блоками) визначає
    // scene_blocks вище, ref_id -> id тут; order за created_at — лише для
    // фолбек-гілки нижче (коли scene_blocks порожній/впав).
    supabase
      .from("scene_content_blocks")
      .select("id, title, content_type, content_text, media_url, media_provider, dialogue")
      .eq("scene_id", sceneId)
      .order("created_at"),
  ]);

  if (blocksError) {
    // раніше ця помилка мовчки ховалась за фолбеком DEFAULT_BLOCK_ORDER —
    // адмінка виглядала робочою, хоча реальний запит увесь час падав.
    console.error(
      `Не вдалося завантажити scene_blocks для сцени ${sceneId}:`,
      blocksError.message
    );
  }

  // Максимум балів блоку (для бейджа поруч із назвою) — той самий принцип,
  // що на флет-списку курсу й сторінці матеріалу.
  const memberTasksByGroup = await fetchGroupMemberTasks(
    supabase,
    (taskGroups ?? []).map((g) => g.id)
  );

  // Задачі й блоки ділять одну спільну послідовність order_index у межах
  // сцени (task-order.ts) — зливаємо їх в один список для TaskDragList,
  // той самий принцип, що вже на флет-списку курсу й сторінці матеріалу
  // (admin/courses/[id]/page.tsx, materials/[materialId]/page.tsx).
  type SceneRow =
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
  const sceneRows: SceneRow[] = [
    ...(tasks ?? []).map((t): SceneRow => ({ kind: "task", ...t })),
    ...(taskGroups ?? []).map(
      (g): SceneRow => ({
        kind: "group",
        ...g,
        maxPoints: resolveGroupMaxPoints(g, memberTasksByGroup[g.id] ?? []),
      })
    ),
  ].sort((a, b) => a.order_index - b.order_index);

  const contentBlocksById = new Map((contentBlocks ?? []).map((b) => [b.id, b]));

  // Посилання для додаткових блоків типу 'links' — не в тому самому запиті,
  // що фіксована Практика (content_block_id null): той самий принцип
  // пакетного підвантаження, що вже groupMembers/membersByGroup вище.
  const linksBlockIds = (contentBlocks ?? [])
    .filter((b) => b.content_type === "links")
    .map((b) => b.id);
  const { data: blockLinks } =
    linksBlockIds.length > 0
      ? await supabase
          .from("scene_links")
          .select("id, platform, url, label, content_block_id")
          .in("content_block_id", linksBlockIds)
          .order("order_index")
      : { data: null };
  const linksByBlockId = new Map<string, NonNullable<typeof blockLinks>>();
  for (const link of blockLinks ?? []) {
    if (!link.content_block_id) continue;
    const arr = linksByBlockId.get(link.content_block_id) ?? [];
    arr.push(link);
    linksByBlockId.set(link.content_block_id, arr);
  }

  // Опційно прикріплений набір вправ (0040) — будь-який content-блок може
  // мати щонайбільше один такий task_group (unique partial index), той
  // самий батьківський домен, що вже задачі "Завдання", лише інше
  // батьківство (scene_content_block_id, не scene_id).
  const contentBlockIds = (contentBlocks ?? []).map((b) => b.id);
  const { data: attachedGroups } =
    contentBlockIds.length > 0
      ? await supabase
          .from("task_groups")
          .select("id, scene_content_block_id, points_mode, flat_points")
          .in("scene_content_block_id", contentBlockIds)
      : { data: null };
  const attachedGroupByContentBlockId = new Map(
    (attachedGroups ?? [])
      .filter((g) => g.scene_content_block_id)
      .map((g) => [g.scene_content_block_id as string, g])
  );
  // Одним запитом — і повний список членів (id/type/title, для
  // GroupMemberDragList), і дані для resolveGroupMaxPoints (type/config) —
  // не fetchGroupMemberTasks (block-points.ts), той вибирає лише
  // type/config, без id/title, тут потрібні обидва набори полів разом.
  const attachedGroupIds = (attachedGroups ?? []).map((g) => g.id);
  const { data: attachedGroupMembers } =
    attachedGroupIds.length > 0
      ? await supabase
          .from("tasks")
          .select("id, type, title, config, task_group_id")
          .in("task_group_id", attachedGroupIds)
          .order("order_index")
      : { data: null };
  const membersByAttachedGroupId = new Map<
    string,
    { id: string; type: string; title: string; config: Record<string, unknown> | null }[]
  >();
  for (const m of attachedGroupMembers ?? []) {
    if (!m.task_group_id) continue;
    const arr = membersByAttachedGroupId.get(m.task_group_id) ?? [];
    arr.push({ id: m.id, type: m.type, title: m.title, config: m.config });
    membersByAttachedGroupId.set(m.task_group_id, arr);
  }
  // Кандидати "+ Наявна задача" для будь-якого прикріпленого блоку — вільні
  // задачі ЦІЄЇ Ж сцени (той самий список, що вже sceneRows нижче будує з
  // tasks); окремого запиту не треба.
  const freeSceneTaskCandidates = (tasks ?? []).map((t) => ({ id: t.id, type: t.type, title: t.title }));

  type BlockEntry = { type: string; refId: string | null; label: string; contentType?: string };

  const orderedBlockRows: { block_type: SceneBlockType | "content"; ref_id: string | null }[] =
    blocks && blocks.length > 0
      ? blocks
      : DEFAULT_SCENE_BLOCK_ORDER.map((type) => ({ block_type: type, ref_id: null }));

  const sceneBlocks: BlockEntry[] = orderedBlockRows.map((row) => {
    if (row.block_type === "content") {
      const content = row.ref_id ? contentBlocksById.get(row.ref_id) : undefined;
      return {
        type: "content",
        refId: row.ref_id,
        label: content?.title || "Додатковий блок",
        contentType: content?.content_type,
      };
    }
    return { type: row.block_type, refId: null, label: BLOCK_LABELS[row.block_type] };
  });

  // 'video' може ще не мати рядка в scene_blocks (з'являється лише коли
  // заповнено URL) — але поле для введення URL має бути видиме й
  // перетягувано в адмінці завжди, тому додаємо синтетичну картку, якщо
  // нема. На початок (unshift), не в кінець — video йде першим у
  // DEFAULT_SCENE_BLOCK_ORDER, і в цьому масиві попереду нього серед
  // фіксованих типів нічого стояти не може.
  if (!sceneBlocks.some((b) => b.type === "video")) {
    sceneBlocks.unshift({ type: "video", refId: null, label: "Відео" });
  }

  const videoContent = (
    <SaveForm
      key="video"
      id="scene-video-form"
      action={updateSceneVideo.bind(null, sceneId)}
      className="flex flex-col"
      saveVariant="pill"
    >
      <SceneVideoFields
        initialUrl={scene.video_url ?? ""}
        initialProvider={scene.video_provider ?? "youtube"}
        initialSubtitles={scene.subtitles}
      />
    </SaveForm>
  );

  const scriptContent = (
    <SaveForm
      key="script"
      id="scene-script-form"
      action={updateSceneDialogue.bind(null, sceneId)}
      saveLabel="Зберегти скрипт і вокабуляр"
      className="flex flex-col"
      saveVariant="pill"
    >
      <DialogueEditor />
    </SaveForm>
  );

  // Немає власної форми/кнопки збереження: мутує ТОЙ САМИЙ lines-стан, що
  // й DialogueEditor вище (спільний DialogueStateProvider навколо
  // SceneBlockList нижче) — зберігається разом зі "Скрипт", без другого
  // незалежного знімка dialogue, що міг би мовчки перезаписати перший.
  const vocabContent = (
    <div key="vocab" className="flex flex-col gap-2">
      <VocabPickerDialog productId={productId} sceneId={sceneId} />
      <VocabTable />
      <p className={HINT_TEXT}>Зберігається разом зі &quot;Скрипт&quot;.</p>
    </div>
  );

  const linkContent = (
    <div key="link">
      <LinkDragList
        key={links?.map((l) => l.id).join(",") ?? ""}
        sceneId={sceneId}
        initialLinks={links ?? []}
      />

      <div className="mt-3">
        <AddLinkForm action={addLink.bind(null, sceneId, null)} />
      </div>
    </div>
  );

  // Для кнопки "Розподілити 100 балів" — усі 3 джерела вправ сцени, той
  // самий набір, що resolveGroupMaxPoints/memberTasksByGroup вище: прямі
  // задачі, задачі звичайних блоків, задачі блоків, прикріплених до
  // content-блоків. isGradableTaskType відсіює callout/link/game/embed
  // тощо (без points узагалі) — рахуємо лише щоб показати/сховати кнопку,
  // саму фільтрацію для запису повторює distributeSceneTaskPoints на
  // сервері незалежно.
  const gradableTaskCount = [
    ...(tasks ?? []),
    ...Object.values(memberTasksByGroup).flat(),
    ...(attachedGroupMembers ?? []),
  ].filter((t) => isGradableTaskType(t.type)).length;

  const taskContent = (
    <div key="task">
      {/* Задача "Завдання block cards" — тулбар: 3 indigo-чипи зліва (кожен
          і далі незалежно умовний, як і раніше), головна пілюля «Нове
          завдання» праворуч (margin-left:auto), compact-розмір save-
          пілюлі (savePillClass, save-pill-style.ts). */}
      <div className="flex flex-wrap items-center gap-2">
        {gradableTaskCount > 0 && (
          <ConfirmForm
            action={distributeSceneTaskPoints.bind(null, productId, sceneId)}
            message={`Перезаписати бали для ВСІХ ${gradableTaskCount} ${pluralizeExercisesAccusative(gradableTaskCount)} з автоперевіркою в сцені (сума — рівно 100, пропорційно складності типу)? Поточні бали буде замінено.`}
          >
            <SubmitButton pendingChildren="Розподіляю..." className={`inline-flex items-center gap-1.5 ${INDIGO_CHIP_CLASS}`}>
              <Coins size={15} aria-hidden="true" />
              Розподілити 100 балів
            </SubmitButton>
          </ConfirmForm>
        )}
        <Link
          href={`/admin/courses/${productId}/task-groups/new?sceneId=${sceneId}`}
          className={`inline-flex items-center gap-1.5 ${INDIGO_CHIP_CLASS}`}
        >
          <Plus size={15} aria-hidden="true" />
          Блок
        </Link>
        {hasSceneVocab && (
          <Link
            href={`/admin/courses/${productId}/scenes/${sceneId}/tasks/bulk-from-vocab?anchor=${blockDomId("task")}`}
            title="Створити вправи зі словника"
            aria-label="Створити вправи зі словника"
            className={`inline-flex items-center gap-1.5 ${INDIGO_CHIP_CLASS}`}
          >
            <BookOpen size={15} aria-hidden="true" />
            Вправи зі словника
          </Link>
        )}
        <Link
          href={`/admin/courses/${productId}/tasks/new?sceneId=${sceneId}&anchor=${blockDomId("task")}`}
          className={`ml-auto ${savePillClass("compact")}`}
        >
          <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
          Нове завдання
        </Link>
      </div>

      {warning && (
        <p className="mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          ⚠ {warning}
        </p>
      )}

      <div className="mt-2">
        <TaskDragList
          key={sceneRows.map((r) => r.id).join(",")}
          sceneId={sceneId}
          productId={productId}
          initialRows={sceneRows}
          newTaskIds={newTaskIds}
        />
      </div>
    </div>
  );

  const contentByKey: Record<string, React.ReactNode> = {
    video: videoContent,
    script: scriptContent,
    link: linkContent,
    task: taskContent,
    vocab: vocabContent,
  };

  // Інлайн-редагування контент-блоку прямо в SceneBlockList (Крок 2) — та
  // сама форма полів, що на своїй окремій сторінці не так давно, просто
  // рендериться тут, у своєї картки в спільному drag-списку. 'script'/
  // 'links' — геть інший редактор (DialogueEditor/LinkDragList), не
  // ContentBlockFields — фактичний вміст лежить не в content_text/media_url.
  for (const block of sceneBlocks) {
    if (block.type !== "content" || !block.refId) continue;
    const content = contentBlocksById.get(block.refId);
    if (!content) continue;

    let editor: React.ReactNode;
    if (content.content_type === "script") {
      editor = (
        <SaveForm
          action={updateScriptContentBlock.bind(null, productId, sceneId, block.refId)}
          className="flex flex-col gap-4"
          saveVariant="pill"
          hideActionBar
        >
          {/* Незалежний dialogue цього конкретного додаткового блоку — своя
              окрема ізоляція, НЕ спільна з "Вокабуляром" (той агрегує лише
              scene.dialogue, не dialogue додаткових script-блоків). */}
          <DialogueStateProvider initialDialogue={content.dialogue ?? []}>
            <DialogueEditor />
          </DialogueStateProvider>
          <InlineSaveButton />
        </SaveForm>
      );
    } else if (content.content_type === "links") {
      editor = (
        <div>
          <LinkDragList
            key={(linksByBlockId.get(block.refId) ?? []).map((l) => l.id).join(",")}
            sceneId={sceneId}
            initialLinks={linksByBlockId.get(block.refId) ?? []}
          />
          <div className="mt-3">
            <AddLinkForm action={addLink.bind(null, sceneId, block.refId)} />
          </div>
        </div>
      );
    } else {
      editor = (
        <SaveForm
          action={updateSceneContentBlock.bind(null, productId, sceneId, block.refId)}
          className="flex flex-col gap-4"
          saveVariant="pill"
          hideActionBar
        >
          <ContentBlockFields initialBlock={content} goldLabels />
          <InlineSaveButton />
        </SaveForm>
      );
    }

    // Опційний прикріплений набір вправ (0040) — будь-який тип content-
    // блоку може мати щонайбільше один такий task_group.
    const attachedGroup = attachedGroupByContentBlockId.get(block.refId);
    const exercisesSection = attachedGroup ? (
      <div className="flex flex-col gap-3 pt-1">
        <div className={FIELD_LABEL_CLASS}>
          Вправи блоку
          {(() => {
            const maxPoints = resolveGroupMaxPoints(
              attachedGroup,
              membersByAttachedGroupId.get(attachedGroup.id) ?? []
            );
            return maxPoints > 0 ? ` · ${formatScore(maxPoints)} ${pluralizePoints(maxPoints)}` : "";
          })()}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasSceneVocab && (
            <Link
              href={`/admin/courses/${productId}/scenes/${sceneId}/tasks/bulk-from-vocab?taskGroupId=${attachedGroup.id}&anchor=${blockDomId(`content:${block.refId}`)}`}
              title="Створити вправи зі словника"
              aria-label="Створити вправи зі словника"
              className={`inline-flex items-center gap-1.5 ${INDIGO_CHIP_CLASS}`}
            >
              <BookOpen size={15} aria-hidden="true" />
              Вправи зі словника
            </Link>
          )}
          <Link
            href={`/admin/courses/${productId}/tasks/new?taskGroupId=${attachedGroup.id}&anchor=${blockDomId(`content:${block.refId}`)}`}
            title="Нова задача"
            aria-label="Нова задача"
            className={`ml-auto ${savePillClass("compact")}`}
          >
            <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
            Нове завдання
          </Link>
        </div>

        <GroupMemberDragList
          key={(membersByAttachedGroupId.get(attachedGroup.id) ?? []).map((t) => t.id).join(",")}
          groupId={attachedGroup.id}
          productId={productId}
          initialMembers={membersByAttachedGroupId.get(attachedGroup.id) ?? []}
          sceneId={sceneId}
          newTaskIds={newTaskIds}
          variant="card"
        />

        {freeSceneTaskCandidates.length > 0 && (
          <form action={attachTaskToGroup} className="add-existing-row">
            <input type="hidden" name="task_group_id" value={attachedGroup.id} />
            <div className="add-existing-row-inner">
              <div className="relative min-w-0 flex-1">
                <select
                  name="task_id"
                  required
                  defaultValue=""
                  className={`${CONTENT_FIELD_SELECT_CLASS} w-full`}
                >
                  <option value="" disabled>
                    Обрати наявне завдання сцени
                  </option>
                  {freeSceneTaskCandidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.type}] {c.title}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#4540C8]"
                  aria-hidden="true"
                />
              </div>
              <SubmitButton pendingChildren="Додаю..." className={ADD_EXISTING_CHIP_CLASS}>
                Додати до блоку
              </SubmitButton>
            </div>
          </form>
        )}
      </div>
    ) : (
      <form
        action={attachTaskGroupToContentBlock.bind(null, productId, sceneId, block.refId)}
        className="border-t border-gray-100 pt-3 dark:border-neutral-700"
      >
        <SubmitButton pendingChildren="Додаю..." className={BUTTON_SECONDARY}>
          + Додати вправи до цього блоку
        </SubmitButton>
      </form>
    );

    // Скільки вправ прикріплено (якщо є група) — попереджаємо в тексті
    // підтвердження ЛИШЕ коли є що відкріпляти; для порожньої групи (чи
    // взагалі без групи) звичайний текст без згадки вправ — деталь про
    // "видаляться разом" тут зайва, порожню групу дійсно видаляє каскад.
    const attachedMemberCount = attachedGroup
      ? (membersByAttachedGroupId.get(attachedGroup.id) ?? []).length
      : 0;
    const deleteBlockMessage =
      attachedMemberCount > 0
        ? `До блоку прикріплено ${attachedMemberCount} ${pluralizeExercisesAccusative(attachedMemberCount)} — вони НЕ видаляться, повернуться у звичайний список завдань сцени. Видалити блок? Цю дію не можна скасувати.`
        : "Видалити цей блок? Цю дію не можна скасувати.";

    contentByKey[`content:${block.refId}`] = (
      <div className="flex flex-col gap-4">
        {editor}
        {exercisesSection}
        <div className={DANGER_ZONE_PANEL_CLASS}>
          <span className={DANGER_ZONE_LABEL_CLASS}>Небезпечна зона</span>
          {attachedGroup && (
            <ConfirmForm
              action={deleteTaskGroup.bind(null, attachedGroup.id)}
              message="Вправи блоку буде відкріплено — вони НЕ видаляться, повернуться у звичайний список Завдань сцени. Продовжити?"
            >
              <SubmitButton pendingChildren="..." className={DANGER_BTN_CLASS}>
                <Trash2 size={14} />
                Видалити вправи блоку
              </SubmitButton>
            </ConfirmForm>
          )}
          <ConfirmForm
            action={deleteSceneContentBlock.bind(null, productId, sceneId, block.refId)}
            message={deleteBlockMessage}
          >
            <SubmitButton pendingChildren="Видаляю..." className={DANGER_BTN_STRONG_CLASS}>
              <Trash2 size={14} />
              Видалити блок
            </SubmitButton>
          </ConfirmForm>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-course-page">
      {/* Задача "approved design" — h1 + золота риска: РІВНО той самий
          PageHeader/.cabinet-page-title, що вже сторінка курсу
          (page.tsx, <PageHeader title={product.title} />) — reuse, не
          нова CSS. Пілюлі (тип "Сцена N" + назва курсу) — окремим рядком
          ПІД рискою (та сама структура, що page.tsx: PageHeader без
          titleBadge, тоді окремий mt-4 ряд пілюль нижче). */}
      <PageHeader title="Редагування сцени" />
      <div className="mt-4 flex flex-wrap items-center gap-[10px]">
        <span className="inline-flex h-8 items-center gap-[7px] rounded-full bg-[linear-gradient(90deg,#E8CC7A,#D9B95E)] py-1.5 pl-[11px] pr-3.5 text-[13px] font-extrabold uppercase tracking-[0.1em] text-[#2A2160]">
          <Film size={16} strokeWidth={2.2} aria-hidden="true" />
          Сцена {scene.order_index + 1}
        </span>
        <span className="inline-flex h-8 items-center gap-2 rounded-full bg-[#EEEDFB] px-3.5 py-1.5 text-[13.5px] font-extrabold text-[#2E2A9A]">
          {product?.title ?? ""}
        </span>
      </div>

      {error && (
        <p className="mt-2 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      {/* Задача "merge the two top cards into one" — "Назва сцени"/
          "Коротка назва" і "Картинка сцени" тепер ОДНА картка "Основна
          інформація". updateSceneTitle/updateSceneThumbnail лишаються
          ДВОМА окремими формами/діями (жодних змін серверної логіки, та
          сама умова з коментаря нижче — "saving one must never wipe the
          other"), обидві hideActionBar (власний нижній бар прихований) —
          ОДНА видима кнопка (SceneBasicInfoSave) сабмітить обидві й показує
          спільний стан. "Зберегти все" (SceneStickyActions) тепер теж
          покриває scene-thumbnail-form (додано туди), тож ця кнопка — не
          єдиний спосіб зберегти картинку. */}
      <div className={`mt-4 ${SCENE_CARD_CLASS}`}>
        <h2 className={SCENE_CARD_TITLE_CLASS}>Основна інформація</h2>
        <div className="mt-[9px] h-[4px] w-[44px] rounded-full" style={GOLD_UNDERLINE_SM_STYLE} />

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SaveForm
            id="scene-title-form"
            action={updateSceneTitle.bind(null, sceneId)}
            className="flex flex-col"
            hideActionBar
          >
            <label className={FIELD_LABEL_CLASS}>Назва сцени</label>
            <input name="title" defaultValue={scene.title} required className={GOLD_INPUT_CLASS} />
            <label className={FIELD_LABEL_CLASS}>Коротка назва (для плиток, до 14 символів)</label>
            <input
              name="short_title"
              defaultValue={scene.short_title ?? ""}
              maxLength={14}
              className={GOLD_INPUT_CLASS}
            />
            <p className={HINT_TEXT}>
              Показується на головній у плитці «Час повторити». Якщо порожньо, буде повна назва.
            </p>
          </SaveForm>

          {/* Окрема форма/дія від назви вище — updateSceneThumbnail
              (admin/scenes/actions.ts) звертається лише до thumbnail_url,
              збереження назви/короткої назви її не торкається, і навпаки
              (задача, п. "saving one must never wipe the other"). */}
          <SaveForm
            id="scene-thumbnail-form"
            action={updateSceneThumbnail.bind(null, sceneId)}
            className="flex flex-col"
            hideActionBar
          >
            <label className={FIELD_LABEL_CLASS}>Картинка сцени</label>
            <CoverFocusField
              initialCoverUrl={scene.thumbnail_url ?? null}
              initialFocusX={scene.thumbnail_focus_x ?? 50}
              initialFocusY={scene.thumbnail_focus_y ?? 50}
              urlFieldName="thumbnail_url"
              uploadFieldName={null}
              focusXFieldName="thumbnail_focus_x"
              focusYFieldName="thumbnail_focus_y"
              previewMaxWidthPx={200}
              showLibraryPreview={false}
              emptyText="Картинку ще не додано"
              hintText="16:9, приблизно 640×360. Якщо порожньо, у списку сцен буде показано номер сцени."
              allowRemove
              roundTo={0}
              resetFocusOnChange
              showSceneCropPreviews
            />
          </SaveForm>
        </div>

        <SceneBasicInfoSave />
      </div>

      <section className="mt-[30px]">
        <DialogueStateProvider initialDialogue={scene.dialogue ?? []}>
          <VideoSubtitlesProvider
            initialSubFr={scene.subtitles?.find((s: { lang: string; url: string }) => s.lang === "fr")?.url ?? ""}
            initialSubUk={scene.subtitles?.find((s: { lang: string; url: string }) => s.lang === "uk")?.url ?? ""}
          >
            <SceneBlockList
              key={sceneBlocks.map((b) => b.refId ?? b.type).join(",")}
              sceneId={sceneId}
              initialBlocks={sceneBlocks}
              contentByKey={contentByKey}
            />
          </VideoSubtitlesProvider>
        </DialogueStateProvider>
      </section>

      {/* pb-[94px] — бар тепер 78px високий і стоїть ВПРИТУЛ до
          справжнього низу .cabinet-panel (задача-фікс "flush sticky
          bars"), 78+16=94 — єдине, що оберігає останній блок/цю кнопку
          від того, щоб опинитись ПІД баром. Запас — на контенті, НЕ на
          самому барі (задача явно розділяє ці два місця). */}
      <div className="pb-[94px]">
        <Link
          href={`/admin/courses/${productId}/scene-content-blocks/new?sceneId=${sceneId}`}
          className={ADD_BLOCK_PLATE_CLASS}
        >
          <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[#E8CC7A]">
            <Plus size={16} strokeWidth={3} color="#2A2160" aria-hidden="true" />
          </span>
          <span className="text-[16px] font-extrabold text-[#8A6A1C]">Додати блок</span>
        </Link>
      </div>

      <SceneStickyActions productId={productId} sceneId={sceneId} />
    </div>
  );
}
