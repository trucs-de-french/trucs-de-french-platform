// ЄДИНЕ джерело стилю save-пілюлі курс-конструктора — задача "unify the
// three different save buttons": один розмір/градієнт/тінь для КОЖНОЇ
// «Зберегти»-кнопки під /admin/courses/[id]/** (SaveForm saveVariant=
// "pill", save-form.tsx; inline-save-button.tsx тут імпортує той самий
// клас, а не дублює літерали). Чисто Tailwind-клас (bg/shadow/hover як
// arbitrary values, не inline style) — hover: справді працює як
// псевдоклас, а не програється inline style, що мав би вищий пріоритет.
//
// SAVE_PILL_BASE — той самий градієнт/тінь/focus/disabled, спільний для
// БУДЬ-ЯКОГО розміру; розмір (height/padding/font) — окремо для кожного
// варіанту нижче, жодна з цих властивостей не перетинається з базою
// (безпечно ділити рядок на дві частини — порядок класів у підсумковому
// classList не впливає на застосований CSS, коли властивості різні).
const SAVE_PILL_BASE =
  "inline-flex items-center gap-2 rounded-full bg-[linear-gradient(180deg,#5A55E0,#4540C8)] text-white shadow-[0_5px_14px_rgba(69,64,200,0.3),inset_0_1px_0_rgba(255,255,255,0.25)] hover:bg-[linear-gradient(180deg,#6560F0,#4F49D6)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8] disabled:cursor-default disabled:opacity-60";

// Дефолтний розмір — РІВНО той самий рядок, що й раніше (46px/px-7/16px),
// жоден наявний виклик (SaveForm saveVariant="pill", inline-save-
// button.tsx, SceneStickyActions тощо) не змінюється.
export const SAVE_PILL_CLASS = `h-[46px] px-7 text-[16px] font-extrabold ${SAVE_PILL_BASE}`;

// Задача "Практика block cards" — «Зберегти» картки посилання: той самий
// градієнт/тінь, лише 40px/px-5(20px)/14.5px — compact-розмір, жоден
// наявний виклик SAVE_PILL_CLASS не повинен на нього переходити.
export function savePillClass(size: "default" | "compact" = "default"): string {
  if (size === "compact") return `h-[40px] px-5 text-[14.5px] font-extrabold ${SAVE_PILL_BASE}`;
  return SAVE_PILL_CLASS;
}
