import Link from "next/link";
import { cookies } from "next/headers";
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
import { CabinetSidebar } from "@/components/cabinet/sidebar";
import { CabinetMobileTabBar } from "@/components/cabinet/mobile-tab-bar";
import { signOut } from "@/app/login/actions";
import { THEME_COOKIE, parseThemeCookieValue } from "@/lib/theme-cookie";
import { getCabinetNavProfile } from "@/lib/cabinet/nav-profile";
import { t } from "@/lib/i18n/t";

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

  const testBody = (
    <>
      {isPreviewing && <PreviewBanner productId={productId} />}
      <div className="cabinet-page-header-row">
        {/* Мова продукту (products.ui_lang, той самий lang, що й картки
            режиму/пілюлі нижче на цій сторінці) — НЕ мова профілю рейки
            (задача "four small appearance fixes", п.1). kind тут завжди
            "test" — ця сторінка ще не отримує examen_blanc/trial (той
            вид має власну сторінку /try/[slug]); titleExamenBlanc/
            titleTrial ключі підготовлені на майбутнє. */}
        <h1 className="cabinet-page-title">{t(lang, "delf.testPage.titleTest", { n: testNumber })}</h1>
        {product.level && <span className="delf-level-badge">{product.level}</span>}
      </div>

      <DelfModeTabs
        level={product.level}
        lang={lang}
        entrainementContent={
          <DelfTestTasks productId={productId} testNumber={testNumber} lang={lang} level={product.level} />
        }
      />
    </>
  );

  // Та сама рейка кабінету, що /cabinet — лише коли відвідувач залогінений
  // (user уже визначений вище для перевірки ролі/доступу). Контекстний
  // пункт рейки веде на таб "Тести" сторінки курсу, із номером тесту
  // приглушеним рядком під ним (задача "contextual sidebar item").
  if (user) {
    const navProfile = await getCabinetNavProfile(supabase, user);
    const cookieStore = await cookies();
    const initialCollapsed = cookieStore.get("tdf_cabinet_nav")?.value === "collapsed";
    const initialIsDark = parseThemeCookieValue(cookieStore.get(THEME_COOKIE)?.value);
    // Мова РЕЙКИ — profiles.ui_lang (navProfile.uiLang), окремо від `lang`
    // вище (products.ui_lang, керує лише LangProvider/DelfTestTasks —
    // контент вправи лишається незмінним, "sidebar chrome only"). Раніше
    // рейка теж читала products.ui_lang, тому перемикання UK/FR/EN у
    // пілюлях (пишуть profiles.ui_lang) ніяк на ній не відображалось.
    const sidebarLang = normalizeUiLang(navProfile.uiLang);

    return (
      <LangProvider lang={lang}>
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
            contextualItem={{
              href: `/courses/${productId}?tab=tests`,
              label: t(sidebarLang, "delf.sidebar.backToTests", { level: product.level ?? "" }),
            }}
          />
          <main className="cabinet-panel">
            {/* position:relative — захисна сітка (баг "document scrolls
                instead of only .cabinet-panel"): будь-який абсолютно
                позиціонований нащадок без власного ближчого позиціонованого
                предка лишається всередині цієї обгортки (і так само
                всередині .cabinet-panel), а не "перестрибує" через
                .cabinet-frame/.cabinet-panel (ті не position:relative) до
                initial containing block. */}
            <div className="relative w-full">{testBody}</div>
          </main>
          <CabinetMobileTabBar lang={sidebarLang} />
        </div>
      </LangProvider>
    );
  }

  return (
    <LangProvider lang={lang}>
      <main className="mx-auto w-full max-w-2xl p-6">
        <Link href={`/courses/${productId}`} className="text-sm underline">
          ← До тестів
        </Link>
        {testBody}
      </main>
    </LangProvider>
  );
}
