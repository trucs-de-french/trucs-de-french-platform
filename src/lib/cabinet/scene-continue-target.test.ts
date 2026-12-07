// Немає тестового фреймворку в проєкті — простий assert-скрипт, той
// самий принцип, що scene-task-attribution.test.ts.
// Запуск вручну: npx tsx src/lib/cabinet/scene-continue-target.test.ts
import { resolveContinueTarget, type ContinueTargetScene } from "./scene-continue-target";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL: ${label}`);
  }
}

function scene(
  id: string,
  number: number,
  status: ContinueTargetScene["status"],
  tasksDone: number,
  href: string | null = `/courses/p/scenes/${id}`
): ContinueTargetScene {
  return { id, number, status, tasksDone, href };
}

// 1. Never attempted anything -> "start" on the first available scene.
{
  const scenes = [scene("s1", 1, "not_started", 0), scene("s2", 2, "not_started", 0)];
  const target = resolveContinueTarget(scenes, new Map(), new Map());
  assert(target?.kind === "start" && target.sceneId === "s1", "no attempts at all -> start on scene 1");
}

// 2. Unfinished last scene -> kept ("continue" on that same scene).
{
  const scenes = [
    scene("s1", 1, "completed", 2),
    scene("s2", 2, "in_progress", 1),
    scene("s3", 3, "not_started", 0),
  ];
  const gradableTaskIdsByScene = new Map([
    ["s1", ["t1", "t2"]],
    ["s2", ["t3"]],
  ]);
  const lastAttemptAtByTaskId = new Map([
    ["t1", "2026-01-01"],
    ["t2", "2026-01-02"],
    ["t3", "2026-01-03"], // latest overall, belongs to s2 (in_progress)
  ]);
  const target = resolveContinueTarget(scenes, gradableTaskIdsByScene, lastAttemptAtByTaskId);
  assert(target?.kind === "continue" && target.sceneId === "s2", "unfinished last-attempted scene is kept as the target");
}

// 3. Completed last scene, with a LATER unfinished one -> jumps forward
//    to the next incomplete scene by number, not the first one.
{
  const scenes = [
    scene("s1", 1, "completed", 1),
    scene("s2", 2, "completed", 1), // last attempted, but done
    scene("s3", 3, "not_started", 0),
  ];
  const gradableTaskIdsByScene = new Map([
    ["s1", ["t1"]],
    ["s2", ["t2"]],
  ]);
  const lastAttemptAtByTaskId = new Map([
    ["t1", "2026-01-01"],
    ["t2", "2026-01-02"], // latest overall, belongs to s2 (completed)
  ]);
  const target = resolveContinueTarget(scenes, gradableTaskIdsByScene, lastAttemptAtByTaskId);
  assert(target?.kind === "startNext" && target.sceneId === "s3", "completed last scene jumps forward to the next incomplete scene (no prior attempt there -> startNext)");
}

// 3b. Same as #3, but the forward scene already has its own attempt ->
//     "continue", not "startNext".
{
  const scenes = [
    scene("s1", 1, "completed", 1),
    scene("s2", 2, "completed", 1),
    scene("s3", 3, "in_progress", 1),
  ];
  const gradableTaskIdsByScene = new Map([
    ["s1", ["t1"]],
    ["s2", ["t2"]],
    ["s3", ["t3", "t4"]],
  ]);
  const lastAttemptAtByTaskId = new Map([
    ["t1", "2026-01-01"],
    ["t2", "2026-01-02"],
    ["t3", "2026-01-03"],
  ]);
  const target = resolveContinueTarget(scenes, gradableTaskIdsByScene, lastAttemptAtByTaskId);
  assert(target?.kind === "continue" && target.sceneId === "s3", "forward scene with its own prior attempt resolves to continue, not startNext");
}

// 4. Wrap to the start: the last-attempted scene is the LAST one and is
//    completed, with an earlier incomplete scene -> wraps to scene 1.
{
  const scenes = [
    scene("s1", 1, "not_started", 0),
    scene("s2", 2, "completed", 1),
    scene("s3", 3, "completed", 1), // last attempted (highest number), done
  ];
  const gradableTaskIdsByScene = new Map([
    ["s2", ["t2"]],
    ["s3", ["t3"]],
  ]);
  const lastAttemptAtByTaskId = new Map([
    ["t2", "2026-01-01"],
    ["t3", "2026-01-05"], // latest overall, belongs to s3 (completed, last scene)
  ]);
  const target = resolveContinueTarget(scenes, gradableTaskIdsByScene, lastAttemptAtByTaskId);
  assert(target?.kind === "startNext" && target.sceneId === "s1", "no incomplete scene after the last-attempted one -> wraps to the first incomplete scene");
}

// 5. Everything completed -> "repeat" on the first available scene.
{
  const scenes = [scene("s1", 1, "completed", 1), scene("s2", 2, "completed", 1)];
  const gradableTaskIdsByScene = new Map([
    ["s1", ["t1"]],
    ["s2", ["t2"]],
  ]);
  const lastAttemptAtByTaskId = new Map([
    ["t1", "2026-01-01"],
    ["t2", "2026-01-02"],
  ]);
  const target = resolveContinueTarget(scenes, gradableTaskIdsByScene, lastAttemptAtByTaskId);
  assert(target?.kind === "repeat" && target.sceneId === "s1", "every available scene completed -> repeat on the first one");
}

// 6. Coming-soon scenes are never targets: a coming_soon scene has
//    href=null and must be skipped both as the "first available" scene
//    and when searching forward/wrapping.
{
  const scenes = [
    scene("s1", 1, "coming_soon", 0, null),
    scene("s2", 2, "completed", 1),
    scene("s3", 3, "coming_soon", 0, null),
    scene("s4", 4, "not_started", 0),
  ];
  const gradableTaskIdsByScene = new Map([["s2", ["t2"]]]);
  const lastAttemptAtByTaskId = new Map([["t2", "2026-01-01"]]);
  const target = resolveContinueTarget(scenes, gradableTaskIdsByScene, lastAttemptAtByTaskId);
  assert(target?.kind === "startNext" && target.sceneId === "s4", "coming_soon scenes are skipped both as fallback-first and when scanning forward");
}

// 6b. Coming-soon skipped even for the "never attempted" branch (first
//     AVAILABLE scene, not literally scenes[0]).
{
  const scenes = [scene("s1", 1, "coming_soon", 0, null), scene("s2", 2, "not_started", 0)];
  const target = resolveContinueTarget(scenes, new Map(), new Map());
  assert(target?.kind === "start" && target.sceneId === "s2", "never-attempted fallback also skips a leading coming_soon scene");
}

// 7. Group-task attempt: the helper does not care where a task id came
//    from (direct task or a task-group member resolved by scene-task-
//    attribution.ts upstream) — a scene's gradable task ids list and
//    lastAttemptAtByTaskId map already carry group-member task ids
//    merged in by the caller, and resolution works identically.
{
  const scenes = [scene("s1", 1, "completed", 1), scene("s2", 2, "in_progress", 1)];
  // "group-task" stands in for a task_group member whose effective scene
  // (resolveTaskSceneId) was already resolved to s2 by the caller before
  // building this map — this helper just sees a task id, same as any other.
  const gradableTaskIdsByScene = new Map([
    ["s1", ["direct-task"]],
    ["s2", ["group-task"]],
  ]);
  const lastAttemptAtByTaskId = new Map([
    ["direct-task", "2026-01-01"],
    ["group-task", "2026-01-02"],
  ]);
  const target = resolveContinueTarget(scenes, gradableTaskIdsByScene, lastAttemptAtByTaskId);
  assert(target?.kind === "continue" && target.sceneId === "s2", "a group-member task's attempt is treated the same as a direct task's");
}

if (failures > 0) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
} else {
  console.log("All scene-continue-target tests passed.");
}
