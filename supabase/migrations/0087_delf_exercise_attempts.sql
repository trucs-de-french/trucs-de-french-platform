-- ============================================================================
-- Журнал спроб DELF-вправ (/courses/[productId]/tests/[testNumber], CE —
-- перший розділ, CO/PE/PO пізніше) — append-only, один рядок на КОЖЕН
-- "Vérifier" юніта (документа в Exercice 1, усієї вправи в Exercice 2/3),
-- не на кожну окрему задачу всередині нього. "Latest attempt of each unit"
-- (задача "store DELF exercise attempts", п.1/3) рахується клієнтом/
-- серверною дією через created_at desc, тому немає жодного unique-
-- обмеження на (user_id, unit_key) — повторні спроби того самого юніта
-- просто додають нові рядки, старі лишаються незмінними (той самий
-- append-only принцип, що placement_attempts, 0068_placement_attempts.sql).
--
-- kind — ті самі значення, що delf_tests.kind (0082/0084): 'test',
-- 'examen_blanc', 'trial'.
--
-- unit_key — task_groups.id документа (Exercice 1, кожен документ —
-- окремий unit) або task_groups.id єдиної групи кластера (Exercice 2/3,
-- там рівно одна група на вправу) — той самий ідентифікатор, що
-- delf-ce-block.tsx уже використовує як "cardId"/ключ рядка на клієнті.
--
-- mode — 'training' (Entraînement) чи 'exam' (Examen blanc, майбутнє);
-- session_id — null у training, групує всі юніти ОДНОГО таймованого
-- прогону Examen (UUID, генерується клієнтом на старті прогону) — не
-- посилання на іншу таблицю (такої ще немає), лише групуючий маркер.
--
-- answers — {[task_id]: <raw answer, той самий формат, що тіло запиту
-- /api/exercises/check>} для КОЖНОЇ задачі юніта, відомої серверній дії
-- на момент запису (ще не відповідені задачі юніта просто відсутні в
-- об'єкті) — рівно стільки, скільки треба, щоб (а) на наступному
-- завантаженні сторінки відновити стан студента (restore, задача, п.3),
-- (б) перерахувати score/max_score (нижче) без довіри клієнтському числу.
--
-- score/max_score — СЕРВЕРНО пораховані дією recordDelfUnitAttempt
-- (delf-attempt-actions.ts) через gradeAnswer на кожній задачі юніта,
-- НЕ прийняті від клієнта напряму.
--
-- RLS: лише select+insert "своїх" рядків, жодної update/update-політики —
-- журнал ніколи не редагується/не видаляється самим студентом (той самий
-- принцип, що placement_attempts).
--
-- Відкат:
--   drop table public.delf_exercise_attempts;
-- ============================================================================

create table public.delf_exercise_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  kind text not null check (kind in ('test', 'examen_blanc', 'trial')),
  test_number int not null check (test_number > 0),
  section text not null check (section in ('co', 'ce', 'pe', 'po')),
  exercise_number int not null check (exercise_number > 0),
  unit_key text not null,
  mode text not null check (mode in ('training', 'exam')),
  session_id uuid,
  score numeric not null check (score >= 0),
  max_score numeric not null check (max_score >= 0),
  answers jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index delf_exercise_attempts_user_product_kind_test_idx
  on public.delf_exercise_attempts (user_id, product_id, kind, test_number);

alter table public.delf_exercise_attempts enable row level security;

create policy "delf_exercise_attempts_select_own" on public.delf_exercise_attempts for select
  using (user_id = auth.uid());

create policy "delf_exercise_attempts_insert_own" on public.delf_exercise_attempts for insert
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.delf_exercise_attempts to authenticated;
grant select, insert, update, delete on public.delf_exercise_attempts to service_role;

notify pgrst, 'reload schema';
