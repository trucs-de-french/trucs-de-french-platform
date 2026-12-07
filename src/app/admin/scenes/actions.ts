"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacher, requireTeacherOrThrow } from "@/lib/auth/require-teacher";
import type { ActionState } from "@/lib/action-state";
import { validateR2ImageUrl } from "@/lib/validate-r2-url";
import { DEFAULT_SCENE_BLOCK_ORDER } from "@/lib/scene-block-order";
import { blockDomId } from "@/lib/block-dom-id";
import { isGradableTaskType, type GradableTaskType } from "@/lib/exercises/gradable-types";
import { computeSceneTaskPoints, applyDistributedPoints } from "@/lib/exercises/distribute-points";

// ЧЕКЛИСТ: перед тим як додавати нову мутуючу дію в цей файл (чи в
// tasks/actions.ts), визнач, до якого з 4 сценаріїв вона належить —
// найчастіша причина "зберіглось у базу, але не видно без F5" саме тут:
//
// 1. Дія лишає користувача на ТІЙ САМІЙ сторінці inline (useActionState +
//    SaveForm, без навігації, напр. updateSceneTitle/addLink) ->
//    revalidatePath(цейСамийШлях). НЕ redirect() — зламає inline
//    "Збережено ✓" і форсує зайву навігацію.
// 2. Дія веде користувача через redirect() НА ТУ САМУ сторінку (звичайна
//    <form>, без useActionState, напр. moveTask/deleteLink) ->
//    достатньо redirect(цейСамийШлях) — сама навігація дає свіжі дані.
// 3. Дія веде через redirect() НА ІНШУ сторінку (напр. duplicateScene ->
//    сторінка нової сцени, createTask -> сторінка сцени) -> ОБОВ'ЯЗКОВО
//    ще й revalidatePath(старийСписок) ПЕРЕД redirect() — інакше сторінка,
//    куди користувач згодом поверне ся (кнопкою "назад"), може віддати
//    застарілий Router Cache.
// 4. Дія викликається НАПРЯМУ з клієнтського компонента (не через <form>,
//    напр. reorderSceneBlocks/reorderSceneRows/reorderLinks) -> ні redirect(),
//    ні revalidatePath() не допоможуть (клієнтський useState їх не бачить)
//    -> повертай {ok, error}, клієнт сам оновлює/відкочує локальний стан.
//
// І окремо, незалежно від сценарію: завжди перевіряй error і кількість
// РЕАЛЬНО змінених рядків (.select("id") + перевірка .length) після кожного
// .update()/.insert()/.delete() — RLS мовчки блокує запис (0 рядків, без
// помилки), а не кидає виняток.
export async function createScene(productId: string) {
  const { supabase } = await requireTeacherOrThrow();

  const { data: last } = await supabase
    .from("scenes")
    .select("order_index")
    .eq("product_id", productId)
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: scene, error } = await supabase
    .from("scenes")
    .insert({
      product_id: productId,
      title: "Нова сцена",
      order_index: (last?.order_index ?? 0) + 1,
      dialogue: [],
    })
    .select()
    .single();

  if (error || !scene) throw error;

  // 'script'/'link'/'task'/'vocab' — фіксовані групи, що існують завжди,
  // навіть порожні (щоб їх можна було перетягувати ще до наповнення).
  // 'video' не створюємо тут — нова сцена завжди без video_url, ця група
  // з'являється синхронно з полем у updateSceneVideo (і так само зникає,
  // коли video_url очищують) — саме тому не можна просто завжди створювати
  // тут і video-рядок: "Зберегти все" на сторінці сцени сабмітить і
  // порожню форму відео, а update-гілка нижче видалила б щойно створений
  // рядок як "video_url немає — прибрати рядок".
  //
  // Відносний порядок цих чотирьох — DEFAULT_SCENE_BLOCK_ORDER без 'video'
  // (єдине джерело дефолтного порядку, спільне з фолбеком на сторінках
  // сцени й доповненням video-рядка в updateSceneVideo нижче).
  const { error: blocksError } = await supabase.from("scene_blocks").insert(
    DEFAULT_SCENE_BLOCK_ORDER.filter((type) => type !== "video").map((type, position) => ({
      scene_id: scene.id,
      block_type: type,
      position,
    }))
  );
  if (blocksError) throw blocksError;

  // Той самий сценарій 3 з чеклиста вище: redirect() веде на сторінку
  // НОВОЇ сцени, а не назад на список — без revalidatePath список курсу
  // лишиться закешованим без нової сцени до наступного F5.
  revalidatePath(`/admin/courses/${productId}`);

  redirect(`/admin/courses/${productId}/scenes/${scene.id}`);
}

