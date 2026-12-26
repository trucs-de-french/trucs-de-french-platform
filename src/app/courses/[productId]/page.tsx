import Link from "next/link";
import { Target } from "lucide-react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPreviewCourseId, isVisibleToEnrolledStudent } from "@/lib/course-preview";
import { PreviewBanner, PreviewBlocked } from "@/components/preview-banner";
import { DelfCourseTabs } from "./delf-course-tabs";
import { DelfExamOverview } from "./delf-exam-overview";
import { DelfTestGrid } from "./delf-test-grid";
import { DelfResourcesLibrary } from "./delf-resources-library";
import { DelfExamensBlancs } from "./delf-examens-blancs";
import { DelfResultsTab } from "./delf-results-tab";
import { SCENE_CARD_CLASS } from "@/components/task-card-style";
import { STUDENT_PAGE_TITLE } from "@/lib/typography-styles";
import { CabinetSidebar } from "@/components/cabinet/sidebar";
import { CabinetMobileTabBar } from "@/components/cabinet/mobile-tab-bar";
import { signOut } from "@/app/login/actions";
import { THEME_COOKIE, parseThemeCookieValue } from "@/lib/theme-cookie";
import { getCabinetNavProfile } from "@/lib/cabinet/nav-profile";
import { normalizeUiLang } from "@/lib/ui/product-lang";

