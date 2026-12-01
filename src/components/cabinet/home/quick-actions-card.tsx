"use client";

import Link from "next/link";
import { BookOpen, Clapperboard, GraduationCap, Timer } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { CardTitle } from "@/components/cabinet/card-title";
import { useAdminPreview } from "@/lib/cabinet/admin-preview";

// "Швидкі дії" — 3 плитки (той самий .cabinet-tile, що "Час повторити",
// repeat-scenes-card.tsx — спільна база, щоб обидві картки правого
// стовпця Home не могли розійтись по border/radius/hover/висоті):
// словник (нейтральна), контекстна головна дія (DELF-практика, якщо є
// дата іспиту/DELF-продукт — той самий критерій, що показує картку
// "Іспит" — інакше "Обрати нову сцену", залита .cabinet-tile--primary),
// "Тренування 5 хв" (.cabinet-tile--disabled, "Скоро"-чип у куті).
// showExamCard/delfProductId — реальні дані з сервера; адмінський
// override (useAdminPreview, examDateAdded) підміняє лише контекстну
// дію, щоб вчитель міг прев'юднути обидва варіанти.
export function QuickActionsCard({
  lang,
  showExamCard,
  delfProductId,
}: {
  lang: UiLang;
  showExamCard: boolean;
  delfProductId: string | null;
}) {
  const { override } = useAdminPreview();
  const showDelf = override ? !!override.examDateAdded : showExamCard;
  const delfHref = delfProductId ? `/courses/${delfProductId}` : "/cabinet/library";

  return (
    <div className="cabinet-card flex h-full flex-col gap-3 p-5">
      <CardTitle>{t(lang, "home.quickActions.title")}</CardTitle>
      <div className="cabinet-tile-grid">
        <Link href="/cabinet/dictionary" className="cabinet-tile">
          <BookOpen size={24} strokeWidth={2} aria-hidden="true" />
          <span className="cabinet-tile-title">{t(lang, "home.quickActions.dictionary")}</span>
        </Link>

        {showDelf ? (
          <Link href={delfHref} className="cabinet-tile cabinet-tile--primary">
            <GraduationCap size={24} strokeWidth={2} aria-hidden="true" />
            <span className="cabinet-tile-title">{t(lang, "home.quickActions.delf")}</span>
          </Link>
        ) : (
          <Link href="/cabinet/library" className="cabinet-tile cabinet-tile--primary">
            <Clapperboard size={24} strokeWidth={2} aria-hidden="true" />
            <span className="cabinet-tile-title">{t(lang, "home.quickActions.newScene")}</span>
          </Link>
        )}

        <button
          type="button"
          disabled
          aria-disabled="true"
          className="cabinet-tile cabinet-tile--disabled"
        >
          <Timer size={24} strokeWidth={2} aria-hidden="true" />
          <span className="cabinet-tile-title">{t(lang, "home.quickActions.training")}</span>
          <span className="cabinet-soon-chip">{t(lang, "cabinet.soon")}</span>
        </button>
      </div>
    </div>
  );
}