// Розбито на 3 незалежні дії (title/video/dialogue) замість однієї
// updateScene — щоб "Відео" і "Скрипт" могли бути окремими, незалежно
// перетягуваними групами scene_blocks у Кроці 3, кожна зі своєю формою.
// Supabase .update({...}) — часткове оновлення (SET лише зазначених
// колонок), тож розділення форм саме по собі нічого не ламає для інших полів.

// short_title — опціональна коротка назва для плиток "Час повторити"
// (Home, repeat-scenes-card.tsx, 0072_scene_short_title.sql): обрізається на
// пробілах, порожній рядок -> null (означає "нема короткої, показувати
// повну title"), довжина звіряється тут ДРУГИЙ раз (поверх HTML
// maxLength=14, який клієнт може обійти) — той самий ліміт, що
// check-constraint scenes_short_title_length у БД.
const SHORT_TITLE_MAX_LENGTH = 14;

export async function updateSceneTitle(
  sceneId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const trimmedShortTitle = ((formData.get("short_title") as string | null) ?? "").trim();
  if (trimmedShortTitle.length > SHORT_TITLE_MAX_LENGTH) {
    return { ok: false, error: `Коротка назва має бути не довшою за ${SHORT_TITLE_MAX_LENGTH} символів` };
  }
  const shortTitle = trimmedShortTitle.length > 0 ? trimmedShortTitle : null;

  const { data, error } = await supabase
    .from("scenes")
    .update({ title: formData.get("title") as string, short_title: shortTitle })
    .eq("id", sceneId)
    .select("id");

  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Не вдалося зберегти назву сцени" };
  return { ok: true };
}

