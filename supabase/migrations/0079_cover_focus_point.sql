-- ============================================================================
-- products.cover_focus_x / cover_focus_y — точка кадрування обкладинки
-- курсу (object-position, object-cover), той самий принцип, що
-- scenes.thumbnail_focus_x/y (0075_scene_thumbnail_position.sql), лише
-- тут NOT NULL з дефолтом 50 (центр), а не nullable: обкладинка в
-- адмінці завжди показує маркер фокусу, навіть якщо вчителька ще
-- ніколи не клікала (0075 розрізняло "ніколи не клікала" від "клікнула
-- в центр" через null — тут цього розрізнення не потрібно, задача
-- прямо просить default 50, not null).
--
-- numeric(5,2) — два знаки після коми (округлення до 0.1 на збереженні,
-- адмінська форма, крок 1 цієї задачі), а не smallint (0075): задача
-- прямо просить нецілу точність (1 знак після коми на UI), numeric(5,2)
-- лишає запас і для майбутнього точнішого кроку без нової міграції.
--
-- ADD COLUMN IF NOT EXISTS + окремі ADD CONSTRAINT у DO-блоках з
-- перевіркою pg_constraint — повторний запуск цього файлу НЕ падає
-- (на відміну від 0078/0075, де inline/голий ADD CONSTRAINT не мав
-- такого захисту) — задача прямо просить ідемпотентність.
--
-- Без змін даних, без змін RLS/грантів (products_select/products_write,
-- 0001_init.sql — предикати на РЯДОК, нова NOT NULL колонка з дефолтом
-- не змінює видимість жодного існуючого рядка).
--
-- Відкат:
--   alter table public.products
--     drop column if exists cover_focus_x,
--     drop column if exists cover_focus_y;
-- ============================================================================

alter table public.products add column if not exists cover_focus_x numeric(5,2) not null default 50;
alter table public.products add column if not exists cover_focus_y numeric(5,2) not null default 50;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'products_cover_focus_x_range'
  ) then
    alter table public.products
      add constraint products_cover_focus_x_range
      check (cover_focus_x between 0 and 100);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'products_cover_focus_y_range'
  ) then
    alter table public.products
      add constraint products_cover_focus_y_range
      check (cover_focus_y between 0 and 100);
  end if;
end $$;

comment on column public.products.cover_focus_x is
  'Точка кадрування обкладинки курсу, X у відсотках (0-100, крок 0.1); дефолт 50 = центр.';
comment on column public.products.cover_focus_y is
  'Точка кадрування обкладинки курсу, Y у відсотках (0-100, крок 0.1); дефолт 50 = центр.';

notify pgrst, 'reload schema';
