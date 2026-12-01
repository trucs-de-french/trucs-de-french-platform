// Немає тестового фреймворку в проєкті — той самий принцип, що
// train5-session.test.ts. Запуск вручну:
// npx tsx src/lib/cabinet/repeat-scenes.test.ts
import { selectRepeatScenes, countRepeatScenes, type RepeatSceneCandidate } from "./repeat-scenes";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL ${label}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

const NOW = new Date("2026-12-01T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
function daysAgo(n: number): string {
  return new Date(NOW.getTime() - n * DAY).toISOString();
}

function scene(partial: Partial<RepeatSceneCandidate> & { sceneId: string }): RepeatSceneCandidate {
  return {
    productId: "p1",
    title: `Scene ${partial.sceneId}`,
    shortTitle: null,
    pointsEarned: 0,
    pointsPossible: 10,
    percent: 100,
    lastAttemptAt: daysAgo(1),
    ...partial,
  };
}

// --- empty / fresh -------------------------------------------------------
{
  const r = selectRepeatScenes([], NOW);
  assert(r.state === "empty" && r.items.length === 0, "empty: no attempted scenes at all");
}
{
  const r = selectRepeatScenes(
    [scene({ sceneId: "a", percent: 100, lastAttemptAt: daysAgo(1) }), scene({ sceneId: "b", percent: 90, lastAttemptAt: daysAgo(2) })],
    NOW
  );
  assert(r.state === "fresh" && r.items.length === 0, "fresh: attempted scenes exist, none weak/stale");
}

// --- weak: sorted ascending by percent, then older lastAttemptAt first --
{
  const r = selectRepeatScenes(
    [
      scene({ sceneId: "a", percent: 50, lastAttemptAt: daysAgo(1) }),
      scene({ sceneId: "b", percent: 20, lastAttemptAt: daysAgo(5) }),
      scene({ sceneId: "c", percent: 20, lastAttemptAt: daysAgo(10) }),
    ],
    NOW
  );
  assert(r.state === "items", "weak: state is items");
  assert(
    r.items.map((i) => i.sceneId).join(",") === "c,b,a",
    `weak: sorted by percent asc then older-first, got ${r.items.map((i) => i.sceneId).join(",")}`
  );
}

// --- top-up with stale ----------------------------------------------------
{
  const r = selectRepeatScenes(
    [
      scene({ sceneId: "weak1", percent: 30, lastAttemptAt: daysAgo(1) }),
      scene({ sceneId: "fresh1", percent: 95, lastAttemptAt: daysAgo(1) }), // not stale, not weak
      scene({ sceneId: "stale1", percent: 100, lastAttemptAt: daysAgo(20) }),
      scene({ sceneId: "stale2", percent: 90, lastAttemptAt: daysAgo(9) }),
    ],
    NOW
  );
  assert(r.state === "items", "top-up: state is items");
  assert(
    r.items.map((i) => i.sceneId).join(",") === "weak1,stale1,stale2",
    `top-up: weak first then stale oldest-first, got ${r.items.map((i) => i.sceneId).join(",")}`
  );
}

// --- cap at 3 --------------------------------------------------------------
{
  const r = selectRepeatScenes(
    [
      scene({ sceneId: "a", percent: 10, lastAttemptAt: daysAgo(1) }),
      scene({ sceneId: "b", percent: 20, lastAttemptAt: daysAgo(1) }),
      scene({ sceneId: "c", percent: 30, lastAttemptAt: daysAgo(1) }),
      scene({ sceneId: "d", percent: 40, lastAttemptAt: daysAgo(1) }),
    ],
    NOW
  );
  assert(r.items.length === 3, `cap at 3: got ${r.items.length}`);
  assert(r.items.map((i) => i.sceneId).join(",") === "a,b,c", "cap at 3: keeps the 3 weakest");
}

// --- countRepeatScenes: uncapped total vs. capped displayed list -------
{
  const candidates = [
    scene({ sceneId: "a", percent: 10, lastAttemptAt: daysAgo(1) }),
    scene({ sceneId: "b", percent: 20, lastAttemptAt: daysAgo(1) }),
    scene({ sceneId: "c", percent: 30, lastAttemptAt: daysAgo(1) }),
    scene({ sceneId: "d", percent: 40, lastAttemptAt: daysAgo(1) }),
    scene({ sceneId: "e", percent: 50, lastAttemptAt: daysAgo(1) }),
  ];
  const total = countRepeatScenes(candidates, NOW);
  const displayed = selectRepeatScenes(candidates, NOW).items.length;
  assert(total === 5, `countRepeatScenes: uncapped total, got ${total}`);
  assert(displayed === 3, `countRepeatScenes: displayed list still capped at 3, got ${displayed}`);
  assert(total > displayed, "countRepeatScenes: total > displayed when candidates exceed the cap");
}

// --- no duplicates -----------------------------------------------------
{
  const r = selectRepeatScenes(
    [scene({ sceneId: "a", percent: 10, lastAttemptAt: daysAgo(1) }), scene({ sceneId: "a", percent: 10, lastAttemptAt: daysAgo(1) })],
    NOW
  );
  assert(r.items.length === 1, `no duplicates: got ${r.items.length}`);
}

// --- boundary: exactly 70% is not weak -------------------------------------
{
  const r = selectRepeatScenes([scene({ sceneId: "a", percent: 70, lastAttemptAt: daysAgo(1) })], NOW);
  assert(r.state === "fresh", "boundary 70%: not weak (fresh, since also not stale)");
}

// --- boundary: exactly 7 days is not stale ---------------------------------
{
  const r = selectRepeatScenes([scene({ sceneId: "a", percent: 100, lastAttemptAt: daysAgo(7) })], NOW);
  assert(r.state === "fresh", "boundary 7 days: not stale yet (fresh)");
}
{
  const r = selectRepeatScenes([scene({ sceneId: "a", percent: 100, lastAttemptAt: daysAgo(7.01) })], NOW);
  assert(r.state === "items" && r.items[0]?.sceneId === "a", "boundary 7 days + epsilon: now stale");
}

// --- shortTitle: pure pass-through, does not affect selection --------------
{
  const r = selectRepeatScenes(
    [
      scene({ sceneId: "a", percent: 10, lastAttemptAt: daysAgo(1), shortTitle: "Au café" }),
      scene({ sceneId: "b", percent: 20, lastAttemptAt: daysAgo(1), shortTitle: null }),
    ],
    NOW
  );
  assert(r.items[0]?.shortTitle === "Au café", "shortTitle: passed through unchanged when set");
  assert(r.items[1]?.shortTitle === null, "shortTitle: passed through as null when unset");
}

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll repeat-scenes checks passed.");
}