// Мініатюра сцени (thumbnail_url, 0074_scene_thumbnail.sql) — ОКРЕМА дія/
// форма від updateSceneTitle вище (не одна спільна): .update() нижче
// звертається лише до thumbnail_url, той самий принцип, що
// updateProductBackground (admin/courses/actions.ts) окремо від
// updateProduct — збереження назви сцени ніколи не торкається цієї
// колонки (і навпаки), без потреби пам'ятати про це в кожному з двох
// місць. validateR2ImageUrl ТУТ (перед записом) — та сама функція, що й
// при рендері (SceneBackground/сторінка сцени для фону курсу); порожнє
// значення (прибрано кнопкою "Прибрати" чи поле просто не заповнене) ->
// null, непорожнє, але недійсне (чужий origin/розширення, напр. завантажений
// .gif/.svg — upload дозволяє їх, validateR2ImageUrl свідомо вужчий allowlist,
// read src/lib/validate-r2-url.ts) -> явна помилка, НЕ мовчазне скидання
// в null (задача прямо вимагає "show a clear error instead of silently
// dropping the value").
export async function updateSceneThumbnail(
  sceneId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const raw = (formData.get("thumbnail_url") as string) || "";
  const thumbnailUrl = raw ? validateR2ImageUrl(raw) : null;
  if (raw && !thumbnailUrl) {
    return {
      ok: false,
      error: "Картинка сцени — недійсне посилання (приймаються лише завантажені png, jpg, webp або avif).",
    };
  }

  // Точка кадрування (thumbnail_focus_x/y, 0075_scene_thumbnail_position.sql)
  // — РАЗОМ або жодного: без картинки (thumbnailUrl null) чи без обох
  // координат водночас (поле SceneThumbnailField завжди надсилає або
  // обидва порожніми, або обидва цілими 0-100 — тут друга перевірка на
  // випадок ручного/пошкодженого запиту, не довіряємо формі напряму) —
  // пишемо null/null, задача, п.3 "uploading a new image or removing it
  // resets the position" (сервер — ще один захист тієї самої поведінки,
  // не лише клієнтський стан).
  const focusXRaw = (formData.get("thumbnail_focus_x") as string) || "";
  const focusYRaw = (formData.get("thumbnail_focus_y") as string) || "";
  const focusX = Number(focusXRaw);
  const focusY = Number(focusYRaw);
  const hasValidFocus =
    thumbnailUrl !== null &&
    focusXRaw !== "" &&
    focusYRaw !== "" &&
    Number.isInteger(focusX) &&
    Number.isInteger(focusY) &&
    focusX >= 0 &&
    focusX <= 100 &&
    focusY >= 0 &&
    focusY <= 100;

  const { error } = await supabase
    .from("scenes")
    .update({
      thumbnail_url: thumbnailUrl,
      thumbnail_focus_x: hasValidFocus ? focusX : null,
      thumbnail_focus_y: hasValidFocus ? focusY : null,
    })
    .eq("id", sceneId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// buildSceneSubtitles — той самий принцип, що buildSubtitlesField у
// scene-content-blocks/task-groups actions.ts (7ccca03): лише для
// video_provider === "file", _file_url (завантажений файл) перекриває _url
// (вставлене посилання).
function buildSceneSubtitles(formData: FormData, videoProvider: string | null): { lang: "fr" | "uk"; url: string }[] | null {
  if (videoProvider !== "file") return null;
  const fr = (formData.get("subtitles_fr_file_url") as string) || (formData.get("subtitles_fr_url") as string) || "";
  const uk = (formData.get("subtitles_uk_file_url") as string) || (formData.get("subtitles_uk_url") as string) || "";
  const subtitles: { lang: "fr" | "uk"; url: string }[] = [];
  if (fr.trim()) subtitles.push({ lang: "fr", url: fr.trim() });
  if (uk.trim()) subtitles.push({ lang: "uk", url: uk.trim() });
  return subtitles.length > 0 ? subtitles : null;
}

export async function updateSceneVideo(
  sceneId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const videoProvider = (formData.get("video_provider") as string) || null;
  // video_file_url — завантажений напряму в R2 mp4-файл (SceneVideoFields,
  // kind="media"), той самий принцип, що media_video_file_url у
  // scene-content-blocks/task-groups actions.ts — перекриває текстове поле
  // URL, лише коли provider === "file".
  const uploadedVideoUrl = (formData.get("video_file_url") as string) || "";
  const videoUrl =
    videoProvider === "file" && uploadedVideoUrl
      ? uploadedVideoUrl
      : (formData.get("video_url") as string) || null;

  const { error } = await supabase
    .from("scenes")
    .update({
      video_url: videoUrl,
      video_provider: videoProvider,
      subtitles: buildSceneSubtitles(formData, videoProvider),
    })
    .eq("id", sceneId);

  if (error) return { ok: false, error: error.message };

  // 'video' — єдина з 4 груп scene_blocks, чиє існування залежить від того,
  // чи заповнене поле (на відміну від 'script'/'link'/'task', які існують
  // завжди) — синхронізуємо появу/зникнення рядка з тим, чи є video_url.
  const { data: videoBlock } = await supabase
    .from("scene_blocks")
    .select("id")
    .eq("scene_id", sceneId)
    .eq("block_type", "video")
    .maybeSingle();

  if (videoUrl && !videoBlock) {
    // video — перший у DEFAULT_SCENE_BLOCK_ORDER, тож щойно рядок
    // з'являється (раніше його не було), він має стати ПЕРЕД усіма вже
    // наявними блоками (фіксованими й content), а не в кінець списку —
    // інакше "Відео" щоразу опинялось би останнім, коли вчителька вперше
    // заповнює URL. MIN-1, не MAX+1.
    const { data: minRow } = await supabase
      .from("scene_blocks")
      .select("position")
      .eq("scene_id", sceneId)
      .order("position", { ascending: true })
      .limit(1)
      .maybeSingle();
    await supabase.from("scene_blocks").insert({
      scene_id: sceneId,
      block_type: "video",
      position: (minRow?.position ?? 1) - 1,
    });
  } else if (!videoUrl && videoBlock) {
    await supabase.from("scene_blocks").delete().eq("id", videoBlock.id);
  }

  return { ok: true };
}

export async function updateSceneDialogue(
  sceneId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  let dialogue: unknown = [];
  try {
    dialogue = JSON.parse((formData.get("dialogue") as string) || "[]");
  } catch {
    dialogue = [];
  }

  const { data, error } = await supabase
    .from("scenes")
    .update({ dialogue })
    .eq("id", sceneId)
    .select("id");

  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Не вдалося зберегти скрипт" };
  return { ok: true };
}

// Порядок УСЕРЕДИНІ групи 'link'/'task' і надалі керує їхніми власними
// order_index — ця дія переписує лише позиції самих 4 груп між собою.
// Персистить тільки ті типи, для яких рядок scene_blocks уже реально існує
// (для щойно перетягнутої, але ще не збереженої групи 'video' без video_url
// оновлення просто нічого не торкнеться — рядок з'явиться при першому
// збереженні URL, з дефолтною позицією в кінці) — це очікувано й не логуємо
// як помилку. АЛЕ якщо 0 рядків оновилось для 'script'/'link'/'task' (які
// мають існувати завжди) — це ознака реальної проблеми (напр. RLS мовчки
// відхилив запис), тому логуємо і повертаємо помилку клієнту, замість
// мовчки "губити" зміну, як робив попередній варіант без перевірки .error.
// refId: null — один із 4 фіксованих типів (video/script/link/task, рівно
// один рядок на сцену, ref_id завжди null); непорожній — конкретний
// scene_content_blocks-екземпляр типу 'content' (0037), кількох таких може
// бути скільки завгодно на сцену, тому type сам по собі більше не унікальний
// ключ для типу 'content' — розрізняємо саме за ref_id.
export async function reorderSceneBlocks(
  sceneId: string,
  items: { type: string; refId: string | null }[]
): Promise<{ ok: boolean; error?: string }> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const results = await Promise.all(
    items.map(async ({ type, refId }, index) => {
      const query = supabase
        .from("scene_blocks")
        .update({ position: index })
        .eq("scene_id", sceneId)
        .eq("block_type", type);
      const { data, error } = await (refId ? query.eq("ref_id", refId) : query.is("ref_id", null)).select(
        "id"
      );
      return { type, refId, error, affected: data?.length ?? 0 };
    })
  );

  const dbError = results.find((r) => r.error)?.error;
  if (dbError) {
    console.error(
      `reorderSceneBlocks: помилка запису для сцени ${sceneId}:`,
      dbError.message
    );
    return { ok: false, error: dbError.message };
  }

  // 'video' — єдиний фіксований тип, чий рядок може ще не існувати (див.
  // updateSceneVideo вище) — 0 affected для нього не помилка. Для 'content'
  // рядок ЗАВЖДИ мав би існувати (створюється разом із самим блоком,
  // createSceneContentBlock) — 0 affected там так само підозріле, як і для
  // script/link/task.
  const unexpectedlyMissing = results.filter((r) => r.type !== "video" && r.affected === 0);
  if (unexpectedlyMissing.length > 0) {
    console.error(
      `reorderSceneBlocks: 0 рядків оновлено для сцени ${sceneId}, типи: ${unexpectedlyMissing
        .map((r) => r.type)
        .join(", ")} — RLS міг мовчки відхилити запис (перевір роль поточного користувача) або рядок scene_blocks відсутній.`
    );
    return { ok: false, error: "Не вдалося зберегти порядок частини груп" };
  }

  return { ok: true };
}

export async function deleteScene(sceneId: string) {
  const { supabase } = await requireTeacherOrThrow();
  const { data: scene } = await supabase
    .from("scenes")
    .select("product_id")
    .eq("id", sceneId)
    .single();
  if (!scene) return;

  const { data: deleted, error } = await supabase
    .from("scenes")
    .delete()
    .eq("id", sceneId)
    .select("id");

  if (error || !deleted?.length) {
    redirect(
      `/admin/courses/${scene.product_id}?error=${encodeURIComponent(
        error?.message ?? "Не вдалося видалити сцену"
      )}`
    );
  }

  redirect(`/admin/courses/${scene.product_id}`);
}

// Копіювання сцени — атомарний виклик RPC-функції duplicate_scene (одна
// транзакція, без ризику "сирітської" напівскопійованої сцени при збої
// посередині). Деталі: supabase/migrations/0012_duplicate_scene.sql.
export async function duplicateScene(sceneId: string) {
  const { supabase } = await requireTeacherOrThrow();
  const { data: scene } = await supabase
    .from("scenes")
    .select("product_id")
    .eq("id", sceneId)
    .single();
  if (!scene) return;

  const { data: newSceneId, error } = await supabase.rpc("duplicate_scene", {
    p_scene_id: sceneId,
  });

  if (error || !newSceneId) {
    redirect(
      `/admin/courses/${scene.product_id}?error=${encodeURIComponent(
        error?.message ?? "Не вдалося скопіювати сцену"
      )}`
    );
  }

  // Сценарій 2 з чеклиста вище: redirect веде на ТУ САМУ сторінку (список
  // сцен), звідки й викликана дія — користувач лишається бачити список із
  // новою копією, а не переходить усередину неї. Окремий revalidatePath тут
  // не потрібен — сам redirect на цей шлях уже дає свіжі дані.
  redirect(`/admin/courses/${scene.product_id}`);
}

// Drag-and-drop у списку сцен на сторінці курсу — той самий патерн, що
// reorderLinks/reorderSceneRows: викликається напряму з клієнта (не через
// <form>), тому {ok, error}, не redirect. Замінює колишню moveScene
// (up/down через <form>+redirect) — єдине місце виклику, повний рефреш
// сторінки на кожен клік відчувався зайвим поряд із миттєвим drag.
export async function reorderScenes(
  productId: string,
  orderedSceneIds: string[]
): Promise<{ ok: boolean; error?: string }> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const results = await Promise.all(
    orderedSceneIds.map(async (id, index) => {
      const { data, error } = await supabase
        .from("scenes")
        .update({ order_index: index })
        .eq("id", id)
        .eq("product_id", productId)
        .select("id");
      return { id, error, affected: data?.length ?? 0 };
    })
  );

  const dbError = results.find((r) => r.error)?.error;
  if (dbError) {
    console.error(`reorderScenes: помилка запису для курсу ${productId}:`, dbError.message);
    return { ok: false, error: dbError.message };
  }

  const missing = results.filter((r) => r.affected === 0);
  if (missing.length > 0) {
    console.error(
      `reorderScenes: 0 рядків оновлено для сцен ${missing
        .map((r) => r.id)
        .join(", ")} у курсі ${productId}.`
    );
    return { ok: false, error: "Не вдалося зберегти новий порядок сцен" };
  }

  return { ok: true };
}

