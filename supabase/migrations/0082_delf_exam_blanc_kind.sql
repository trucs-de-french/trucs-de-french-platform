-- ============================================================================
-- "Examens blancs" (5 окремих повних симуляцій іспиту на курс, окремо від
-- 30 нумерованих тестів) — задача потребує розрізнити ОБИДВА види,
-- оскільки номери перетинаються (examens blancs нумеруються 1-5, ті самі
-- значення, що вже зайняті звичайними тестами 1-30). Явна колонка-"вид"
-- (переважна над зсувом номерів, як і просить задача) на tasks/
-- task_groups/delf_tests — 'test' (звичайний тест) чи 'examen_blanc'.
-- Дефолт 'test' скрізь — існуючі рядки (усі звичайні тести) лишаються
-- коректними без жодного бекфілу.
--
-- Безпечно запускати повторно: add column if not exists, drop constraint/
-- policy/function if exists перед create.
--
-- Відкат:
--   drop policy if exists "delf_tests_select_student" on public.delf_tests;
--   create policy "delf_tests_select_student" on public.delf_tests for select
--     using (
--       is_published = true
--       and exists (
--         select 1 from public.enrollments e
--         where e.product_id = delf_tests.product_id
--           and e.user_id = auth.uid()
--           and e.status = 'active'
--       )
--     );
--   alter table public.delf_tests drop constraint if exists delf_tests_pkey;
--   alter table public.delf_tests add constraint delf_tests_pkey primary key (product_id, test_number);
--   alter table public.delf_tests drop column if exists kind;
--   alter table public.task_groups drop column if exists delf_kind;
--   alter table public.tasks drop column if exists delf_kind;
--   -- + create or replace function public.copy_task(...) з версії 0059_copy_task_points_visible.sql
-- ============================================================================

-- 1. tasks.delf_kind / task_groups.delf_kind -------------------------------
alter table public.tasks add column if not exists delf_kind text not null default 'test';
alter table public.tasks drop constraint if exists tasks_delf_kind_check;
alter table public.tasks add constraint tasks_delf_kind_check check (delf_kind in ('test', 'examen_blanc'));

alter table public.task_groups add column if not exists delf_kind text not null default 'test';
alter table public.task_groups drop constraint if exists task_groups_delf_kind_check;
alter table public.task_groups add constraint task_groups_delf_kind_check check (delf_kind in ('test', 'examen_blanc'));

-- 2. delf_tests.kind + унікальність (product_id, kind, test_number) --------
-- Без kind у ключі Тест №3 і Examen blanc №3 ділили б ОДИН рядок
-- delf_tests (той самий product_id+test_number) — публікація одного
-- помилково публікувала б і другий.
alter table public.delf_tests add column if not exists kind text not null default 'test';
alter table public.delf_tests drop constraint if exists delf_tests_kind_check;
alter table public.delf_tests add constraint delf_tests_kind_check check (kind in ('test', 'examen_blanc'));

alter table public.delf_tests drop constraint if exists delf_tests_pkey;
alter table public.delf_tests add constraint delf_tests_pkey primary key (product_id, kind, test_number);

-- 3. RLS ---------------------------------------------------------------
-- Існуючі політики (delf_tests_select/delf_tests_select_student —
-- 0035/0081; tasks_select/task_groups_select — 0001/0031) перевіряють лише
-- product_id + активний enrollment, kind у USING-умові не фігурує —
-- жодних текстових змін не потрібно, вид лишається додатковим фільтром у
-- самих SELECT-запитах застосунку (student/admin UI), не в RLS.

-- 4. copy_task — скоуп order_index і delf_kind ЗА ПРИЗНАЧЕННЯМ --------------
-- Фікс: delf_kind копії мусить залежати ЛИШЕ від того, КУДИ копіюємо, а не
-- від delf_kind вихідної задачі (v_task.delf_kind) — джерело й призначення
-- можуть бути різного виду (а в задачі-члена блоку власний delf_kind
-- узагалі не несе сенсу, лишається дефолтним "test" незалежно від
-- реального виду батьківської групи). Призначення — task_group_id (копія
-- йде в блок) -> delf_kind ТІЄЇ групи; інакше (сцена/матеріал/звичайний
-- DELF-тест, copy-task-destination-fields.tsx досі пропонує обрати лише
-- "DELF-тест", не examen_blanc) -> завжди 'test'.
create or replace function public.copy_task(
  p_task_id uuid,
  p_scene_id uuid default null,
  p_material_id uuid default null,
  p_delf_section text default null,
  p_delf_test_number integer default null,
  p_task_group_id uuid default null
)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_task record;
  v_new_task_id uuid;
  v_order_index integer;
  v_delf_kind text;
begin
  select * into v_task from public.tasks where id = p_task_id;
  if v_task.id is null then
    raise exception 'Завдання не знайдено';
  end if;

  if p_task_group_id is not null then
    select delf_kind into v_delf_kind from public.task_groups where id = p_task_group_id;
    if v_delf_kind is null then
      raise exception 'Блок не знайдено';
    end if;

    select coalesce(max(order_index), 0) + 1 into v_order_index
    from public.tasks
    where task_group_id = p_task_group_id;
  else
    v_delf_kind := 'test';

    select coalesce(max(order_index), 0) + 1 into v_order_index
    from public.tasks
    where product_id = v_task.product_id
      and scene_id is not distinct from p_scene_id
      and material_id is not distinct from p_material_id
      and delf_section is not distinct from p_delf_section
      and delf_test_number is not distinct from p_delf_test_number
      and delf_kind is not distinct from v_delf_kind;
  end if;

  insert into public.tasks (
    product_id, scene_id, material_id, task_group_id, type, title, order_index,
    config, image_url, audio_url, delf_section, delf_test_number, delf_kind, points_visible
  )
  values (
    v_task.product_id,
    case when p_task_group_id is null then p_scene_id else null end,
    case when p_task_group_id is null then p_material_id else null end,
    p_task_group_id,
    v_task.type,
    v_task.title || ' (копія)', v_order_index, v_task.config,
    v_task.image_url, v_task.audio_url,
    case when p_task_group_id is null then p_delf_section else null end,
    case when p_task_group_id is null then p_delf_test_number else null end,
    v_delf_kind,
    v_task.points_visible
  )
  returning id into v_new_task_id;

  if v_task.type = 'game' then
    insert into public.games (task_id, provider, embed_url, game_type)
    select v_new_task_id, provider, embed_url, game_type
    from public.games
    where task_id = v_task.id;
  end if;

  return v_new_task_id;
end;
$$;

-- duplicate_scene (0059) не торкається delf_kind — сцени не мають DELF-
-- полів узагалі (delf_section/delf_test_number/delf_kind завжди null/
-- дефолт для задач сцени), тіло функції без змін.

notify pgrst, 'reload schema';
