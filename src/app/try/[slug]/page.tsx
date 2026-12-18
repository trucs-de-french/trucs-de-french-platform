import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PlatformWordmark } from "@/components/platform-wordmark";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/lib/button-styles";
import { STUDENT_PAGE_TITLE } from "@/lib/typography-styles";
import { LangProvider } from "@/lib/i18n/context";
import { normalizeUiLang, type UiLang } from "@/lib/ui/product-lang";
import { delfTestHasContent } from "@/lib/delf/test-visibility";
import { DelfTestTasks } from "@/app/courses/[productId]/delf-test-tasks";
import { TrialModeCards } from "./trial-mode-cards";
import { CabinetSidebar } from "@/components/cabinet/sidebar";
import { CabinetMobileTabBar } from "@/components/cabinet/mobile-tab-bar";
import { signOut } from "@/app/login/actions";
import { THEME_COOKIE, parseThemeCookieValue } from "@/lib/theme-cookie";
import { getCabinetNavProfile, type CabinetNavProfile } from "@/lib/cabinet/nav-profile";
import { t } from "@/lib/i18n/t";

// Публічна сторінка пробного тесту DELF — задача "free trial test,
// available by a link, without purchase": /try/delf-a1 .. delf-b2, по
// одному на рівень. Валідні slug ЛИШЕ ці чотири — 404 на будь-що інше,
// жодного довільного маршруту.
const SLUG_TO_LEVEL: Record<string, string> = {
  "delf-a1": "A1",
  "delf-a2": "A2",
  "delf-b1": "B1",
  "delf-b2": "B2",
};

