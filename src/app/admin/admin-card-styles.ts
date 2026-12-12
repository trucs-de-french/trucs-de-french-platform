// Спільний вигляд картки-секції форми курсу (admin/courses/[id]/page.tsx,
// level-ui-lang-fields.tsx, film-metadata-fields.tsx) — білий фон, золота
// рамка 1.5px, radius 18px, той самий принцип, що button-styles.ts/
// typography-styles.ts: рядок класів, не компонент, підставляється напряму
// в className=. Кольори — наявні cabinet-токени (--cabinet-card-bg/-line),
// не нові значення.
export const ADMIN_CARD =
  "flex flex-col gap-3 rounded-[18px] border-[1.5px] border-[var(--cabinet-line)] bg-[var(--cabinet-card-bg)] px-4 py-3.5";

// Заголовок секції картки — та сама gold-риска-акцент, що .cabinet-card-title
// (card-title.tsx/globals.css) на сторінках кабінету, тут напряму класом
// (без імпорту React-компонента): замінює стару малу uppercase-сіру
// CARD_GROUP_LABEL.
export const ADMIN_CARD_TITLE = "cabinet-card-title";
