-- ============================================================================
-- Безкоштовний пробний тест DELF (один на продукт, за посиланням /try/*,
-- доступний будь-якому ЗАРЕЄСТРОВАНОМУ користувачу БЕЗ enrollment) — третій
-- "вид" поряд із 'test' і 'examen_blanc' (0082_delf_exam_blanc_kind.sql):
-- delf_kind/kind='trial'. Дефолт лишається 'test' — існуючі рядки без змін.
--
-- Доступ: authenticated-користувач БЕЗ enrollment отримує SELECT лише на
-- delf_tests/task_groups/tasks/games ОДНОГО опублікованого trial-тесту
-- ОПУБЛІКОВАНОГО, НЕ заархівованого продукту — нічого понад це, нічого для
-- anon. Існуючі *_select-політики (enrollment-based) НЕ змінюються — нові
-- політики лише ДОДАЮТЬ ще один дозволений випадок (permissive-політики на
-- одній таблиці комбінуються через OR, той самий принцип, що 0081).
--
-- Член блоку (tasks.task_group_id не null) не несе власного delf_kind/
-- delf_test_number (завжди дефолт) — його "trial"-належність визначається
-- ЛИШЕ через батьківську task_groups, звідси coalesce(tg.*, tasks.*) нижче.
--
-- Безпечно запускати повторно: add column/constraint — drop if exists перед
-- create; create unique index if not exists; drop policy if exists перед
-- create policy.
--
-- Відкат:
--   drop policy if exists "delf_tests_select_trial" on public.delf_tests;
--   drop policy if exists "task_groups_select_trial" on public.task_groups;
--   drop policy if exists "tasks_select_trial" on public.tasks;
--   drop policy if exists "games_select_trial" on public.games;
--   drop index if exists public.delf_tests_one_trial_per_product;
--   alter table public.delf_tests drop constraint if exists delf_tests_kind_check;
--   alter table public.delf_tests add constraint delf_tests_kind_check check (kind in ('test', 'examen_blanc'));
--   alter table public.task_groups drop constraint if exists task_groups_delf_kind_check;
--   alter table public.task_groups add constraint task_groups_delf_kind_check check (delf_kind in ('test', 'examen_blanc'));
--   alter table public.tasks drop constraint if exists tasks_delf_kind_check;
--   alter table public.tasks add constraint tasks_delf_kind_check check (delf_kind in ('test', 'examen_blanc'));
-- ============================================================================

-- 1. CHECK-обмеження — додаємо 'trial' до дозволених значень -----------------
alter table public.tasks drop constraint if exists tasks_delf_kind_check;
alter table public.tasks add constraint tasks_delf_kind_check check (delf_kind in ('test', 'examen_blanc', 'trial'));

alter table public.task_groups drop constraint if exists task_groups_delf_kind_check;
alter table public.task_groups add constraint task_groups_delf_kind_check check (delf_kind in ('test', 'examen_blanc', 'trial'));

alter table public.delf_tests drop constraint if exists delf_tests_kind_check;
alter table public.delf_tests add constraint delf_tests_kind_check check (kind in ('test', 'examen_blanc', 'trial'));

-- 2. Один trial-рядок на продукт ---------------------------------------------
-- test_number у себе лишається довільним (1, за задачею), але подвійний
-- trial-тест на один продукт — завжди помилка адміна, не задум.
create unique index if not exists delf_tests_one_trial_per_product
  on public.delf_tests (product_id)
  where kind = 'trial';

-- 3. RLS: доступ authenticated-користувача БЕЗ enrollment до trial-тесту ------
-- Обов'язково "to authenticated" (на відміну від старих політик, що
-- неявно відсікають anon через auth.uid() у власних умовах) — ці нові
-- умови auth.uid() узагалі не використовують, тож без явного "to
-- authenticated" policy діяла б і на anon.

drop policy if exists "delf_tests_select_trial" on public.delf_tests;
create policy "delf_tests_select_trial" on public.delf_tests for select
  to authenticated
  using (
    kind = 'trial'
    and is_published = true
    and exists (
      select 1 from public.products p
      where p.id = delf_tests.product_id
        and p.is_published = true
        and p.archived_at is null
    )
  );

drop policy if exists "task_groups_select_trial" on public.task_groups;
create policy "task_groups_select_trial" on public.task_groups for select
  to authenticated
  using (
    delf_kind = 'trial'
    and exists (
      select 1
      from public.delf_tests dt
      join public.products p on p.id = dt.product_id
      where dt.product_id = task_groups.product_id
        and dt.test_number = task_groups.delf_test_number
        and dt.kind = 'trial'
        and dt.is_published = true
        and p.is_published = true
        and p.archived_at is null
    )
  );

drop policy if exists "tasks_select_trial" on public.tasks;
create policy "tasks_select_trial" on public.tasks for select
  to authenticated
  using (
    exists (
      select 1
      from public.delf_tests dt
      join public.products p on p.id = dt.product_id
      left join public.task_groups tg on tg.id = tasks.task_group_id
      where dt.product_id = coalesce(tg.product_id, tasks.product_id)
        and dt.test_number = coalesce(tg.delf_test_number, tasks.delf_test_number)
        and dt.kind = 'trial'
        and dt.is_published = true
        and coalesce(tg.delf_kind, tasks.delf_kind) = 'trial'
        and p.is_published = true
        and p.archived_at is null
    )
  );

drop policy if exists "games_select_trial" on public.games;
create policy "games_select_trial" on public.games for select
  to authenticated
  using (
    exists (
      select 1
      from public.tasks t
      left join public.task_groups tg on tg.id = t.task_group_id
      join public.delf_tests dt
        on dt.product_id = coalesce(tg.product_id, t.product_id)
        and dt.test_number = coalesce(tg.delf_test_number, t.delf_test_number)
        and dt.kind = 'trial'
      join public.products p on p.id = dt.product_id
      where t.id = games.task_id
        and coalesce(tg.delf_kind, t.delf_kind) = 'trial'
        and dt.is_published = true
        and p.is_published = true
        and p.archived_at is null
    )
  );

notify pgrst, 'reload schema';