// contentBlockId — null для фіксованої Практики сцени (як і завжди);
// непорожній — конкретний додатковий блок типу 'links' (0038). order_index
// рахується СЕРЕД ЛИШЕ ЦЬОГО скоупу ("is not distinct from"-подібно, той
// самий принцип, що вже в copy_task/task-order.ts) — інакше нова сцена й
// новий блок ділили б один і той самий лічильник без жодного зв'язку між
// собою.
export async function addLink(
  sceneId: string,
  contentBlockId: string | null,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const lastQuery = supabase
    .from("scene_links")
    .select("order_index")
    .eq("scene_id", sceneId);
  const { data: last } = await (contentBlockId
    ? lastQuery.eq("content_block_id", contentBlockId)
    : lastQuery.is("content_block_id", null)
  )
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: scene } = await supabase
    .from("scenes")
    .select("product_id")
    .eq("id", sceneId)
    .single();

  const { data: inserted, error } = await supabase
    .from("scene_links")
    .insert({
      scene_id: sceneId,
      content_block_id: contentBlockId,
      platform: formData.get("platform") as string,
      url: formData.get("url") as string,
      label: (formData.get("label") as string) || null,
      order_index: (last?.order_index ?? 0) + 1,
    })
    .select("id");

  if (error) return { ok: false, error: error.message };
  if (!inserted?.length) return { ok: false, error: "Не вдалося додати посилання" };

  // addLink лишається на тій самій сторінці (useActionState/SaveForm, без
  // навігації) — на відміну від moveTask/moveScene/deleteLink, тут не
  // підходить redirect() (він скинув би inline-стан "Додано ✓" і форсував
  // би повну навігацію); revalidatePath() оновлює RSC-дерево поточного
  // маршруту в тій самій відповіді, без навігації.
  if (scene) {
    revalidatePath(`/admin/courses/${scene.product_id}/scenes/${sceneId}`);
  }
  return { ok: true };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// Редагування вже збереженого посилання (LinkDragList, link-drag-list.tsx)
