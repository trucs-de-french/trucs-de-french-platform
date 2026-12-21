"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { StudentResourceBlock } from "@/lib/delf/resources";
import { DELF_RESOURCE_ICON_COMPONENTS } from "@/lib/delf/resource-icons";
import { DelfResourceFileRow } from "./delf-resource-file-row";

function localized(uk: string, fr: string | null, en: string | null, lang: UiLang): string {
  if (lang === "fr") return fr || uk;
  if (lang === "en") return en || uk;
  return uk;
}

// Акордеон одного блоку бібліотеки — "use client" лише заради локального
// expanded-стану (той самий принцип, що MaterialSection, лише тут кожен
// блок керує СВОЇМ станом, не спільним для секції).
export function DelfResourceBlockAccordion({
  block,
  lang,
  defaultOpen,
}: {
  block: StudentResourceBlock;
  lang: UiLang;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const Icon = DELF_RESOURCE_ICON_COMPONENTS[block.icon];

  const title = localized(block.titleUk, block.titleFr, block.titleEn, lang);
  const description = localized(block.descriptionUk ?? "", block.descriptionFr, block.descriptionEn, lang);
  const fileCount =
    block.unsectionedFiles.length + block.sections.reduce((sum, s) => sum + s.files.length, 0);

  return (
    <div className="delf-res-lib-card">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="delf-res-lib-header">
        <span className="delf-res-lib-icon-circle" aria-hidden="true">
          <Icon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="delf-res-lib-title block truncate">{title}</span>
          {lang !== "fr" && block.titleFr && (
            <span className="delf-res-lib-fr-caption block truncate">{block.titleFr}</span>
          )}
          {description && <span className="delf-res-lib-description block">{description}</span>}
        </span>
        <span className="delf-res-lib-pill">{t(lang, "delf.materials.library.pdfCount", { count: fileCount })}</span>
        <ChevronRight size={20} className={`delf-res-lib-chevron ${open ? "delf-res-lib-chevron--open" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="delf-res-lib-body">
          {block.unsectionedFiles.map((file) => (
            <DelfResourceFileRow key={file.id} file={file} lang={lang} />
          ))}

          {block.sections.map((section) => (
            <div key={section.id}>
              <p className="delf-res-lib-section-heading">{localized(section.titleUk, section.titleFr, section.titleEn, lang)}</p>
              <div className="flex flex-col">
                {section.files.map((file) => (
                  <DelfResourceFileRow key={file.id} file={file} lang={lang} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
