import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sanitizeCalloutHtml } from "@/lib/sanitize-callout-html";
import { STYLE_CLASSES, STYLE_ICONS } from "@/components/exercises/callout";
import type { CalloutStyle } from "@/lib/exercises/types";
import { getPreviewCourseId, isVisibleToEnrolledStudent } from "@/lib/course-preview";
import { PreviewBanner, PreviewBlocked } from "@/components/preview-banner";
import { ExerciseBlock, type ExerciseTask } from "../../exercise-block";
import { TaskGroupBlock, type TaskGroupData } from "../../task-group-block";
import { GlassBlock } from "@/components/glass-block";
import { H1_TO_CONTENT, H2_TO_CONTENT, EXERCISE_LIST_GAP, TEXT_TO_EXERCISES, EXERCISE_STACK } from "@/lib/spacing";
import { STUDENT_PAGE_TITLE, STUDENT_SECTION_HEADING } from "@/lib/typography-styles";
import { taskHasRenderableContent } from "@/lib/exercises/task-visibility";
import { frenchNbspHtml } from "@/lib/text/french-typography";
import { normalizeUiLang } from "@/lib/ui/product-lang";
import { resolveFilmUiLang } from "@/lib/ui/course-ui-lang";
import { LangProvider } from "@/lib/i18n/context";
import type { Profile } from "@/lib/supabase/profile";