// — раніше для scene_links існували лише addLink/deleteLink/reorderLinks,
// тож мітку/URL можна було задати лише ОДИН РАЗ, при створенні. Викликається
// НАПРЯМУ з клієнта (не через <form>, той самий принцип, що reorderLinks
// вище) — рядок сам керує своїм станом (редагується/збережено/помилка),
// жодної навігації. Торкається лише label/url — platform, order_index,
// scene_id, content_block_id лишаються незмінними: тип посилання й позицію
// міняють видаленням/додаванням нового, не цією дією.
export async function updateLink(
  linkId: string,
  patch: { label?: string; url?: string }
): Promise<ActionState> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const { data: link } = await supabase
    .from("scene_links")
    .select("scene_id, platform, scenes(product_id)")
    .eq("id", linkId)
    .single<{ scene_id: string; platform: string; scenes: { product_id: string } | null }>();
  if (!link) return { ok: false, error: "Посилання не знайдено" };

  const updates: { label?: string | null; url?: string } = {};

  if (patch.label !== undefined) {
    const trimmed = patch.label.trim().slice(0, 120);
    updates.label = trimmed || null;
  }

  // "custom" — власна HTML-гра (R2-файл) — URL сюди завантажується через
  // FileUpload при створенні (add-link-form.tsx), не рядком, що вчителька
  // друкує сама; тут свідомо не редагується, навіть якщо formData його
  // приносить (переданий url просто ігнорується для цієї платформи).
  if (patch.url !== undefined && link.platform !== "custom") {
    const url = patch.url.trim();
    if (!isHttpUrl(url)) return { ok: false, error: "URL має бути дійсним http(s) посиланням" };
    updates.url = url;
  }

  if (Object.keys(updates).length === 0) return { ok: true };

  const { data: updated, error } = await supabase
    .from("scene_links")
    .update(updates)
    .eq("id", linkId)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!updated?.length) return { ok: false, error: "Не вдалося зберегти посилання" };

  // Той самий принцип, що addLink — викликається без навігації (рядок сам
  // лишається на місці), revalidatePath оновлює серверні дані сторінки
  // (напр. якщо десь інде теж читається scene_links) без redirect().
  if (link.scenes?.product_id) {
    revalidatePath(`/admin/courses/${link.scenes.product_id}/scenes/${link.scene_id}`);
  }
  return { ok: true };
}

