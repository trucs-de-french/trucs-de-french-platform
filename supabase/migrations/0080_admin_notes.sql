create table public.admin_notes (
  id uuid primary key default gen_random_uuid(),
  note_group text not null check (note_group in ('video', 'subtitles', 'image_prompts', 'other')),
  kind text not null default 'note' check (kind in ('note', 'prompt')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 20000),
  warning text check (warning is null or char_length(warning) <= 500),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index admin_notes_group_order_idx on public.admin_notes (note_group, sort_order, created_at);
alter table public.admin_notes enable row level security;
create policy admin_notes_teacher_all on public.admin_notes for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
revoke all on public.admin_notes from anon;
grant select, insert, update, delete on public.admin_notes to authenticated;
