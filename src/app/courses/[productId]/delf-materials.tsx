import { createClient } from "@/lib/supabase/server";
import { MaterialSection } from "./material-section";
import { MATERIAL_CATEGORY_ORDER, MATERIAL_CATEGORY_LABELS, isMaterialCategory } from "@/lib/delf/material-categories";

type Material = { id: string; title: string | null; file_url: string | null; category: string | null };

export async function DelfMaterials({ productId }: { productId: string }) {
  const supabase = await createClient();
  const { data: materials } = await supabase
    .from("materials")
    .select("id, title, file_url, category")
    .eq("product_id", productId)
    .is("scene_id", null)
    .order("uploaded_at", { ascending: false })
    .returns<Material[]>();

  if (!materials || materials.length === 0) {
    return (
      <p className="mt-4 text-neutral-500 dark:text-neutral-400">Матеріалів поки немає.</p>
    );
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
            label={MATERIAL_CATEGORY_LABELS[category]}
            materials={list}
            productId={productId}
          />
        );
      })}

      {uncategorized.length > 0 && (
        <MaterialSection label="Інше" materials={uncategorized} productId={productId} />
      )}
    </div>
  );
}