export default async function CoursePage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("products")
    .select("id, title, description, type, level, is_published, archived_at")
    .eq("id", productId)
    .single();

  if (!product) {
    notFound();
  }

  const previewCourseId = await getPreviewCourseId();
  const isPreviewing = previewCourseId === productId;
  const previewBlocked = isPreviewing && !isVisibleToEnrolledStudent(product);

  if (previewBlocked) {
    return (
      <main className="mx-auto w-full max-w-2xl p-6">
        <Link href="/cabinet" className="text-sm underline">
          ← До кабінету
        </Link>
        <h1 className={`mt-2 ${STUDENT_PAGE_TITLE}`}>{product.title}</h1>
        <PreviewBlocked productId={productId} />
      </main>
    );
  }

  // Нова студентська сторінка фільму (/cabinet/library/[productId]) —
  // РІВНО той самий правило доступу, що сама ця сторінка вже реалізує
  // (enrolled active СТУДЕНТ, АБО вчитель, respecting is_published/
  // archived_at як RLS): previewBlocked вище вже відсікло "preview, але
  // недоступно" — якщо дійшли сюди, previewing (коли є) вже дозволений.
  // Будь-хто БЕЗ доступу (анонім/незаписаний студент) — без редіректу,
  // "keep current behaviour for everyone else" (нижче лишається та сама
  // поведінка, що й була: порожній список сцен для фільму, таби для DELF).
  if (product.type === "film") {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    let hasAccess = false;
    if (user) {
      if (isPreviewing) {
        hasAccess = true;
      } else {
        const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
        if (profile?.role === "teacher") {
          hasAccess = true;
        } else {
          const { data: enrollment } = await supabase
            .from("enrollments")
            .select("id")
            .eq("user_id", user.id)
            .eq("product_id", productId)
            .eq("status", "active")
            .maybeSingle();
          hasAccess = !!enrollment;
        }
      }
    }
    if (hasAccess) redirect(`/cabinet/library/${productId}`);
  }

  if (product.type === "delf") {
    // Та сама рейка кабінету, що /cabinet (CabinetSidebar/CabinetMobileTabBar,
    // cabinet/layout.tsx) — лише коли відвідувач залогінений: анонім (на
    // практиці майже неможливий, той самий коментар, що вже був на сторінці
    // сцени фільму) бачить стару поведінку без рейки, без regression.
    const {
      data: { user: delfUser },
    } = await supabase.auth.getUser();

    // Мова статичного хрому сторінки (таби/картки/примітка) —
    // profiles.ui_lang (navProfile.uiLang), ТОЙ САМИЙ профільний вибір,
    // що на /cabinet, НЕ products.ui_lang (мова курсу — контент DELF-
    // вправ нижче свідомо її не чіпає, "sidebar chrome only"). Анонім
    // (без профілю) бачить дефолт normalizeUiLang(null) = "uk", той
    // самий фолбек, що й решта сайту.
    const navProfile = delfUser ? await getCabinetNavProfile(supabase, delfUser) : null;
    const sidebarLang = normalizeUiLang(navProfile?.uiLang);

    // "Restyle the header of the student DELF course page" — медаль рівня
    // рендериться лише коли product.level — одне з 4 офіційних CEFR-значень
    // (той самий набір/перевірка, що вже admin/courses/[id]/tests/[testNumber]/
    // page.tsx VALID_LEVELS) — для будь-якого іншого значення (null/майбутній
    // нестандартний рівень) медаль просто не рендериться, решта хедера як є.
    const DELF_HEADER_LEVELS = ["A1", "A2", "B1", "B2"];
    const courseLevel =
      product.level && DELF_HEADER_LEVELS.includes(product.level) ? product.level : null;

    const delfBody = (
      <>
        {isPreviewing && <PreviewBanner productId={productId} />}
        {/* delf-course-page — скоуп нових delf-course-* класів (globals.css,
            задача "redesign the student DELF course page"); сторінка тепер
            рендериться усередині .cabinet-panel (рейка кабінету нижче), але
            ці класи так і лишаються буквальним hex (не --cabinet-*) — писані
            ще до появи рейки тут і не потребують токенів. */}
        <div className="delf-course-page">
          <div className="delf-course-header">
            {courseLevel && (
              <div className="delf-course-header-medal" aria-hidden="true">
                <span className="delf-course-header-medal-level">{courseLevel}</span>
              </div>
            )}
            <div className="delf-course-header-main">
              <h1 className="delf-course-header-title">{product.title}</h1>
              {product.description && (
                <span className="delf-course-header-pill">
                  <Target size={14} className="delf-course-header-pill-icon" aria-hidden="true" />
                  {product.description}
                </span>
              )}
            </div>
          </div>
          <DelfCourseTabs
            lang={sidebarLang}
            overviewContent={<DelfExamOverview level={product.level} lang={sidebarLang} productId={productId} />}
            materialsContent={<DelfResourcesLibrary level={product.level} lang={sidebarLang} />}
            testsContent={<DelfTestGrid productId={productId} lang={sidebarLang} />}
            examensBlancsContent={<DelfExamensBlancs lang={sidebarLang} />}
            resultsContent={<DelfResultsTab productId={productId} lang={sidebarLang} />}
          />
        </div>
      </>
    );

    if (delfUser && navProfile) {
      const cookieStore = await cookies();
      const initialCollapsed = cookieStore.get("tdf_cabinet_nav")?.value === "collapsed";
      const initialIsDark = parseThemeCookieValue(cookieStore.get(THEME_COOKIE)?.value);

      return (
        <div className="cabinet cabinet-frame">
          <CabinetSidebar
            lang={sidebarLang}
            isTeacher={navProfile.isTeacher}
            fullName={navProfile.displayName}
            avatarUrl={navProfile.avatarUrl}
            avatarMascot={navProfile.avatarMascot}
            initialCollapsed={initialCollapsed}
            initialIsDark={initialIsDark}
            onSignOut={signOut}
          />
          <main className="cabinet-panel">{delfBody}</main>
          <CabinetMobileTabBar lang={sidebarLang} />
        </div>
      );
    }

    return <main className="mx-auto w-full max-w-4xl p-6">{delfBody}</main>;
  }

  const { data: scenes } = await supabase
    .from("scenes")
    .select("id, title")
    .eq("product_id", productId)
    .order("order_index");

  return (
    <main className="mx-auto w-full max-w-2xl p-6">
      <Link href="/cabinet" className="text-sm underline">
        ← До кабінету
      </Link>
      {isPreviewing && <PreviewBanner productId={productId} />}
      <h1 className={`mt-2 ${STUDENT_PAGE_TITLE}`}>{product.title}</h1>
      {product.description && (
        <p className="mt-2 text-neutral-600 dark:text-neutral-400">{product.description}</p>
      )}

      <ul className="mt-6 flex flex-col gap-2">
        {scenes?.map((scene) => (
          <li key={scene.id}>
            <Link
              href={`/courses/${productId}/scenes/${scene.id}`}
              className={`block ${SCENE_CARD_CLASS} p-4 transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/70`}
            >
              {scene.title}
            </Link>
          </li>
        ))}
      </ul>

      {(!scenes || scenes.length === 0) && (
        <p className="mt-6 text-neutral-500 dark:text-neutral-400">
          У цьому курсі поки немає сцен, або у Вас немає до нього доступу.
        </p>
      )}
    </main>
  );
}