export async function deleteLink(linkId: string) {
  const { supabase } = await requireTeacherOrThrow();
  const { data: link } = await supabase
    .from("scene_links")
    .select("scene_id, scenes(product_id)")
    .eq("id", linkId)
    .single<{ scene_id: string; scenes: { product_id: string } | null }>();
  if (!link) return;

  const backPath = `/admin/courses/${link.scenes?.product_id}/scenes/${link.scene_id}`;

  const { data: deleted, error } = await supabase
    .from("scene_links")
    .delete()
    .eq("id", linkId)
    .select("id");

  if (error || !deleted?.length) {
    redirect(
      `${backPath}?error=${encodeURIComponent(error?.message ?? "Не вдалося видалити посилання")}`
    );
  }

  redirect(backPath);
}

// Drag-and-drop усередині групи "Практика" — той самий патерн, що й
// reorderTasks: викликається напряму з клієнта (не через <form>), тому
// повертає {ok, error} замість редіректу, з перевіркою error і кількості
// реально змінених рядків на кожному UPDATE.
export async function reorderLinks(
  sceneId: string,
  orderedLinkIds: string[]
): Promise<{ ok: boolean; error?: string }> {
  const session = await requireTeacher();
  if (!session) return { ok: false, error: "Немає доступу" };
  const { supabase } = session;

  const results = await Promise.all(
    orderedLinkIds.map(async (linkId, index) => {
      const { data, error } = await supabase
        .from("scene_links")
        .update({ order_index: index })
        .eq("id", linkId)
        .eq("scene_id", sceneId)
        .select("id");
      return { linkId, error, affected: data?.length ?? 0 };
    })
  );

  const dbError = results.find((r) => r.error)?.error;
  if (dbError) {
    console.error(`reorderLinks: помилка запису для сцени ${sceneId}:`, dbError.message);
    return { ok: false, error: dbError.message };
  }

  const missing = results.filter((r) => r.affected === 0);
  if (missing.length > 0) {
    console.error(
      `reorderLinks: 0 рядків оновлено для посилань ${missing
        .map((r) => r.linkId)
        .join(", ")} у сцені ${sceneId}.`
    );
    return { ok: false, error: "Не вдалося зберегти порядок частини посилань" };
  }

  return { ok: true };
}

