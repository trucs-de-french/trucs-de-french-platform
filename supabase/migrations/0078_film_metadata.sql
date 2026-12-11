-- ============================================================================
-- Метадані фільму для редизайну сторінки /cabinet/library/[productId] —
-- аудитенсі, спецтеги, жанри, рік випуску, синопсис трьома мовами.
-- УЖЕ ЗАСТОСОВАНО вручну власницею в Supabase SQL Editor — цей файл лише
-- документує схему в репозиторії (той самий порядок дій, що інші
-- міграції цього проєкту: власниця застосовує SQL сама, файл іде в git
-- окремим кроком).
--
-- audience — фіксований список (3 значення), special_tags/genres — БЕЗ
-- check-обмеження в БД (задача явно дає лише цей SQL, без CHECK для цих
-- двох колонок): валідація фіксованого списку спецтегів/жанрів — на
-- сервері (admin/courses/actions.ts), не тут.
--
-- Відкат:
--   alter table public.products
--     drop column audience,
--     drop column special_tags,
--     drop column genres,
--     drop column release_year,
--     drop column synopsis_uk,
--     drop column synopsis_fr,
--     drop column synopsis_en;
-- ============================================================================

alter table public.products
  add column if not exists audience text[] not null default '{}'::text[]
    constraint products_audience_check check (audience <@ array['children','teens','adults']::text[]),
  add column if not exists special_tags text[] not null default '{}'::text[],
  add column if not exists genres text[] not null default '{}'::text[],
  add column if not exists release_year integer
    constraint products_release_year_check check (release_year is null or release_year between 1888 and 2100),
  add column if not exists synopsis_uk text
    constraint products_synopsis_uk_check check (char_length(synopsis_uk) <= 2000),
  add column if not exists synopsis_fr text
    constraint products_synopsis_fr_check check (char_length(synopsis_fr) <= 2000),
  add column if not exists synopsis_en text
    constraint products_synopsis_en_check check (char_length(synopsis_en) <= 2000);

notify pgrst, 'reload schema';
