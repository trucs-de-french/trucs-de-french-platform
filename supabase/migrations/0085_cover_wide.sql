-- ============================================================================
-- products.cover_wide_url / cover_wide_focus_x / cover_wide_focus_y —
-- ДРУГА, опційна "широка" (2.5:1) обкладинка курсу, задача "add an
-- optional second, wide course cover next to the existing one". Той самий
-- принцип, що cover_image_url/cover_focus_x/y (0079_cover_focus_point.sql):
-- url nullable (курс не зобов'язаний мати широку обкладинку взагалі —
-- студентські місця падають назад на основну cover_image_url, коли ця
-- колонка null), фокус-колонки NOT NULL з дефолтом 50 (центр), той самий
-- numeric(5,2) 0..100.
--
-- ADD COLUMN IF NOT EXISTS + окремі ADD CONSTRAINT у DO-блоках з
-- перевіркою pg_constraint — повторний запуск цього файлу НЕ падає, той
-- самий принцип ідемпотентності, що 0079.
--
-- Існуючі cover_image_url/cover_focus_x/y НЕ чіпаються цією міграцією.
--
-- Без змін RLS/грантів (products_select/products_write, 0001_init.sql —
-- предикати на РЯДОК, нові nullable/NOT-NULL-з-дефолтом колонки не
-- змінюють видимість жодного існуючого рядка).
--
-- Відкат:
--   alter table public.products
--     drop column if exists cover_wide_url,
--     drop column if exists cover_wide_focus_x,
--     drop column if exists cover_wide_focus_y;
-- ============================================================================

alter table public.products add column if not exists cover_wide_url text;
alter table public.products add column if not exists cover_wide_focus_x numeric(5,2) not null default 50;
alter table public.products add column if not exists cover_wide_focus_y numeric(5,2) not null default 50;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'products_cover_wide_focus_x_range'
  ) then
    alter table public.products
      add constraint products_cover_wide_focus_x_range
      check (cover_wide_focus_x between 0 and 100);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'products_cover_wide_focus_y_range'
  ) then
    alter table public.products
      add constraint products_cover_wide_focus_y_range
      check (cover_wide_focus_y between 0 and 100);
  end if;
end $$;

comment on column public.products.cover_wide_url is
  'Опційна широка (2.5:1) обкладинка курсу; якщо null — студентські місця використовують cover_image_url.';
comment on column public.products.cover_wide_focus_x is
  'Точка кадрування широкої обкладинки, X у відсотках (0-100, крок 0.1); дефолт 50 = центр.';
comment on column public.products.cover_wide_focus_y is
  'Точка кадрування широкої обкладинки, Y у відсотках (0-100, крок 0.1); дефолт 50 = центр.';

notify pgrst, 'reload schema';
