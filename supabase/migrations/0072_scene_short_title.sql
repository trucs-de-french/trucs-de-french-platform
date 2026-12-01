-- ============================================================================
-- scenes.short_title — опціональна коротка назва сцени для плиток "Час
-- повторити" (Home кабінету, repeat-scenes-card.tsx): повна scenes.title
-- часто не вміщається в 2-рядковий тайтл плитки (clamp), короткий варіант —
-- коли вчителька задала його явно — показується замість повної назви.
-- nullable: порожнє значення (null) означає "немає короткої назви", UI сам
-- показує повну title (без жодної зміни тут поведінки для існуючих сцен).
--
-- Довжина 1..14 символів (trim) — та сама межа, що задача вимагає для
-- адмінської форми (maxLength=14, обрізання пробілів на збереженні);
-- check-constraint дублює це на рівні БД, бо збереження йде звичайним
-- supabase-js .update() під RLS, не через довірену функцію, яку можна було
-- би звірити саму.
--
-- RLS/гранти НЕ змінюються: scenes_select/scenes_write (0001_init.sql,
-- 0027_archive_products.sql) — предикати на РЯДОК (enrollment/is_teacher),
-- без переліку колонок — нова nullable-колонка автоматично читається/
-- пишеться тими самими правилами, що title/video_url тощо (той самий
-- висновок, що background_desktop_url у 0058_product_backgrounds.sql).
--
-- Відкат: alter table public.scenes drop column if exists short_title;
-- ============================================================================
alter table public.scenes add column if not exists short_title text;

alter table public.scenes
  add constraint scenes_short_title_length
  check (short_title is null or (char_length(btrim(short_title)) between 1 and 14));

comment on column public.scenes.short_title is
  'Опціональна коротка назва (<=14 символів) для плиток "Час повторити" на Home; null = показувати повну title.';

notify pgrst, 'reload schema';
