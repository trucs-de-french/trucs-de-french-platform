import Link from "next/link";
import { Film, RotateCcw, Target } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { RepeatScenesResult } from "@/lib/cabinet/repeat-scenes";
import { CardTitle } from "@/components/cabinet/card-title";

// "Час повторити" — СЦЕНОВИЙ замінник RedoList (той самий правий стовпець
// Home, під "Швидкі дії"). Плитки позиційні (не за типом контенту): слот 1
// завжди Film, слот 2 — RotateCcw, слот 3 — Target, навіть якщо items<3 —
// порожні слоти праворуч лишаються порожніми (grid сам не перетасовує
// колонки, задача прямо просить "залишаються в лівих колонках").
const SLOT_ICONS = [Film, RotateCcw, Target] as const;

export function RepeatScenesCard({ lang, data }: { lang: UiLang; data: RepeatScenesResult }) {
  return (
    <div className="cabinet-card flex h-full flex-col gap-3 p-5">
      <CardTitle>{t(lang, "home.repeat.title")}</CardTitle>
      {data.state === "items" ? (
        <div className="cabinet-tile-grid">
          {data.items.map((item, i) => {
            const Icon = SLOT_ICONS[i] ?? SLOT_ICONS[0];
            // Повна назва ЗАВЖДИ в aria-label/title (скрінрідер/hover) —
            // навіть коли на плитці видно коротку (shortTitle), ніщо не
            // має загубитись для доступності/при наведенні.
            const label = `${t(lang, "home.repeat.action")}: ${item.title}`;
            return (
              <Link
                key={item.sceneId}
                href={`/courses/${item.productId}/scenes/${item.sceneId}`}
                aria-label={label}
                title={item.title}
                className="cabinet-tile"
              >
                <Icon size={22} strokeWidth={2} aria-hidden="true" />
                {item.shortTitle ? (
                  <span className="cabinet-tile-title--short">{item.shortTitle}</span>
                ) : (
                  <span className="cabinet-tile-title">{item.title}</span>
                )}
                <span className="cabinet-tile-score">
                  {item.pointsEarned} / {item.pointsPossible}
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="cabinet-repeat-empty">
          {data.state === "fresh" ? (
            <Target size={28} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Film size={28} strokeWidth={2} aria-hidden="true" />
          )}
          <div>
            <div className="cabinet-repeat-empty-title">
              {t(lang, data.state === "fresh" ? "home.repeat.freshTitle" : "home.repeat.emptyTitle")}
            </div>
            <div className="cabinet-repeat-empty-text">
              {t(lang, data.state === "fresh" ? "home.repeat.freshText" : "home.repeat.emptyText")}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
