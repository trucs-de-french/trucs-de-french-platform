import { ExternalLink } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { buildExternalLookupLinks } from "@/lib/dictionary/external-lookup-links";

// Спільний рендер посилань на зовнішній словник/перекладач — lang
// передається ЯВНО (не через useT()), щоб той самий компонент підходив і
// викликачам усередині LangProvider (delf-add-word-card.tsx, plain-word-
// panel.tsx), і WordEditor (dictionary-view.tsx), який читає lang зі
// свого пропа й кличе чистий t(lang, key), а не хук.
export function ExternalLookupLinks({
  word,
  lang,
  className,
  linkClassName,
}: {
  word: string;
  lang: UiLang;
  className: string;
  linkClassName: string;
}) {
  const links = buildExternalLookupLinks(word, lang);
  if (links.length === 0) return null;

  return (
    <div className={className}>
      {links.map((link) => (
        <a key={link.key} href={link.href} target="_blank" rel="noopener noreferrer" className={linkClassName}>
          <ExternalLink size={14} aria-hidden="true" />
          {t(lang, link.labelKey)}
        </a>
      ))}
    </div>
  );
}
