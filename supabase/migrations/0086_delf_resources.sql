-- ============================================================================
-- Спільна бібліотека матеріалів DELF ("Матеріали" tab) — три таблиці
-- (блок -> секції -> файли) + приватний Storage bucket 'delf-resources'.
-- ЛИШЕ БД/RLS/Storage-політики в цій міграції — жодного UI/route/server
-- action (окремі задачі).
--
-- public.materials (0001_init.sql) — ІНША, неспоріднена таблиця (матеріали
-- фільмів, прив'язані до product_id/scene_id); ця міграція її не чіпає і
-- свідомо не перевикористовує назву.
--
-- Ієрархія: delf_resource_blocks (картка типу "Загальні поради", "Зразки
-- творів" — порядок/іконка/публікація) -> delf_resource_sections
-- (підрозділ усередині блоку, опційний рівень групування) ->
-- delf_resource_files (сам PDF: назва, навичка/рівні, шлях у Storage).
-- section_id у файлі nullable — файл може лежати прямо в блоці без
-- підсекції.
--
-- unique (block_id, id) на delf_resource_sections — не окремий бізнес-
-- інваріант, а ЛИШЕ щоб delf_resource_files міг оголосити композитний
-- foreign key (block_id, section_id) на (block_id, id) і тим самим
-- гарантувати на рівні БД, що файл не може вказати секцію з ІНШОГО блоку.
--
-- has_delf_resource_access(p_levels): той самий принцип, що is_teacher()
-- (SECURITY DEFINER, щоб уникнути рекурсії через RLS на enrollments/
-- products при виклику з політики), читає products.level (ОДИНИЧНИЙ DELF-
-- рівень, 0018_delf_tracks.sql) — НЕ products.levels (множинний список
-- для всіх типів продуктів, 0060), бо ресурс прив'язаний до того самого
-- рівня, що й сам DELF-курс, яким студент володіє через enrollment.
-- Порожній p_levels (cardinality = 0) означає "ресурс для всіх рівнів" —
-- доступ дає будь-який активний delf-enrollment незалежно від рівня.
--
-- Storage: приватний bucket, шлях завжди {block_id}/{file_id}.pdf
-- (згенеровані ідентифікатори, НІКОЛИ оригінальна назва файлу — та йде
-- окремо в delf_resource_files.file_name лише для підпису завантаження).
-- SELECT-політика на storage.objects звіряє storage.objects.name з
-- delf_resource_files.storage_path, тож доступ до файлу в Storage завжди
-- йде через ті самі is_published/has_delf_resource_access правила, що й
-- видимість рядка в таблиці.
--
-- Гранти: нові таблиці в public з 30 жовтня не отримують доступ до Data
-- API автоматично (CLAUDE.md "Робота з базою даних") — явний
-- revoke/grant на authenticated і service_role для кожної таблиці нижче.
--
-- Безпечно запускати повторно: create table if not exists, drop policy if
-- exists перед create policy, on conflict do nothing для bucket-рядка.
--
-- Відкат:
--   drop policy if exists "delf_resources_storage_teacher_all" on storage.objects;
--   drop policy if exists "delf_resources_storage_select" on storage.objects;
--   delete from storage.buckets where id = 'delf-resources';
--   drop policy if exists "delf_resource_files_teacher_all" on public.delf_resource_files;
--   drop policy if exists "delf_resource_files_select" on public.delf_resource_files;
--   drop policy if exists "delf_resource_sections_teacher_all" on public.delf_resource_sections;
--   drop policy if exists "delf_resource_sections_select" on public.delf_resource_sections;
--   drop policy if exists "delf_resource_blocks_teacher_all" on public.delf_resource_blocks;
--   drop policy if exists "delf_resource_blocks_select" on public.delf_resource_blocks;
--   drop function if exists public.has_delf_resource_access(text[]);
--   drop table if exists public.delf_resource_files;
--   drop table if exists public.delf_resource_sections;
--   drop table if exists public.delf_resource_blocks;
--   drop function if exists public.delf_resource_touch_updated_at();
-- ============================================================================

-- 1. updated_at trigger function ---------------------------------------------
-- У репозиторії немає спільної trigger-функції під updated_at (перевірено
-- grep-ом по supabase/migrations) — створюємо свою, лише для цих трьох
-- таблиць.
create or replace function public.delf_resource_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. delf_resource_blocks -----------------------------------------------------
create table if not exists public.delf_resource_blocks (
  id uuid primary key default gen_random_uuid(),
  title_uk text not null,
  title_fr text,
  title_en text,
  description_uk text,
  description_fr text,
  description_en text,
  icon text not null default 'compass'
    constraint delf_resource_blocks_icon_check
    check (icon in ('compass', 'books', 'bulb', 'message-circle', 'pencil', 'link', 'file-text', 'headphones', 'microphone')),
  position integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists delf_resource_blocks_position_idx
  on public.delf_resource_blocks (position);

drop trigger if exists delf_resource_blocks_touch_updated_at on public.delf_resource_blocks;
create trigger delf_resource_blocks_touch_updated_at
  before update on public.delf_resource_blocks
  for each row execute procedure public.delf_resource_touch_updated_at();

-- 3. delf_resource_sections ----------------------------------------------------
create table if not exists public.delf_resource_sections (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.delf_resource_blocks (id) on delete cascade,
  title_uk text not null,
  title_fr text,
  title_en text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- щоб delf_resource_files могла оголосити композитний FK (block_id,
  -- section_id) -> (block_id, id) і гарантувати, що секція належить
  -- тому самому блоку, що й файл.
  constraint delf_resource_sections_block_id_unique unique (block_id, id)
);

create index if not exists delf_resource_sections_block_position_idx
  on public.delf_resource_sections (block_id, position);

drop trigger if exists delf_resource_sections_touch_updated_at on public.delf_resource_sections;
create trigger delf_resource_sections_touch_updated_at
  before update on public.delf_resource_sections
  for each row execute procedure public.delf_resource_touch_updated_at();

-- 4. delf_resource_files -------------------------------------------------------
create table if not exists public.delf_resource_files (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.delf_resource_blocks (id) on delete cascade,
  section_id uuid,
  title_uk text not null,
  title_fr text,
  title_en text,
  skill text
    constraint delf_resource_files_skill_check check (skill in ('CO', 'CE', 'PE', 'PO')),
  -- порожній масив = "для всіх рівнів"; значення мають бути з CEFR-набору
  -- DELF-курсів (не C1/C2 — ця бібліотека обслуговує лише A1-B2).
  levels text[] not null default '{}'::text[]
    constraint delf_resource_files_levels_check check (levels <@ array['A1', 'A2', 'B1', 'B2']::text[]),
  storage_path text not null unique,
  file_name text not null,
  size_bytes bigint not null check (size_bytes > 0),
  page_count integer,
  position integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- composite FK: якщо section_id заданий, він має належати ТОМУ Ж
  -- block_id, що й файл. on delete set null на самій колонці section_id
  -- (а не каскадне видалення файлу) — видалення секції прибирає
  -- прив'язку, файл лишається в блоці "без підсекції".
  constraint delf_resource_files_section_fk
    foreign key (block_id, section_id)
    references public.delf_resource_sections (block_id, id)
    on delete set null (section_id)
);

create index if not exists delf_resource_files_block_position_idx
  on public.delf_resource_files (block_id, position);
create index if not exists delf_resource_files_section_idx
  on public.delf_resource_files (section_id);
create index if not exists delf_resource_files_levels_gin_idx
  on public.delf_resource_files using gin (levels);

drop trigger if exists delf_resource_files_touch_updated_at on public.delf_resource_files;
create trigger delf_resource_files_touch_updated_at
  before update on public.delf_resource_files
  for each row execute procedure public.delf_resource_touch_updated_at();

-- 5. has_delf_resource_access(p_levels) ----------------------------------------
create or replace function public.has_delf_resource_access(p_levels text[])
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select
    public.is_teacher()
    or exists (
      select 1
      from public.enrollments e
      join public.products p on p.id = e.product_id
      where e.user_id = auth.uid()
        and e.status = 'active'
        and p.type = 'delf'
        and p.archived_at is null
        and (
          cardinality(p_levels) = 0
          or p.level = any (p_levels)
        )
    );
$$;

revoke all on function public.has_delf_resource_access(text[]) from public;
grant execute on function public.has_delf_resource_access(text[]) to authenticated;

-- 6. RLS ------------------------------------------------------------------------
alter table public.delf_resource_blocks enable row level security;
alter table public.delf_resource_sections enable row level security;
alter table public.delf_resource_files enable row level security;

drop policy if exists "delf_resource_blocks_teacher_all" on public.delf_resource_blocks;
create policy "delf_resource_blocks_teacher_all" on public.delf_resource_blocks
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

-- Студент бачить опублікований блок, якщо має хоча б один активний
-- delf-enrollment (незалежно від рівня цього конкретного enrollment —
-- рівневе звуження відбувається нижче, на рівні файлів/секцій).
drop policy if exists "delf_resource_blocks_select" on public.delf_resource_blocks;
create policy "delf_resource_blocks_select" on public.delf_resource_blocks
  for select to authenticated
  using (is_published = true and public.has_delf_resource_access('{}'::text[]));

drop policy if exists "delf_resource_sections_teacher_all" on public.delf_resource_sections;
create policy "delf_resource_sections_teacher_all" on public.delf_resource_sections
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

drop policy if exists "delf_resource_sections_select" on public.delf_resource_sections;
create policy "delf_resource_sections_select" on public.delf_resource_sections
  for select to authenticated
  using (
    exists (
      select 1 from public.delf_resource_blocks b
      where b.id = delf_resource_sections.block_id
        and b.is_published = true
        and public.has_delf_resource_access('{}'::text[])
    )
  );

drop policy if exists "delf_resource_files_teacher_all" on public.delf_resource_files;
create policy "delf_resource_files_teacher_all" on public.delf_resource_files
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

drop policy if exists "delf_resource_files_select" on public.delf_resource_files;
create policy "delf_resource_files_select" on public.delf_resource_files
  for select to authenticated
  using (
    is_published = true
    and exists (
      select 1 from public.delf_resource_blocks b
      where b.id = delf_resource_files.block_id
        and b.is_published = true
    )
    and public.has_delf_resource_access(levels)
  );

-- 7. Гранти на Data API (CLAUDE.md: нові таблиці в public з 30.10 не
-- отримують доступ автоматично) -------------------------------------------
revoke all on public.delf_resource_blocks from anon;
revoke all on public.delf_resource_sections from anon;
revoke all on public.delf_resource_files from anon;

grant select, insert, update, delete on public.delf_resource_blocks to authenticated;
grant select, insert, update, delete on public.delf_resource_sections to authenticated;
grant select, insert, update, delete on public.delf_resource_files to authenticated;

grant select, insert, update, delete on public.delf_resource_blocks to service_role;
grant select, insert, update, delete on public.delf_resource_sections to service_role;
grant select, insert, update, delete on public.delf_resource_files to service_role;

-- 8. Storage bucket 'delf-resources' --------------------------------------------
-- Приватний (public = false) — на відміну від avatars/task-audio, PDF тут
-- доступні лише студентам з відповідним enrollment/рівнем, не будь-кому
-- за прямим URL. Шлях об'єкта: {block_id}/{file_id}.pdf — завжди
-- згенеровані UUID, ніколи оригінальна назва файлу (вона лише в
-- delf_resource_files.file_name, для підпису завантаження на клієнті).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('delf-resources', 'delf-resources', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;

drop policy if exists "delf_resources_storage_teacher_all" on storage.objects;
create policy "delf_resources_storage_teacher_all" on storage.objects
  for all to authenticated
  using (bucket_id = 'delf-resources' and public.is_teacher())
  with check (bucket_id = 'delf-resources' and public.is_teacher());

drop policy if exists "delf_resources_storage_select" on storage.objects;
create policy "delf_resources_storage_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'delf-resources'
    and exists (
      select 1
      from public.delf_resource_files f
      join public.delf_resource_blocks b on b.id = f.block_id
      where f.storage_path = storage.objects.name
        and f.is_published = true
        and b.is_published = true
        and public.has_delf_resource_access(f.levels)
    )
  );

notify pgrst, 'reload schema';

-- ============================================================================
-- Верифікація (read-only, виконати окремо ПІСЛЯ застосування цієї міграції):
--
-- select table_name from information_schema.tables
--   where table_schema = 'public'
--     and table_name in ('delf_resource_blocks', 'delf_resource_sections', 'delf_resource_files');
--
-- select * from pg_policies
--   where schemaname = 'public'
--     and tablename in ('delf_resource_blocks', 'delf_resource_sections', 'delf_resource_files');
--
-- select * from storage.buckets where id = 'delf-resources';
--
-- select policyname from pg_policies
--   where schemaname = 'storage' and tablename = 'objects' and policyname like 'delf_resources_storage_%';
--
-- select proname, prosecdef from pg_proc where proname = 'has_delf_resource_access';
-- ============================================================================
