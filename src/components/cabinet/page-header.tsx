import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// Спільний заголовок non-home сторінок кабінету ("hero V3") — title + gold
// риска + subtitle, з м'яким gold-відблиском тільки в light темі (dark —
// плаский, без градієнта позаду тексту). Home лишає свій GreetingHero.
//
// backHref/backLabel — лише для сторінок, відкритих з батьківської
// сторінки (не з sidebar) — напр. повна сторінка досягнень, відкрита з
// "Мій прогрес". Top-level sidebar-сторінки (Головна, Бібліотека, Мій
// прогрес, Налаштування) backHref не передають.
//
// titleBadge — опційний елемент одразу після h1, у тому самому рядку
// (напр. статус-пілюля курсу на сторінці редагування курсу адмінки,
// admin/courses/[id]/page.tsx) — жодний наявний викликач це не передає,
// тож без цього пропу вигляд лишається РІВНО тим самим, що й був.
export function PageHeader({
  title,
  titleBadge,
  subtitle,
  actions,
  backHref,
  backLabel,
}: {
  title: string;
  titleBadge?: React.ReactNode;
  subtitle?: string;
  actions?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  const heading = (
    <div>
      {titleBadge ? (
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="cabinet-page-title">{title}</h1>
          {titleBadge}
        </div>
      ) : (
        <h1 className="cabinet-page-title">{title}</h1>
      )}
      {subtitle && <p className="cabinet-page-subtitle">{subtitle}</p>}
    </div>
  );

  return (
    <header className="cabinet-page-header">
      {backHref && backLabel && (
        <Link href={backHref} className="cabinet-back-link" aria-label={backLabel}>
          <span className="cabinet-back-link-circle">
            <ArrowLeft size={18} strokeWidth={2} className="cabinet-back-link-icon" aria-hidden="true" />
          </span>
          <span className="cabinet-back-link-label">{backLabel}</span>
        </Link>
      )}
      {actions ? (
        <div className="cabinet-page-header-row">
          {heading}
          <div className="cabinet-page-header-actions">{actions}</div>
        </div>
      ) : (
        heading
      )}
    </header>
  );
}
