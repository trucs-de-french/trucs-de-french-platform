import { Clapperboard, Flame, Star, RotateCcw, type LucideIcon } from "lucide-react";
import { t } from "@/lib/i18n/t";
import { plural, type PluralForms } from "@/lib/i18n/plural";
import type { UiLang } from "@/lib/ui/product-lang";

const REPEAT_SCENES_LABEL_FORMS: Record<UiLang, PluralForms> = {
  uk: {
    one: "сцена на повторення",
    few: "сцени на повторення",
    many: "сцен на повторення",
    other: "сцен на повторення",
  },
  fr: { one: "scène à revoir", other: "scènes à revoir" },
  en: { one: "scene to repeat", other: "scenes to repeat" },
};

// Варіант "C: gold line icon, no tile, big watermark" — ті самі іконки, що
// в категоріях досягнень (achievement-ui.ts): Сцени/Стрік/Бали/Помилки.
// Градієнт штриха (tdf-stat-gold/-dark) — спільні <defs> у cabinet/
// layout.tsx, не дублюються тут.
function StatTile({
  icon: Icon,
  value,
  label,
}: {
  icon: LucideIcon;
  value: number;
  label: string;
}) {
  return (
    <div className="cabinet-stat-card">
      <Icon size={34} strokeWidth={2.2} className="cabinet-stat-icon" aria-hidden="true" />
      <div className="relative z-[1] min-w-0">
        <div className="font-heading text-[32px] font-black leading-none text-[var(--cabinet-ink)]">{value}</div>
        <div className="font-body text-sm font-medium leading-[1.2] text-[var(--cabinet-muted)]">{label}</div>
      </div>
      <Icon strokeWidth={1.4} className="cabinet-stat-watermark" aria-hidden="true" />
    </div>
  );
}

export function StatTiles({
  lang,
  scenesCompleted,
  streakDays,
  pointsThisWeek,
  repeatScenesTotal,
}: {
  lang: UiLang;
  scenesCompleted: number;
  streakDays: number;
  pointsThisWeek: number;
  repeatScenesTotal: number;
}) {
  const tiles: { key: string; icon: LucideIcon; value: number; label: string }[] = [
    { key: "home.stat.scenes", icon: Clapperboard, value: scenesCompleted, label: t(lang, "home.stat.scenes") },
    { key: "home.stat.streak", icon: Flame, value: streakDays, label: t(lang, "home.stat.streak") },
    { key: "home.stat.points", icon: Star, value: pointsThisWeek, label: t(lang, "home.stat.points") },
    {
      key: "home.stat.redo",
      icon: RotateCcw,
      value: repeatScenesTotal,
      label: plural(lang, repeatScenesTotal, REPEAT_SCENES_LABEL_FORMS[lang]),
    },
  ];

  return (
    <div className="cabinet-stat-grid">
      {tiles.map((tile) => (
        <StatTile key={tile.key} icon={tile.icon} value={tile.value} label={tile.label} />
      ))}
    </div>
  );
}
