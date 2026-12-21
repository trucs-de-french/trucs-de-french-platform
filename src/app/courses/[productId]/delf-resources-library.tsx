import { createClient } from "@/lib/supabase/server";
import { getPublishedResourceLibrary } from "@/lib/delf/resources";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { DelfResourceBlockAccordion } from "./delf-resource-block-accordion";

// Єдиний вміст "Матеріали" табу DELF-курсу (задача "remove the old
// materials section from the student DELF course page" — старий
// public.materials контент, delf-materials.tsx/material-section.tsx,
// видалений із цього табу й з репозиторію повністю, нічого іншого його
// не імпортувало). Порожній стан тепер показується щоразу, коли бібліотека
// без видимих блоків — старого контенту для фолбеку більше нема.
export async function DelfResourcesLibrary({
  level,
  lang,
}: {
  level: string | null;
  lang: UiLang;
}) {
  const supabase = await createClient();
  const blocks = await getPublishedResourceLibrary(supabase, level);

  if (blocks.length === 0) {
    return <p className="mt-4 text-neutral-500 dark:text-neutral-400">{t(lang, "delf.materials.library.empty")}</p>;
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      {blocks.map((block, i) => (
        <DelfResourceBlockAccordion key={block.id} block={block} lang={lang} defaultOpen={i === 0} />
      ))}
    </div>
  );
}