export default async function MaterialPage({
  params,
}: {
  params: Promise<{ productId: string; materialId: string }>;
}) {
  const { productId, materialId } = await params;
  const supabase = await createClient();

  const { data: material } = await supabase
    .from("materials")
    .select("id, product_id, title, file_url, content, style, category")
    .eq("id", materialId)
    .single();

  if (!material || material.product_id !== productId) {
    notFound();
  }

  const { data: product } = await supabase
    .from("products")
    .select("type, ui_lang")
    .eq("id", productId)
    .single();
  // Фільм — студент може явно обрати мову сторінок фільму (сцена/
  // матеріали, той самий резолвер, що scene/[sceneId]/page.tsx); DELF
  // (материали для DELF-курсів теж рендеряться цим самим файлом) — задача
  // прямо вимагає "DELF pages and tests keep their current behaviour",
  // лишається напряму на products.ui_lang.
  const isFilm = product?.type === "film";
  let lang = normalizeUiLang(product?.ui_lang);
  if (isFilm) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("course_ui_lang")
        .eq("id", user.id)
        .single<Pick<Profile, "course_ui_lang">>();
      lang = resolveFilmUiLang(profile?.course_ui_lang, product?.ui_lang);
    }
  }

  const previewCourseId = await getPreviewCourseId();
  const isPreviewing = previewCourseId === productId;
  let previewBlocked = false;
  if (isPreviewing) {
    const { data: previewProduct } = await supabase
      .from("products")
      .select("is_published, archived_at")
      .eq("id", productId)
      .single();
    previewBlocked = !previewProduct || !isVisibleToEnrolledStudent(previewProduct);
  }

  if (previewBlocked) {
    return (
      <main className="mx-auto w-full max-w-2xl p-6">
        <Link href={`/courses/${productId}?tab=materials`} className="text-sm underline">
          ← До матеріалів
        </Link>
        <h1 className={`mt-2 ${STUDENT_PAGE_TITLE}`}>{material.title ?? "Матеріал"}</h1>
        <PreviewBlocked productId={productId} />
      </main>
    );
  }

  // Категорійна різниця лише у вправах: "Рекомендації DELF" — без вправ,
  // "Загальні рекомендації" — з вправами. PDF показується для обох
  // категорій (і для нетегованих "Інше"), якщо file_url заповнений.
  const showExercises = material.category !== "delf_guide";

  const [{ data: exercises }, { data: taskGroups }] = showExercises
    ? await Promise.all([
        supabase
          .from("tasks")
          .select(
            "id, type, title, config, image_url, audio_url, points_visible, order_index, games(embed_url, provider)"
          )
          .eq("material_id", materialId)
          .is("task_group_id", null)
          .order("order_index")
          .returns<(ExerciseTask & { order_index: number })[]>(),
        supabase
          .from("task_groups")
          .select(
            "id, content_type, content_text, media_url, media_provider, subtitles, points_mode, flat_points, order_index"
          )
          .eq("material_id", materialId)
          .order("order_index")
          .returns<(TaskGroupData & { order_index: number })[]>(),
      ])
    : [{ data: null }, { data: null }];

  const groupIds = (taskGroups ?? []).map((g) => g.id);
  const { data: groupMembers } =
    groupIds.length > 0
      ? await supabase
          .from("tasks")
          .select(
            "id, type, title, config, image_url, audio_url, points_visible, task_group_id, games(embed_url, provider)"
          )
          .in("task_group_id", groupIds)
          .order("order_index")
          .returns<(ExerciseTask & { task_group_id: string })[]>()
      : { data: null };

  const membersByGroup = new Map<string, ExerciseTask[]>();
  for (const m of groupMembers ?? []) {
    const arr = membersByGroup.get(m.task_group_id) ?? [];
    arr.push(m);
    membersByGroup.set(m.task_group_id, arr);
  }

  // Блоки без жодної задачі-члена не рендеримо взагалі студенту — той самий
  // принцип, що вже в delf-test-tasks.tsx.
  type Row =
    | { kind: "task"; task: ExerciseTask & { order_index: number } }
    | { kind: "group"; group: TaskGroupData & { order_index: number }; members: ExerciseTask[] };
  const rows: Row[] = [
    ...(exercises ?? []).map((task): Row => ({ kind: "task", task })),
    ...(taskGroups ?? [])
      .filter((g) => (membersByGroup.get(g.id) ?? []).length > 0)
      .map((group): Row => ({ kind: "group", group, members: membersByGroup.get(group.id)! })),
  ].sort((a, b) => {
    const aIndex = a.kind === "task" ? a.task.order_index : a.group.order_index;
    const bIndex = b.kind === "task" ? b.task.order_index : b.group.order_index;
    return aIndex - bIndex;
  });

  const style = (material.style as CalloutStyle) ?? "none";
  // Друга (визначальна для показу) санітизація — на межі рендеру, той самий
  // принцип, що в CalloutExercise, незалежно від того, що вже мало бути
  // санітизовано при збереженні.
  const safeHtml = material.content ? sanitizeCalloutHtml(material.content) : null;
  const hasPdf = !!material.file_url;
  const hasExercises = showExercises && rows.length > 0;
  // "Вправи" винесені з обгортки-space-y-4 нижче (окрема секція, не просто
  // ще один її пункт) — їм потрібен ІНШИЙ відступ від попереднього контенту
  // (32px, TEXT_TO_EXERCISES — зміна формату), не 16px, як між карткою
  // правила/PDF усередині статті. hasArticleContent визначає, чи обгортка
  // взагалі має що показати без вправ (щоб не рендерити її порожньою,
  // коли стаття складається ЛИШЕ з вправ).
  const hasArticleContent = !!safeHtml || hasPdf;

  return (
    <LangProvider lang={lang}>
    <main className="mx-auto w-full max-w-2xl p-6">
      <Link href={`/courses/${productId}?tab=materials`} className="text-sm underline">
        ← До матеріалів
      </Link>

      {isPreviewing && <PreviewBanner productId={productId} />}

      <h1 className={`mt-2 ${STUDENT_PAGE_TITLE}`}>{material.title ?? "Матеріал"}</h1>

      {/* H1_TO_CONTENT — одна спільна обгортка замість mt-4/mt-6 на КОЖНОМУ
          з можливих "перших" елементів статті (safeHtml і PDF не
          взаємовиключні — можуть рендеритись одночасно) — space-y-4 між
          ними (16px, абзац→абзац). Рендериться лише коли справді є що
          показати (hasArticleContent) АБО коли вправ теж нема — інакше,
          якщо стаття складається ЛИШЕ з вправ, це була б порожня <div> з
          власним margin-top, зайвий бухгалтерський зазор перед вправами. */}
      {(hasArticleContent || !hasExercises) && (
        <div className={`${H1_TO_CONTENT} space-y-4`}>
          {/* ЕТАП 3: border-2/p-3 на зовнішній обгортці, не на flex-рядку —
              той самий рефакторинг, що callout.tsx (STYLE_CLASSES-картка
              тут буквально дублює той компонент), заради
              box-sizing:content-box/46rem у .rich-text--article
              (globals.css). */}
          {safeHtml && (
            <div className={`rounded-md border-2 p-3 ${STYLE_CLASSES[style]}`}>
              <div className="flex gap-2">
                <span aria-hidden className="shrink-0">
                  {STYLE_ICONS[style]}
                </span>
                <div className="rich-text rich-text--article" dangerouslySetInnerHTML={{ __html: frenchNbspHtml(safeHtml) }} />
              </div>
            </div>
          )}

          {hasPdf && (
            <a
              href={material.file_url!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-md border px-3 py-1.5 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              Завантажити PDF
            </a>
          )}

          {!hasArticleContent && !hasExercises && (
            <p className="text-neutral-500 dark:text-neutral-400">Цей матеріал поки порожній.</p>
          )}
        </div>
      )}

      {/* Секція "Вправи" — ОКРЕМО від обгортки вище, не її черговий пункт:
          це перехід "текст→вправа" (зміна формату, 32px, TEXT_TO_EXERCISES),
          не "абзац→абзац" (16px, space-y-4 усередині обгортки). Якби
          лишалась усередині space-y-4, довелось би перевизначати її margin
          проти самого space-y — простіше вивести секцію назовні зі своїм
          власним top-margin. Коли статті-контенту немає взагалі
          (hasArticleContent=false), той самий TEXT_TO_EXERCISES фактично
          відіграє роль "h1→вправи" — значення однакове (32px), тож нюанс
          не впливає на результат. */}
      {hasExercises && (
        <section className={TEXT_TO_EXERCISES}>
          <h2 className={STUDENT_SECTION_HEADING}>Вправи</h2>
          <ul className={`${H2_TO_CONTENT} flex flex-col ${EXERCISE_LIST_GAP}`}>
            {rows.map((row) =>
              row.kind === "group" ? (
                <li key={`group-${row.group.id}`} id={`group-${row.group.id}`} className="scroll-mt-4">
                  <TaskGroupBlock group={row.group} tasks={row.members} />
                </li>
              ) : !taskHasRenderableContent(row.task) ? null : (
                <li key={row.task.id} className="scroll-mt-4">
                  {row.task.type === "callout" || row.task.type === "link" || row.task.type === "game" ? (
                    <ExerciseBlock task={row.task} lang={lang} />
                  ) : (
                    <GlassBlock>
                      <div className={EXERCISE_STACK}>
                        <ExerciseBlock task={row.task} suppressTitle lang={lang} />
                      </div>
                    </GlassBlock>
                  )}
                </li>
              )
            )}
          </ul>
        </section>
      )}
    </main>
    </LangProvider>
  );
}
