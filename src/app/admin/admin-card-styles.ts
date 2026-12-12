// Спільний вигляд картки-секції форми курсу (admin/courses/[id]/page.tsx,
// level-ui-lang-fields.tsx, film-metadata-fields.tsx) — білий фон, золота
// рамка 1.5px, radius 18px, той самий принцип, що button-styles.ts/
// typography-styles.ts: рядок класів, не компонент, підставляється напряму
// в className=. Кольори — --admin-* токени (.admin-scope, globals.css),
// НЕ --cabinet-* (ті існують лише під .cabinet/.scene-cabinet-surface —
// жодної з /admin/** сторінок, задача-фікс "undefined --cabinet-* tokens
// on /admin").
export const ADMIN_CARD =
  "flex flex-col gap-3 rounded-[18px] border-[1.5px] border-[var(--admin-line)] bg-[var(--admin-card-bg)] px-4 py-3.5";

// Заголовок секції картки — та сама gold-риска-акцент, що .cabinet-card-title
// (card-title.tsx/globals.css) на сторінках кабінету, окремий клас
// .admin-card-title (globals.css) — читає --admin-ink/--admin-line/
// --admin-gold, не --cabinet-*, з тієї самої причини, що ADMIN_CARD вище.
export const ADMIN_CARD_TITLE = "admin-card-title";