export default async function TryDelfPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const level = SLUG_TO_LEVEL[slug];
  if (!level) notFound();

  const path = `/try/${slug}`;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center gap-6 px-6 py-10 text-center">
        <PlatformWordmark size="md" tone="indigo" />
        <h1 className={`${STUDENT_PAGE_TITLE} text-[#1a1640] dark:text-[#f6dc8e]`}>
          Пробний тест DELF {level}
        </h1>
        <p className="text-[#55546b] dark:text-white/70">
          Безкоштовно. Створіть акаунт, щоб зберегти результат.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href={`/register?next=${encodeURIComponent(path)}`} className={BUTTON_PRIMARY}>
            Зареєструватися
          </Link>
          <Link href={`/login?next=${encodeURIComponent(path)}`} className={BUTTON_SECONDARY}>
            Уже маю акаунт
          </Link>
        </div>
      </main>
    );
  }

  // Та сама рейка кабінету, що /cabinet — лише залогінений (анонім вище
  // вже повернувся раніше, без рейки взагалі). Контекстний пункт рейки
  // веде на ЦЮ Ж сторінку (задача буквально каже "for the trial test go
  // to /try/delf-{level}") — тут немає окремої сторінки курсу/огляду,
  // пробний тест сам і є тим "курсом".
  const navProfile = await getCabinetNavProfile(supabase, user);
  const cookieStore = await cookies();
  const initialCollapsed = cookieStore.get("tdf_cabinet_nav")?.value === "collapsed";
  const initialIsDark = parseThemeCookieValue(cookieStore.get(THEME_COOKIE)?.value);
  // Мова РЕЙКИ — profiles.ui_lang (navProfile.uiLang), окремо від мови
  // самого пробного тесту нижче (products.ui_lang того trial-продукту —
  // "sidebar chrome only", контент вправи не чіпаємо). Раніше TrialShell
  // отримував мову trial-продукту й для рейки теж, тож пілюлі UK/FR/EN
  // (пишуть profiles.ui_lang) на ній нічого не міняли.
  const sidebarLang = normalizeUiLang(navProfile.uiLang);
  const contextualItem = {
    href: path,
    label: t(sidebarLang, "delf.sidebar.backToTests", { level }),
    subLabel: t(sidebarLang, "delf.sidebar.trialTest"),
  };

  // Trial-продукт для цього рівня — публічний (products_select, 0027)
  // "опубліковано і не заархівовано видно всім залогиненим", той самий
  // guard, що RLS tasks_select_trial/delf_tests_select_trial (0084)
  // ставлять на САМ контент: без нього сторінка показала б картки для
  // курсу, чий контент RLS все одно не віддасть.
  const { data: products } = await supabase
    .from("products")
    .select("id, ui_lang")
    .eq("type", "delf")
    .eq("level", level)
    .eq("is_published", true)
    .is("archived_at", null);

  let trialProductId: string | null = null;
  let trialTestNumber = 1;
  let uiLang: string | null = null;

  for (const p of products ?? []) {
    const { data: delfTest } = await supabase
      .from("delf_tests")
      .select("test_number, is_published")
      .eq("product_id", p.id)
      .eq("kind", "trial")
      .maybeSingle();

    if (!delfTest?.is_published) continue;

    const hasContent = await delfTestHasContent(supabase, p.id, delfTest.test_number, "trial");
    if (!hasContent) continue;

    trialProductId = p.id;
    trialTestNumber = delfTest.test_number;
    uiLang = p.ui_lang;
    break;
  }

  if (!trialProductId) {
    return (
      <TrialShell
        navProfile={navProfile}
        lang={sidebarLang}
        contextualItem={contextualItem}
        initialCollapsed={initialCollapsed}
        initialIsDark={initialIsDark}
      >
        <main className="mx-auto flex w-full max-w-xl flex-col items-center justify-center gap-4 px-6 py-10 text-center">
          <PlatformWordmark size="md" tone="indigo" />
          <h1 className={`${STUDENT_PAGE_TITLE} text-[#1a1640] dark:text-[#f6dc8e]`}>
            Пробний тест DELF {level}
          </h1>
          <p className="text-[#55546b] dark:text-white/70">Скоро буде — ми ще готуємо цей пробний тест.</p>
          <Link href="/" className={BUTTON_SECONDARY}>
            На головну
          </Link>
        </main>
      </TrialShell>
    );
  }

  const lang = normalizeUiLang(uiLang);

  return (
    <TrialShell
      navProfile={navProfile}
      lang={sidebarLang}
      contextualItem={contextualItem}
      initialCollapsed={initialCollapsed}
      initialIsDark={initialIsDark}
    >
      <LangProvider lang={lang}>
        <main className="mx-auto w-full max-w-2xl px-6 py-10">
          <PlatformWordmark size="sm" tone="indigo" />
          <h1 className={`mt-4 ${STUDENT_PAGE_TITLE} text-[#1a1640] dark:text-[#f6dc8e]`}>
            Пробний тест DELF {level}
          </h1>
          <p className="mt-1 text-[#55546b] dark:text-white/70">
            Безкоштовно. Результат збережеться у вашому акаунті.
          </p>

          <TrialModeCards
            entrainementContent={
              <DelfTestTasks productId={trialProductId} testNumber={trialTestNumber} lang={lang} kind="trial" />
            }
          />
        </main>
      </LangProvider>
    </TrialShell>
  );
}

// Рейка кабінету навколо залогінованого /try — обидва стани нижче
// (трейл-продукту ще немає / готовий) ділять ОДНУ й ту саму обв'язку,
// щоб не повторювати CabinetSidebar/CabinetMobileTabBar двічі в цьому
// файлі.
function TrialShell({
  navProfile,
  lang,
  contextualItem,
  initialCollapsed,
  initialIsDark,
  children,
}: {
  navProfile: CabinetNavProfile;
  lang: UiLang;
  contextualItem: { href: string; label: string; subLabel: string };
  initialCollapsed: boolean;
  initialIsDark: boolean | null;
  children: React.ReactNode;
}) {
  return (
    <div className="cabinet cabinet-frame">
      <CabinetSidebar
        lang={lang}
        isTeacher={navProfile.isTeacher}
        fullName={navProfile.displayName}
        avatarUrl={navProfile.avatarUrl}
        avatarMascot={navProfile.avatarMascot}
        initialCollapsed={initialCollapsed}
        initialIsDark={initialIsDark}
        onSignOut={signOut}
        contextualItem={contextualItem}
      />
      <div className="cabinet-panel">{children}</div>
      <CabinetMobileTabBar lang={lang} />
    </div>
  );
}
