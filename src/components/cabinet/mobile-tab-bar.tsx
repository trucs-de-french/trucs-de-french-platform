"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { CABINET_MOBILE_TABS, isNavItemActive } from "./nav-items";

export function CabinetMobileTabBar({
  lang,
  activePathOverride,
}: {
  lang: UiLang;
  // Сторінка сцени фільму (scene-mobile-bar-slot.tsx) — реальний pathname
  // там /courses/[productId]/scenes/[sceneId], жоден пункт меню не
  // збігається з ним за префіксом; синтетичний шлях ("/cabinet/library")
  // підсвічує "Бібліотека" без зміни isNavItemActive. Той самий механізм,
  // що activePathOverride у sidebar.tsx.
  activePathOverride?: string;
}) {
  const realPathname = usePathname();
  const pathname = activePathOverride ?? realPathname;

  return (
    <nav aria-label={t(lang, "cabinet.nav.home")} className="cabinet-bottom-bar">
      {CABINET_MOBILE_TABS.map((item) => {
        const Icon = item.icon;
        const active = isNavItemActive(item.href, pathname, item.extraActivePrefixes);
        const label = t(lang, item.labelKey);
        const shortLabel = t(lang, item.shortLabelKey);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            className={`cabinet-bottom-item ${active ? "cabinet-bottom-item--active" : ""}`}
          >
            <Icon size={active ? 22 : 24} aria-hidden="true" />
            {active && <span aria-hidden="true">{shortLabel}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
