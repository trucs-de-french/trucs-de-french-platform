// ЄДИНЕ джерело стилю save-пілюлі курс-конструктора — задача "unify the
// three different save buttons": один розмір/градієнт/тінь для КОЖНОЇ
// «Зберегти»-кнопки під /admin/courses/[id]/** (SaveForm saveVariant=
// "pill", save-form.tsx; inline-save-button.tsx тут імпортує той самий
// клас, а не дублює літерали). Чисто Tailwind-клас (bg/shadow/hover як
// arbitrary values, не inline style) — hover: справді працює як
// псевдоклас, а не програється inline style, що мав би вищий пріоритет.
export const SAVE_PILL_CLASS =
  "inline-flex h-[46px] items-center gap-2 rounded-full bg-[linear-gradient(180deg,#5A55E0,#4540C8)] px-7 text-[16px] font-extrabold text-white shadow-[0_5px_14px_rgba(69,64,200,0.3),inset_0_1px_0_rgba(255,255,255,0.25)] hover:bg-[linear-gradient(180deg,#6560F0,#4F49D6)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8] disabled:cursor-default disabled:opacity-60";
