-- Pastas, emoji personalizado, fontes extras e idioma da nota.
-- Enquanto esta migration não é aplicada no painel do Supabase, o app usa
-- persistência local por usuário (src/lib/note-folders.ts) e continua
-- funcionando. Depois de aplicar, o cliente pode migrar para estas colunas.

create table if not exists public.note_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  emoji text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Idempotente mesmo se a tabela já existir de uma aplicação parcial.
alter table public.note_folders
  add column if not exists emoji text,
  add column if not exists sort_order integer not null default 0;

alter table public.note_folders enable row level security;

drop policy if exists "note_folders_select_own" on public.note_folders;
create policy "note_folders_select_own"
  on public.note_folders for select
  using (auth.uid() = user_id);

drop policy if exists "note_folders_insert_own" on public.note_folders;
create policy "note_folders_insert_own"
  on public.note_folders for insert
  with check (auth.uid() = user_id);

drop policy if exists "note_folders_update_own" on public.note_folders;
create policy "note_folders_update_own"
  on public.note_folders for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "note_folders_delete_own" on public.note_folders;
create policy "note_folders_delete_own"
  on public.note_folders for delete
  using (auth.uid() = user_id);

alter table public.study_materials
  add column if not exists folder_id uuid references public.note_folders (id) on delete set null,
  add column if not exists emoji text,
  add column if not exists language text,
  add column if not exists parent_material_id uuid references public.study_materials (id) on delete cascade;

create index if not exists study_materials_folder_idx
  on public.study_materials (user_id, folder_id);

create index if not exists study_materials_parent_idx
  on public.study_materials (parent_material_id);

create index if not exists note_folders_user_idx
  on public.note_folders (user_id, sort_order, created_at);
