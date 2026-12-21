import { createClient } from "@/lib/supabase/server";
import { getPublishedResourceLibrary } from "@/lib/delf/resources";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { DelfResourceBlockAccordion } from "./delf-resource-block-accordion";

// Нові блоки спільної бібліотеки (delf_resource_blocks/_sections/_files,
// 0086) рендеряться ВИЩЕ старого контенту public.materials (delf-
// materials.tsx) у тому самому "Матеріали" табі — ЦЕЙ компонент нічого в
// delf-materials.tsx/material-section.tsx не чіпає й не читає їхній
// стан, лише окремо перевіряє (count-запит нижче), чи старий контент теж
// порожній, щоб п.5 задачі ("якщо І нове, І старе порожні — один
// нейтральний рядок") міг спрацювати без зміни того файлу.
export async function DelfResourcesLibrary({
  productId,
  level,
  lang,
}: {
  productId: string;
  level: string | null;
  lang: UiLang;
}) {
  const supabase = await createClient();
  const blocks = await getPublishedResourceLibrary(supabase, level);

  if (blocks.length > 0) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        {blocks.map((block, i) => (
          <DelfResourceBlockAccordion key={block.id} block={block} lang={lang} defaultOpen={i === 0} />
        ))}
      </div>
    );
  }

  // Бібліотека порожня (чи взагалі без блоків, чи жоден не видимий для
  // цього рівня/публікації) — перевіряємо старий public.materials ТІЄЮ Ж
  // умовою, що delf-materials.tsx (product_id + scene_id null), лише
  // count, без читання вмісту.
  const { count } = await supabase
    .from("materials")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId)
    .is("scene_id", null);

  if ((count ?? 0) > 0) return null;

  return <p className="mt-4 text-neutral-500 dark:text-neutral-400">{t(lang, "delf.materials.library.empty")}</p>;
}
