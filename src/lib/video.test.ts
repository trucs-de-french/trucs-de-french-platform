// Немає тестового фреймворку в проєкті — той самий принцип, що
// vocab-picker.test.ts. Запуск вручну:
// npx tsx src/lib/video.test.ts
import { extractYoutubeId, toEmbedUrl, isYouTubeUrl, isGdriveUrl } from "./video";

let failures = 0;
function assert(condition: boolean, label: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL ${label}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

// --- extractYoutubeId: null-safety (задача-фікс "scene page crashes") ----
{
  assert(extractYoutubeId(null) === null, "extractYoutubeId: null -> null, no throw");
  assert(extractYoutubeId(undefined) === null, "extractYoutubeId: undefined -> null, no throw");
  assert(extractYoutubeId("") === null, "extractYoutubeId: empty string -> null");
  assert(
    extractYoutubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ") === "dQw4w9WgXcQ",
    "extractYoutubeId: youtube watch URL"
  );
  assert(extractYoutubeId("https://youtu.be/dQw4w9WgXcQ") === "dQw4w9WgXcQ", "extractYoutubeId: youtu.be URL");
  assert(
    extractYoutubeId("https://images.trucsdefrench.com/scene.mp4") === null,
    "extractYoutubeId: non-YouTube URL -> null"
  );
}

// --- toEmbedUrl: null-safety ----------------------------------------------
{
  assert(toEmbedUrl(null, "youtube") === null, "toEmbedUrl: null url, youtube provider -> null, no throw");
  assert(toEmbedUrl(undefined, "youtube") === null, "toEmbedUrl: undefined url -> null, no throw");
  assert(toEmbedUrl("", "youtube") === null, "toEmbedUrl: empty string url -> null");
  assert(toEmbedUrl(null, null) === null, "toEmbedUrl: null url, null provider -> null");
  assert(
    toEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube") ===
      "https://www.youtube.com/embed/dQw4w9WgXcQ?playsinline=1",
    "toEmbedUrl: youtube watch URL -> embed URL"
  );
  assert(
    toEmbedUrl("https://youtu.be/dQw4w9WgXcQ", "youtube") ===
      "https://www.youtube.com/embed/dQw4w9WgXcQ?playsinline=1",
    "toEmbedUrl: youtu.be URL -> embed URL"
  );
  // Не YouTube/Drive (R2-файл) з provider=null — повертається як є, той
  // самий шлях, що scene.video_provider="file" мав би обрати VideoPlayer
  // напряму (page.tsx), а не toEmbedUrl — тут лише перевірка, що сама
  // функція не ламає/не чіпає такий URL, якщо її все одно покликали.
  assert(
    toEmbedUrl("https://images.trucsdefrench.com/videos/scene.mp4", null) ===
      "https://images.trucsdefrench.com/videos/scene.mp4",
    "toEmbedUrl: file/R2 video URL, no provider -> unchanged"
  );
  assert(
    toEmbedUrl("https://drive.google.com/file/d/abc123/view", "gdrive") ===
      "https://drive.google.com/file/d/abc123/preview",
    "toEmbedUrl: gdrive URL -> embed URL"
  );
  assert(
    toEmbedUrl("https://images.trucsdefrench.com/videos/scene.mp4", "youtube") ===
      "https://images.trucsdefrench.com/videos/scene.mp4",
    "toEmbedUrl: non-matching youtube provider -> original url returned unchanged"
  );
}

// --- isYouTubeUrl/isGdriveUrl: null-safety --------------------------------
{
  assert(isYouTubeUrl(null) === false, "isYouTubeUrl: null -> false, no throw");
  assert(isYouTubeUrl(undefined) === false, "isYouTubeUrl: undefined -> false, no throw");
  assert(isYouTubeUrl("") === false, "isYouTubeUrl: empty string -> false");
  assert(isYouTubeUrl("https://youtu.be/dQw4w9WgXcQ") === true, "isYouTubeUrl: youtu.be URL -> true");
  assert(isGdriveUrl(null) === false, "isGdriveUrl: null -> false, no throw");
  assert(isGdriveUrl(undefined) === false, "isGdriveUrl: undefined -> false, no throw");
  assert(
    isGdriveUrl("https://drive.google.com/file/d/abc123/view") === true,
    "isGdriveUrl: drive URL -> true"
  );
}

if (failures > 0) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
} else {
  console.log("\nAll video helper checks passed.");
}
