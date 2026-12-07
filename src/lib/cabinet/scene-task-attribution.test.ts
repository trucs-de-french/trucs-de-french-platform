// Немає тестового фреймворку в проєкті — простий assert-скрипт, той
// самий принцип, що mistakes-overview.test.ts.
// Запуск вручну: npx tsx src/lib/cabinet/scene-task-attribution.test.ts
import {
  resolveTaskSceneId,
  buildGradableTasksByScene,
  buildVisibleContentBlockIds,
  type AttributableTaskGroup,
  type AttributableContentBlock,
} from "./scene-task-attribution";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL: ${label}`);
  }
}

const noGroups = new Map<string, AttributableTaskGroup>();
const noBlocks = new Map<string, AttributableContentBlock>();
const noVisible = new Set<string>();

// 1. Direct task.scene_id wins outright, group/content maps irrelevant.
{
  const sceneId = resolveTaskSceneId({ id: "t1", scene_id: "s1", task_group_id: null }, noGroups, noBlocks, noVisible);
  assert(sceneId === "s1", "direct scene_id resolves to itself");
}

// 2. Task in a scene-level task_group (task_groups.scene_id set).
{
  const groups = new Map<string, AttributableTaskGroup>([
    ["g1", { id: "g1", scene_id: "s1", scene_content_block_id: null }],
  ]);
  const sceneId = resolveTaskSceneId({ id: "t1", scene_id: null, task_group_id: "g1" }, groups, noBlocks, noVisible);
  assert(sceneId === "s1", "task in a scene-level group resolves to the group's scene");
}

// 3. Task in a content-block-attached group, block IS visible (wired into scene_blocks).
{
  const groups = new Map<string, AttributableTaskGroup>([
    ["g1", { id: "g1", scene_id: null, scene_content_block_id: "cb1" }],
  ]);
  const blocks = new Map<string, AttributableContentBlock>([["cb1", { id: "cb1", scene_id: "s1" }]]);
  const visible = new Set(["cb1"]);
  const sceneId = resolveTaskSceneId({ id: "t1", scene_id: null, task_group_id: "g1" }, groups, blocks, visible);
  assert(sceneId === "s1", "task in a visible content-block-attached group resolves to the block's scene");
}

// 4. Same as #3, but the content block is NOT wired into scene_blocks
//    (not in visibleContentBlockIds) -> invisible to the student -> excluded.
{
  const groups = new Map<string, AttributableTaskGroup>([
    ["g1", { id: "g1", scene_id: null, scene_content_block_id: "cb1" }],
  ]);
  const blocks = new Map<string, AttributableContentBlock>([["cb1", { id: "cb1", scene_id: "s1" }]]);
  const sceneId = resolveTaskSceneId({ id: "t1", scene_id: null, task_group_id: "g1" }, groups, blocks, noVisible);
  assert(sceneId === null, "content block not wired into scene_blocks -> task excluded (invisible to the student)");
}

// 5. Orphan: task_group_id set but no matching group row at all.
{
  const sceneId = resolveTaskSceneId({ id: "t1", scene_id: null, task_group_id: "ghost" }, noGroups, noBlocks, noVisible);
  assert(sceneId === null, "task_group_id pointing at a missing group row -> excluded");
}

// 6. Group exists but has neither scene_id nor scene_content_block_id.
{
  const groups = new Map<string, AttributableTaskGroup>([
    ["g1", { id: "g1", scene_id: null, scene_content_block_id: null }],
  ]);
  const sceneId = resolveTaskSceneId({ id: "t1", scene_id: null, task_group_id: "g1" }, groups, noBlocks, noVisible);
  assert(sceneId === null, "group with neither scene_id nor scene_content_block_id -> excluded");
}

// 7. No scene_id and no task_group_id at all (e.g. a DELF-only task).
{
  const sceneId = resolveTaskSceneId({ id: "t1", scene_id: null, task_group_id: null }, noGroups, noBlocks, noVisible);
  assert(sceneId === null, "no scene, no group -> excluded");
}

// 8. buildVisibleContentBlockIds — only block_type "content" rows with a ref_id count.
{
  const visible = buildVisibleContentBlockIds([
    { block_type: "content", ref_id: "cb1" },
    { block_type: "content", ref_id: null },
    { block_type: "video", ref_id: "cb2" },
    { block_type: "task", ref_id: null },
  ]);
  assert(visible.has("cb1") && !visible.has("cb2") && visible.size === 1, "only content-type rows with a ref_id are visible");
}

// 9. buildGradableTasksByScene — non-gradable task types excluded even with a valid scene.
{
  const tasks = [
    { id: "t1", type: "multiple_choice", scene_id: "s1", task_group_id: null },
    { id: "t2", type: "vocab_quiz", scene_id: "s1", task_group_id: null },
  ];
  const map = buildGradableTasksByScene(tasks, noGroups, noBlocks, noVisible);
  assert((map.get("s1") ?? []).length === 1, "non-gradable task types are excluded from the scene's task list");
  assert((map.get("s1") ?? [])[0]?.id === "t1", "the gradable task is the one kept");
}

// 10. buildGradableTasksByScene — mixes direct tasks and group (both kinds) members
//     into the same scene bucket, in the order given (order_index is the
//     caller's concern, not this builder's).
{
  const tasks = [
    { id: "direct", type: "multiple_choice", scene_id: "s1", task_group_id: null },
    { id: "scene-group", type: "fill_blank", scene_id: null, task_group_id: "g1" },
    { id: "block-group", type: "true_false", scene_id: null, task_group_id: "g2" },
    { id: "invisible-block-group", type: "reorder", scene_id: null, task_group_id: "g3" },
  ];
  const groups = new Map<string, AttributableTaskGroup>([
    ["g1", { id: "g1", scene_id: "s1", scene_content_block_id: null }],
    ["g2", { id: "g2", scene_id: null, scene_content_block_id: "cb1" }],
    ["g3", { id: "g3", scene_id: null, scene_content_block_id: "cb2" }],
  ]);
  const blocks = new Map<string, AttributableContentBlock>([
    ["cb1", { id: "cb1", scene_id: "s1" }],
    ["cb2", { id: "cb2", scene_id: "s1" }],
  ]);
  const visible = new Set(["cb1"]); // cb2 intentionally not wired into scene_blocks
  const map = buildGradableTasksByScene(tasks, groups, blocks, visible);
  const ids = (map.get("s1") ?? []).map((t) => t.id);
  assert(
    JSON.stringify(ids) === JSON.stringify(["direct", "scene-group", "block-group"]),
    "direct + scene-group + visible block-group tasks counted; invisible block-group task excluded"
  );
}

if (failures > 0) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
} else {
  console.log("All scene-task-attribution tests passed.");
}
