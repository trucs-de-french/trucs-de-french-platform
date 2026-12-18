import { createClient } from "@/lib/supabase/server";
import { MaterialSection } from "./material-section";
import { MATERIAL_CATEGORY_ORDER, isMaterialCategory, type MaterialCategory } from "@/lib/delf/material-categories";
import { t, type MessageKey } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

type Material = { id: string; title: string | null; file_url: string | null; category: string | null };

// Ключі окремі від MATERIAL_CATEGORY_LABELS (material-categories.ts) —
// той константний об'єкт лишається Ukrainian-only джерелом для адмінки
// (форма матеріалу), ЦІ ключі — лише для студентського табу нижче
// (задача "DELF static UI follows the student's language").
const CATEGORY_LABEL_KEY: Record<MaterialCategory, MessageKey> = {
  delf_guide: "delf.materials.category.delfGuide",
  general_tip: "delf.materials.category.generalTip",
  lifehack: "delf.materials.category.lifehack",
  phrases: "delf.materials.category.phrases",
  sample: "delf.materials.category.sample",
};

export async function DelfMaterials({ productId, lang }: { productId: string; lang: UiLang }) {
  const supabase = await createClient();
  const { data: materials } = await supabase
    .from("materials")
    .select("id, title, file_url, category")
    .eq("product_id", productId)
    .is("scene_id", null)
    .order("uploaded_at", { ascending: false })
    .returns<Material[]>();

  if (!materials || materials.length === 0) {
    return <p className="mt-4 text-neutral-500 dark:text-neutral-400">{t(lang, "delf.materials.empty")}</p>;
  }

  const uncategorized = materials.filter((m) => !isMaterialCategory(m.category));

  return (
    <div className="mt-4 flex flex-col gap-6">
      {/* П'ять категорій (задача "split materials into five sections"), у
          порядку MATERIAL_CATEGORY_ORDER — порожні секції тут ховаються
          (той самий `if (list.length === 0) return null`, що й раніше),
          на відміну від адмінської сторінки курсу, де всі п'ять завжди
          видно з підказкою "ще немає". */}
      {MATERIAL_CATEGORY_ORDER.map((category) => {
        const list = materials.filter((m) => m.category === category);
        if (list.length === 0) return null;
        return (
          <MaterialSection
            key={category}
            label={t(lang, CATEGORY_LABEL_KEY[category])}
            materials={list}
            productId={productId}
            lang={lang}
          />
        );
      })}

      {uncategorized.length > 0 && (
        <MaterialSection
          label={t(lang, "delf.materials.other")}
          materials={uncategorized}
          productId={productId}
          lang={lang}
        />
      )}
    </div>
  );
}
