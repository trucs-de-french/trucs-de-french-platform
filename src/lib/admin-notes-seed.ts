import type { NoteGroup, NoteKind } from "./admin-notes-filter";

// Стартові нотатки — задача "Нотатки, старт" (4): вставляються ОДНИМ
// insert, лише за явним кліком "Додати стартові нотатки" (admin/notes/
// actions.ts, seedStarterNotes), ніколи автоматично. sort_order — позиція
// в МЕЖАХ своєї групи (не наскрізний індекс масиву) — actions.ts рахує це
// при вставці, тут лише порядок масиву в межах кожної group визначає
// відносний sort_order. image_prompts свідомо без стартових нотаток
// (задача) — вчителька додає перший промпт сама.
export type AdminNoteSeed = {
  group: NoteGroup;
  kind: NoteKind;
  title: string;
  body: string;
  warning?: string;
};

export const ADMIN_NOTES_SEED: AdminNoteSeed[] = [
  {
    group: "video",
    kind: "note",
    title: "CapCut: експорт відео для платформи",
    body: `Роздільність 720p, кодек H.264, формат mp4, 30 fps.
Бітрейт «Lower» (з «Recommended» виходить близько 6,5 Мбіт/с, це забагато).
Колірний простір Rec.709 SDR. Експорт аудіо і GIF вимкнути.
Ціль: до ~100 МБ на 6–7 хвилин відео.
Уникати HEVC і 1080p. Чорні поля нормальні.`,
  },
  {
    group: "video",
    kind: "note",
    title: "HandBrake: стиснення готового відео",
    body: `Preset Fast 720p30, Constant Quality RF 25–26, контейнер mp4.
Ціль: 80–120 МБ на ~6 хвилин. Для нових відео одразу ставити в CapCut бітрейт «Lower» або RF близько 25.
ffmpeg і brew на цьому Mac немає, тому стискати саме в HandBrake.
Після заміни відео в конструкторі старий файл у R2 треба видалити вручну (Cloudflare, бакет task-audio, Objects).`,
  },
  {
    group: "video",
    kind: "note",
    title: "Завантаження відео в конструкторі",
    body: `Ліміт завантаження в дашборді Cloudflare 300 МБ, тому відео робимо легшим.
У конструкторі файли до 100 МБ перевіряються за відбитком SHA-256: однакові файли повторно не завантажуються, показується «Файл уже є у сховищі, повторно не завантажено».
Повідомлення «Failed to fetch» при завантаженні означає проблему CORS (origin не вказаний у налаштуваннях бакета) або мережу.`,
  },
  {
    group: "subtitles",
    kind: "note",
    title: "Субтитри через Gemini: процес",
    body: `1. Gemini Pro в AI Studio, temperature 0. На кожен фрагмент 2–3 хвилини новий чат.
2. Французький текст виправити вручну до перекладу.
3. Перевірити три контрольні точки: початок, середина, кінець. За потреби зробити лінійну корекцію часу.
4. Gemini бачить приблизно 1 кадр на секунду, тож точність часу ±1 с. Кращий таймінг дають CapCut Auto captions або MacWhisper.`,
  },
  {
    group: "subtitles",
    kind: "note",
    title: "Правила WebVTT для платформи",
    body: `Файл починається з рядка WEBVTT і порожнього рядка.
Час у цілих секундах із «.000».
Один рядок на репліку, до 42 символів, без «...».
Репліка триває 1–4 секунди, реплiки не перетинаються.
У файлах FR і UK однакова кількість реплік і однакові рядки часу.
Імена файлів: clip01.fr.vtt і clip01.uk.vtt.
Зберігати в TextEdit у режимі plain text, кодування UTF-8.`,
  },
  {
    group: "subtitles",
    kind: "note",
    title: "Імпорт скрипта з субтитрів у сцену",
    body: `1. У блоці «Відео» сцени завантажити .vtt для FR і UK.
2. У блоці «Скрипт» натиснути «Імпорт із субтитрів відео».
3. Залишити галочку «Об'єднувати рядки в речення» (групи закриваються на . ! ? …, паузі від 2 с або 220 символах) і вказати мовця за замовчуванням.
4. Підтвердити заміну скрипта. Нічого не зберігається, доки не натиснути «Зберегти скрипт і вокабуляр».
Лексика переноситься лише для незмінених реплік.`,
  },
  {
    group: "other",
    kind: "note",
    title: "Cloudflare R2 і CORS",
    body: `Бакети: task-audio (аудіо, відео, субтитри), task-images (картинки), task-html-games (HTML-ігри).
Картинки віддаються з images.trucsdefrench.com, аудіо й відео з media.trucsdefrench.com.
CORS для task-audio: методи GET, HEAD, PUT; заголовки *; ExposeHeaders ETag, Content-Length, Content-Range, Accept-Ranges. Для відео обов'язкові Range і Accept-Ranges. У origin мають бути Netlify-адреса, http://localhost:3000 і http://localhost:3001.`,
  },
  {
    group: "other",
    kind: "note",
    title: "Типові граблі",
    body: `git push може написати «Everything up-to-date», якщо коміти вже на GitHub: перевірити git log --oneline -3.
Кеш Supabase PostgREST: виконати NOTIFY pgrst, 'reload schema'.
У Tailwind v4 border без кольору дорівнює currentColor, колір вказувати завжди.
Кеш Next: rm -rf .next і знову npm run dev.
npm run dev не підхоплює нові змінні .env.local без перезапуску.
Новий тип завдання: спочатку застосувати CHECK-міграцію, потім зберігати завдання.
«Потрібна авторизація» у практиці означає протерміновану сесію.
Тестувати на localhost:3001, не на продакшні.`,
  },
  {
    group: "other",
    kind: "note",
    title: "Пуш: порядок дій",
    body: `1. cd /Users/tanya/dev/french-cinema-platform
2. git status --short (має бути порожнім)
3. git log --oneline origin/main..HEAD
4. npm run build
5. git push origin main і побачити рядок «… main -> main»
6. Дочекатися в Netlify статусу Published
7. Перевірити прод: https://app.trucsdefrench.com`,
  },
  {
    group: "other",
    kind: "note",
    title: "Перед запуском студентам",
    body: `Стиснути тестове відео й видалити старі файли в R2.
Очистити тестове сміття в R2.
Видалити таблицю tasks_config_backup_polite_vy після підтвердження.
Вимкнути публічний доступ r2.dev, якщо він ще ввімкнений.
Відкликати старий токен GitHub.
Юридичні сторінки, оплата (WayForPay), перевірка листів і доступів.
Пройти сцену, вправи й тест рівня як студент на телефоні.`,
  },
];
