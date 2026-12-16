-- ============================================================================
-- Розширення materials.category трьома новими значеннями DELF-матеріалів
-- (0022_materials_category.sql мав лише 'delf_guide'/'general_tip') —
-- задача "restyle admin course page, split materials into five sections":
-- lifehack ("Лайфхаки"), phrases ("Корисні фрази"), sample ("Зразки з
-- коментарями"). Лише розширення CHECK, без перейменування наявних
-- значень у БД — 'general_tip' лишається тим самим рядком, нова мітка
-- "Граматичні підказки" лише в UI (admin-формі/студентській сторінці), не
-- в даних.
--
-- Безпечно запускати повторно: drop constraint if exists перед create.
--
-- Відкат:
--   alter table public.materials drop constraint if exists materials_category_check;
--   alter table public.materials add constraint materials_category_check
--     check (category in ('delf_guide', 'general_tip'));
-- ============================================================================

alter table public.materials drop constraint if exists materials_category_check;
alter table public.materials add constraint materials_category_check
  check (category in ('delf_guide', 'general_tip', 'lifehack', 'phrases', 'sample'));
