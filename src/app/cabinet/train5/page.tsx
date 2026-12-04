import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n/t";
import { getCabinetProfile } from "@/lib/supabase/profile";
import { CabinetMobileHeader } from "@/components/cabinet/mobile-header";
import { PageHeader } from "@/components/cabinet/page-header";
import { loadTrain5Candidates } from "@/lib/cabinet/train5-loader";
import { isTrain5Eligible } from "@/lib/cabinet/train5-session";
import { Train5PlayView } from "@/components/cabinet/train5/train5-play-view";

// "Тренування 5 хв" (крок 3) — лише за прямим URL (/cabinet/train5),
// домашня плитка ще не ввімкнена (крок 5). Auth/lang — той самий
// паттерн, що /cabinet/dictionary/train/page.tsx (getCabinetProfile);
// redirect("/login") тут суто для типобезпеки userId нижче — сам guard
// уже є на рівні /cabinet/layout.tsx (жодна сторінка під ним не
// монтується без user). Немає teacher-специфічного винятку (той самий
// підхід, що train/page.tsx — цей теж не перевіряє isTeacher).
export default async function Train5Page() {
  const { lang } = await getCabinetProfile();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const candidates = await loadTrain5Candidates(supabase, user.id);

  // Порожня сесія (нема слабких слів, нема придатних помилок) —
  // вирішено на сервері (задача, п.7): спокійна панель із двома лінками,
  // клієнтський плеєр узагалі не монтується.
  if (!isTrain5Eligible(candidates.counts.weak, candidates.counts.mistakes)) {
    return (
      <div className="train-page flex flex-col gap-6">
        <CabinetMobileHeader />
        <PageHeader title={t(lang, "home.quickActions.training")} backHref="/cabinet" backLabel={t(lang, "cabinet.nav.home")} />
        <div className="train-card train-play-summary">
          <p className="train-status-text">{t(lang, "cabinet.train5.empty.title")}</p>
          <div className="train-results-secondary-row">
            <Link href="/cabinet/library" className="train-cta-secondary train-cta-button">
              {t(lang, "cabinet.nav.library")}
            </Link>
            <Link href="/cabinet/dictionary" className="train-cta-secondary train-cta-button">
              {t(lang, "cabinet.nav.dictionary")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="train-page flex flex-col gap-4">
      <CabinetMobileHeader />
      <Train5PlayView
        lang={lang}
        weakWords={candidates.weakWords}
        mistakeItems={candidates.mistakeItems}
        taskConfigs={candidates.taskConfigs}
      />
    </div>
  );
}
