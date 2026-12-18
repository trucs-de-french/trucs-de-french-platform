import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PlatformWordmark } from "@/components/platform-wordmark";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/lib/button-styles";
import { STUDENT_PAGE_TITLE } from "@/lib/typography-styles";
import { LangProvider } from "@/lib/i18n/context";
import { normalizeUiLang } from "@/lib/ui/product-lang";
import { delfTestHasContent } from "@/lib/delf/test-visibility";
import { DelfTestTasks } from "@/app/courses/[productId]/delf-test-tasks";
import { TrialModeCards } from "./trial-mode-cards";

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
      <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center gap-4 px-6 py-10 text-center">
        <PlatformWordmark size="md" tone="indigo" />
        <h1 className={`${STUDENT_PAGE_TITLE} text-[#1a1640] dark:text-[#f6dc8e]`}>
          Пробний тест DELF {level}
        </h1>
        <p className="text-[#55546b] dark:text-white/70">Скоро буде — ми ще готуємо цей пробний тест.</p>
        <Link href="/" className={BUTTON_SECONDARY}>
          На головну
        </Link>
      </main>
    );
  }

  const lang = normalizeUiLang(uiLang);

  return (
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
  );
}
