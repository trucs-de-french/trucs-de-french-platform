// Єдине джерело правди для materials.category (DELF-контекст) — задача
// "restyle admin course page, split materials into five sections":
// порядок/лейбли переіспользуються в адмінській формі матеріалу
// (новий/редагування), на сторінці курсу (адмін) і на студентській
// вкладці "Матеріали". 'general_tip' лишається ТИМ САМИМ значенням у БД
// (0022_materials_category.sql) — лише нова мітка тут, у коді; 'lifehack'/
// 'phrases'/'sample' — нові значення (0083_materials_category_extra.sql).
export type MaterialCategory = "delf_guide" | "general_tip" | "lifehack" | "phrases" | "sample";

export const MATERIAL_CATEGORY_ORDER: MaterialCategory[] = [
  "delf_guide",
  "general_tip",
  "lifehack",
  "phrases",
  "sample",
];

export const MATERIAL_CATEGORY_LABELS: Record<MaterialCategory, string> = {
  delf_guide: "Загальні рекомендації",
  general_tip: "Граматичні підказки",
  lifehack: "Лайфхаки",
  phrases: "Корисні фрази",
  sample: "Зразки з коментарями",
};

export function isMaterialCategory(value: unknown): value is MaterialCategory {
  return typeof value === "string" && (MATERIAL_CATEGORY_ORDER as string[]).includes(value);
}
