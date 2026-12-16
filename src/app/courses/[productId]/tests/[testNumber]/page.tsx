import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPreviewCourseId, isVisibleToEnrolledStudent } from "@/lib/course-preview";
import { PreviewBanner, PreviewBlocked } from "@/components/preview-banner";
import { DelfModeTabs } from "../../delf-mode-tabs";
import { DelfTestTasks } from "../../delf-test-tasks";
import { STUDENT_PAGE_TITLE } from "@/lib/typography-styles";
import { normalizeUiLang } from "@/lib/ui/product-lang";
import { LangProvider } from "@/lib/i18n/context";
import { isDelfTestPublished, delfTestHasContent } from "@/lib/delf/test-visibility";

export default async function DelfTestPage({
  params,
}: {
  params: Promise<{ productId: string; testNumber: string }>;
}) {
  const { productId, testNumber: testNumberRaw } = await params;
  const testNumber = Number(testNumberRaw);

  if (!Number.isInteger(testNumber) || testNumber < 1) {
    notFound();
  }

  const supabase = await createClient();
  const { data: product } = await supabase
    .from("products")
    .select("id, title, level, type, is_published, archived_at, ui_lang")
    .eq("id", productId)
    .single();

  if (!product || product.type !== "delf") {
    notFound();
  }

  const previewCourseId = await getPreviewCourseId();
  const isPreviewing = previewCourseId === productId;
  const previewBlocked = isPreviewing && !isVisibleToEnrolledStudent(product);

  if (previewBlocked) {
    return (
      <main className="mx-auto w-full max-w-2xl p-6">
        <Link href={`/courses/${productId}`} className="text-sm underline">
          ← До тестів
        </Link>
        <h1 className={`mt-2 ${STUDENT_PAGE_TITLE}`}>
          {product.title} — Тест {testNumber}
        </h1>
        <PreviewBlocked productId={productId} />
      </main>
    );
  }

  // Задача "opening a locked test directly must not show it to a student":
  // вчитель БЕЗ "Переглянути як студент" зберігає повний доступ (як і
  // раніше — відкриває сирий тест, щоб перевірити контент до публікації);
  // реальний студент АБО вчитель у режимі перегляду (isPreviewing) бачить
  // РІВНО те, що бачив би студент — замкнений тест (неопублікований або
  // без контенту) веде на сторінку курсу, не рендериться напряму.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let isTeacher = false;
  if (user) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    isTeacher = profile?.role === "teacher";
  }
  const actingAsStudent = !isTeacher || isPreviewing;

  if (actingAsStudent) {
    const [published, hasContent] = await Promise.all([
      isDelfTestPublished(supabase, productId, testNumber),
      delfTestHasContent(supabase, productId, testNumber),
    ]);
    if (!published || !hasContent) {
      redirect(`/courses/${productId}`);
    }
  }

  const lang = normalizeUiLang(product.ui_lang);

  return (
    <LangProvider lang={lang}>
      <main className="mx-auto w-full max-w-2xl p-6">
        <Link href={`/courses/${productId}`} className="text-sm underline">
          ← До тестів
        </Link>
        {isPreviewing && <PreviewBanner productId={productId} />}
        <h1 className={`mt-2 ${STUDENT_PAGE_TITLE}`}>
          {product.title} — Тест {testNumber}
        </h1>

        <DelfModeTabs
          level={product.level}
          entrainementContent={<DelfTestTasks productId={productId} testNumber={testNumber} lang={lang} />}
        />
      </main>
    </LangProvider>
  );
}