// "Розподілити 100 балів" (кнопка над списком "Завдання", ConfirmForm —
// сценарій 2 з чекліста нагорі файлу: звичайна форма, без useActionState,
// redirect() назад на ту саму сторінку сцени). Перезаписує config.points
// (чи еквівалент — applyDistributedPoints, distribute-points.ts) УСІХ
// gradable-вправ сцени заново, включно з тими, що вже мали бали — не лише
// нових; викликається лише за явним повторним натисканням, нічого не
// перераховує автоматично при додаванні/видаленні вправи.
//
// "Вправи сцени" — той самий трирівневий збір, що вже на сторінці сцени
// (page.tsx): прямі задачі (tasks.scene_id), задачі у звичайних блоках
// (task_groups.scene_id), і задачі у блоках, прикріплених до
// scene_content_blocks цієї сцени (0040_task_groups_scene_content_block.sql
// — tasks.scene_id у них null, контекст лише через task_group_id).
export async function distributeSceneTaskPoints(productId: string, sceneId: string) {
  const { supabase } = await requireTeacherOrThrow();
  const backPath = `/admin/courses/${productId}/scenes/${sceneId}`;
  const anchor = `#${blockDomId("task")}`;

  const { data: contentBlocks } = await supabase
    .from("scene_content_blocks")
    .select("id")
    .eq("scene_id", sceneId);
  const contentBlockIds = (contentBlocks ?? []).map((b) => b.id);

  const [{ data: sceneGroups }, attachedGroupsResult] = await Promise.all([
    supabase.from("task_groups").select("id").eq("scene_id", sceneId),
    contentBlockIds.length > 0
      ? supabase.from("task_groups").select("id").in("scene_content_block_id", contentBlockIds)
      : Promise.resolve({ data: [] as { id: string }[] }),
  ]);
  const taskGroupIds = [...(sceneGroups ?? []), ...(attachedGroupsResult.data ?? [])].map((g) => g.id);

  type TaskRow = { id: string; type: string; config: Record<string, unknown> | null };
  const [{ data: directTasks }, groupTasksResult] = await Promise.all([
    supabase.from("tasks").select("id, type, config").eq("scene_id", sceneId).order("order_index"),
    taskGroupIds.length > 0
      ? supabase.from("tasks").select("id, type, config").in("task_group_id", taskGroupIds).order("order_index")
      : Promise.resolve({ data: [] as TaskRow[] }),
  ]);

  // Порядок: прямі задачі сцени, потім задачі в блоках — визначає, кому
  // дістається залишок округлення при нічиї на найбільшу вагу
  // (computeSceneTaskPoints, distribute-points.ts).
  const allTasks: TaskRow[] = [...(directTasks ?? []), ...(groupTasksResult.data ?? [])];
  const gradableTasks = allTasks.filter(
    (t): t is TaskRow & { type: GradableTaskType } => isGradableTaskType(t.type)
  );

  if (gradableTasks.length === 0) {
    redirect(
      `${backPath}?error=${encodeURIComponent("У сцені немає вправ з автоперевіркою — розподіляти нічого")}${anchor}`
    );
  }

  const pointsById = computeSceneTaskPoints(gradableTasks.map((t) => ({ id: t.id, type: t.type })));

  const results = await Promise.all(
    gradableTasks.map(async (t) => {
      const target = pointsById.get(t.id) ?? 0;
      const newConfig = applyDistributedPoints(t.type, t.config ?? {}, target);
      const { data, error } = await supabase.from("tasks").update({ config: newConfig }).eq("id", t.id).select("id");
      return { error, affected: data?.length ?? 0 };
    })
  );

  const dbError = results.find((r) => r.error)?.error;
  if (dbError) {
    redirect(`${backPath}?error=${encodeURIComponent(`Не вдалося зберегти бали: ${dbError.message}`)}${anchor}`);
  }
  if (results.some((r) => r.affected === 0)) {
    redirect(`${backPath}?error=${encodeURIComponent("Не вдалося зберегти бали частини вправ")}${anchor}`);
  }

  revalidatePath(backPath);
  redirect(`${backPath}${anchor}`);
}
