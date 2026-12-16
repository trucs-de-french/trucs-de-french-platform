// Немає тестового фреймворку в проєкті — той самий принцип, що
// video.test.ts/vocab-picker.test.ts. Запуск вручну:
// npx tsx src/lib/admin-notes-filter.test.ts
import { filterNotes, countByGroup, type AdminNoteRow } from "./admin-notes-filter";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL ${label}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

function note(partial: Partial<AdminNoteRow> & { id: string }): AdminNoteRow {
  return {
    note_group: "video",
    kind: "note",
    title: "Заголовок",
    body: "Текст нотатки",
    warning: null,
    sort_order: 0,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

const notes: AdminNoteRow[] = [
  note({ id: "1", note_group: "video", title: "CapCut: експорт відео", body: "Роздільність 720p" }),
  note({ id: "2", note_group: "video", title: "HandBrake", body: "Constant Quality RF 25" }),
  note({ id: "3", note_group: "subtitles", title: "Правила WebVTT", body: "WEBVTT заголовок файлу" }),
  note({ id: "4", note_group: "other", title: "Типові граблі", body: "git push Everything up-to-date" }),
];

// --- filterNotes: group only ------------------------------------------
{
  assert(filterNotes(notes, "all", "").length === 4, "filterNotes: all groups, no search -> all 4");
  assert(filterNotes(notes, "video", "").length === 2, "filterNotes: video group -> 2");
  assert(filterNotes(notes, "image_prompts", "").length === 0, "filterNotes: empty group -> 0");
}

// --- filterNotes: search, case-insensitive, title or body --------------
{
  assert(
    filterNotes(notes, "all", "capcut").map((n) => n.id).join(",") === "1",
    "filterNotes: search by title, case-insensitive"
  );
  assert(
    filterNotes(notes, "all", "WEBVTT").map((n) => n.id).join(",") === "3",
    "filterNotes: search by body, case-insensitive"
  );
  assert(filterNotes(notes, "all", "немає такого").length === 0, "filterNotes: no match -> 0");
  assert(filterNotes(notes, "all", "   ").length === 4, "filterNotes: whitespace-only search -> no filtering");
}

// --- filterNotes: group + search combined -------------------------------
{
  assert(
    filterNotes(notes, "video", "handbrake").map((n) => n.id).join(",") === "2",
    "filterNotes: group AND search combined"
  );
  assert(filterNotes(notes, "subtitles", "handbrake").length === 0, "filterNotes: search matches wrong group -> 0");
}

// --- countByGroup: independent of search, covers all 4 keys ------------
{
  const counts = countByGroup(notes);
  assert(counts.video === 2, "countByGroup: video count");
  assert(counts.subtitles === 1, "countByGroup: subtitles count");
  assert(counts.image_prompts === 0, "countByGroup: image_prompts count (empty)");
  assert(counts.other === 1, "countByGroup: other count");
  assert(countByGroup([]).video === 0, "countByGroup: empty input -> all zero");
}

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll admin-notes-filter checks passed.");
}
