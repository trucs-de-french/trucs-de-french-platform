-- ============================================================================
-- Журнал "Refaire"-скидань DELF-вправ — append-only, окрема таблиця від
-- delf_exercise_attempts (0087): задача явно каже "past rows in
-- delf_exercise_attempts are never updated or deleted" — тож замість
-- позначати/видаляти старі спроби, кожен "Refaire" лише додає СЮДИ
-- маркер "усе, що записано ДО (і включно з) цього моменту для цього
-- unit_key, ігноруй при відновленні". Той самий принцип, що attempts:
-- без unique-обмеження, просто append-only.
--
-- Колонки-ідентифікатори — РІВНО ті самі, що delf_exercise_attempts
-- (user_id/product_id/kind/test_number/section/exercise_number), плюс
-- unit_key і created_at — нічого понад те, що задача попросила (без
-- mode/session_id/score/max_score/answers — ретрай не несе відповідей,
-- лише факт "скинуто о такій-то миті").
--
-- unit_key — той самий task_groups.id, що delf_exercise_attempts.unit_key
-- (документ Exercice 1 або єдина група кластера Exercice 2/3). Три місця
-- пишуть сюди (delf-ce-block.tsx/delf-attempt-actions.ts):
--   - пер-задачний "Refaire" (checkbox-grid.tsx retryToggle, Exercice 1) —
--     clearRowState скидає ВЕСЬ row.tasks одного unit_key вже й так
--     (ОДИН "Vérifier"/одна RetryPill на документ, незалежно від того,
--     скільки задач row.tasks реально містить) — цей запис просто додає
--     ПОСТІЙНІСТЬ тій самій, уже наявній гранулярності, нової межі не
--     вносить;
--   - "Refaire" спільного verify-block (RetryPill scope="exercise",
--     Exercice 2/3) — той самий clearRowState, той самий unit_key;
--   - "Refaire le test" (delf-section-tabs.tsx, увесь тест) — КОЖЕН
--     DelfCeExerciseCard сам пише свій запис на КОЖЕН із власних rows при
--     отриманні resetAllSignal, тож "усі CE unit_key цього тесту"
--     виходить природно (кожна картка знає лише свої рядки, разом вони
--     покривають усі).
--
-- RLS — РІВНО як 0087: лише select+insert "своїх" рядків, без
-- update/delete (студент ніколи не редагує/не видаляє власний журнал
-- скидань).
--
-- Безпечно запустити вдруге: create table/index — if not exists; policy —
-- drop if exists, тоді create (без IF NOT EXISTS для policy, стандартний
-- патерн цього репо); alter ... enable row level security і grant —
-- природно ідемпотентні.
--
-- Відкат:
--   drop table public.delf_exercise_resets;
-- ============================================================================

create table if not exists public.delf_exercise_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  kind text not null check (kind in ('test', 'examen_blanc', 'trial')),
  test_number int not null check (test_number > 0),
  section text not null check (section in ('co', 'ce', 'pe', 'po')),
  exercise_number int not null check (exercise_number > 0),
  unit_key text not null,
  created_at timestamptz not null default now()
);

-- Той самий (user_id, product_id, kind, test_number) префікс, що
-- delf_exercise_attempts_user_product_kind_test_idx (0087) — відновлення
-- (delf-test-tasks.tsx) читає "усі скидання цього тесту" одним запитом,
-- так само, як уже читає "усі спроби цього тесту", й рахує МАКСИМАЛЬНИЙ
-- created_at на unit_key в JS (той самий підхід, що "latest attempt of
-- each unit" уже рахує created_at desc + перше входження на unit_key).
create index if not exists delf_exercise_resets_user_product_kind_test_idx
  on public.delf_exercise_resets (user_id, product_id, kind, test_number);

alter table public.delf_exercise_resets enable row level security;

drop policy if exists "delf_exercise_resets_select_own" on public.delf_exercise_resets;
create policy "delf_exercise_resets_select_own" on public.delf_exercise_resets for select
  using (user_id = auth.uid());

drop policy if exists "delf_exercise_resets_insert_own" on public.delf_exercise_resets;
create policy "delf_exercise_resets_insert_own" on public.delf_exercise_resets for insert
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.delf_exercise_resets to authenticated;
grant select, insert, update, delete on public.delf_exercise_resets to service_role;

notify pgrst, 'reload schema';
