import { useId } from "react";
import type { LucideIcon } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { AchievementState } from "@/lib/cabinet/achievements";
import { CATEGORY_ICON } from "@/lib/cabinet/achievement-ui";

const LOCALE_BY_LANG: Record<UiLang, string> = { uk: "uk-UA", fr: "fr-FR", en: "en-US" };

// Поріг завжди показаний на монеті (і здобутій, і заблокованій) — лише
// "Додано дату іспиту" (examDateAdded, разовий факт без порогу-кількості)
// і фінальні трофейні бейджі колекцій (великий Trophy замість числа) —
// без лічильника.
const NO_NUMBER_IDS = new Set(["examDateAdded", "collection1Complete", "collection2Complete"]);

// Компактний запис порогу на монеті — лише для чисел, які не влазять
// у відведений розмір шрифту без скорочення (напр. 10000 → "10K").
const NUMBER_LABEL_OVERRIDE: Record<string, string> = { points10000: "10K" };

function formatEarnedAt(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "Europe/Kyiv" }).format(
    new Date(iso)
  );
}

// Фікс "1 / виправ- / лення" (owner report, скрін) — нерозривний пробіл
// (U+00A0) лише ПІСЛЯ ведучого числа лейбла ("1 виправлення", "10
// вправ", "3 дні поспіль"), щоб перенос рядка ніколи не ставався рівно
// між числом і першим словом після нього; сам текст лейбла (i18n)
// лишається незмінним — це чисто типографський штрих при показі, не
// нова версія перекладу.
function keepLeadingNumberTogether(label: string): string {
  return label.replace(/^(\d+)\s/, "$1\u00A0");
}

const NUMBER_FONT_SIZE_BY_DIGITS: Record<number, number> = { 1: 36, 2: 32, 3: 25, 4: 20 };

function numberFontSize(digitCount: number): number {
  return NUMBER_FONT_SIZE_BY_DIGITS[digitCount] ?? 18;
}

// "Gold coin, faded category icon behind a bold number" — одна й та сама
// монета в обох темах для earned (gold/indigo градієнти), locked — суто
// theme-aware CSS-змінні (--ach-lk/-lkl/-lkt/-lkn), без градієнтів, щоб не
// виглядала як "майже здобута". number === null лише для разових
// спеціальних бейджів (напр. "Додано дату іспиту") — тоді замість
// приглушеного водяного знаку в центрі показуємо великий суцільний глиф.
export function AchievementBadgeCoin({
  earned,
  number,
  Icon,
}: {
  earned: boolean;
  number: string | null;
  Icon: LucideIcon;
}) {
  const goldId = useId();
  const indigoId = useId();
  const iconColor = earned ? "#f3d98b" : "var(--ach-lkt)";

  return (
    <svg viewBox="0 0 104 108" className="achievement-badge-coin" aria-hidden="true">
      <defs>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8e6a8" />
          <stop offset="0.55" stopColor="#d9b765" />
          <stop offset="1" stopColor="#b8923f" />
        </linearGradient>
        <linearGradient id={indigoId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4b46da" />
          <stop offset="1" stopColor="#2f2c6b" />
        </linearGradient>
      </defs>
      {earned ? (
        <>
          <path d="M38 68 L30 100 L42 93 L48 103 L54 72Z" fill={`url(#${indigoId})`} />
          <path d="M66 68 L74 100 L62 93 L56 103 L50 72Z" fill="#3a35a0" />
          <circle cx="52" cy="46" r="39" fill={`url(#${goldId})`} stroke="#b8923f" strokeWidth={2.5} />
          <circle cx="52" cy="46" r="32" fill={`url(#${indigoId})`} stroke="#f8e6a8" strokeWidth={3} />
        </>
      ) : (
        <>
          <path d="M38 68 L30 100 L42 93 L48 103 L54 72Z" fill="var(--ach-lk)" stroke="var(--ach-lkl)" strokeWidth={2} />
          <path d="M66 68 L74 100 L62 93 L56 103 L50 72Z" fill="var(--ach-lk)" stroke="var(--ach-lkl)" strokeWidth={2} />
          <circle
            cx="52"
            cy="46"
            r="39"
            fill="var(--ach-lk)"
            stroke="var(--ach-lkl)"
            strokeWidth={2.5}
            strokeDasharray="6 5"
          />
          <circle
            cx="52"
            cy="46"
            r="32"
            fill="var(--cabinet-card-bg)"
            stroke="var(--ach-lkl)"
            strokeWidth={3}
            strokeDasharray="5 4"
          />
        </>
      )}
      {number !== null ? (
        <g opacity={0.34}>
          <Icon x={28} y={22} width={48} height={48} color={iconColor} strokeWidth={1.5} />
        </g>
      ) : (
        <Icon x={34} y={28} width={36} height={36} color={iconColor} strokeWidth={1.9} />
      )}
      {number !== null && (
        <text
          x={52}
          y={46 + numberFontSize(number.length) * 0.35}
          textAnchor="middle"
          fontFamily="var(--font-heading)"
          fontWeight={900}
          fontSize={numberFontSize(number.length)}
          fill={earned ? "#f8e6a8" : "var(--ach-lkn)"}
          stroke={earned ? "#2f2c6b" : "var(--cabinet-card-bg)"}
          strokeWidth={3.2}
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {number}
        </text>
      )}
    </svg>
  );
}

// Спільний бейдж досягнення — Home (achievements-home-card.tsx), Progress
// (progress/achievements-card.tsx, компактний ряд) і повна сторінка
// (achievements/full-achievements.tsx) рендерять ОДИН і той самий
// компонент, щоб вигляд не розходився. Категорія передається водяним
// знаком-іконкою на монеті, назвою, чипом-фільтром і порядком — окремого
// текстового тега категорії під бейджем більше нема.
export function AchievementBadge({
  lang,
  achievement,
}: {
  lang: UiLang;
  achievement: AchievementState;
}) {
  const label = keepLeadingNumberTogether(t(lang, achievement.nameKey));
  const locale = LOCALE_BY_LANG[lang];
  const Icon = CATEGORY_ICON[achievement.category];
  const number = NO_NUMBER_IDS.has(achievement.id)
    ? null
    : NUMBER_LABEL_OVERRIDE[achievement.id] ?? String(achievement.threshold);
  // isDateCaption — true лише коли caption нижче і Є саме датою здобуття
  // (earned && earnedAt); коли НЕ earned, caption завжди "N з M" (прогрес),
  // ніколи дата. Клас лише для того, щоб CSS міг приховати ДАТУ саме на
  // Home-картці (.achievement-badge-row), не чіпаючи прогрес-рядок під
  // ще не здобутими бейджами — caption сам лишається тим самим текстом,
  // Progress/повна сторінка досягнень його й далі показують як є.
  const isDateCaption = achievement.earned;
  const caption = achievement.earned
    ? achievement.earnedAt
      ? formatEarnedAt(achievement.earnedAt, locale)
      : null
    : t(lang, "home.achievements.progress", { current: achievement.current, target: achievement.threshold });

  return (
    <div className="achievement-badge">
      <AchievementBadgeCoin earned={achievement.earned} number={number} Icon={Icon} />
      <div className="achievement-badge-title-box">
        <span
          className={`achievement-badge-title ${achievement.earned ? "" : "achievement-badge-title--locked"}`}
          title={label}
        >
          {label}
        </span>
      </div>
      {caption && (
        <span
          className={`achievement-badge-caption ${isDateCaption ? "achievement-badge-caption--date" : ""}`}
        >
          {caption}
        </span>
      )}
    </div>
  );
}
