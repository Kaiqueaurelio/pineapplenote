-- Denúncias de nota (Report/DMCA), resumo rich-text e exclusão de conta.
-- Enquanto esta migration não é aplicada no painel do Supabase:
--   * denúncias ficam guardadas no aparelho de quem denunciou;
--   * o HTML do editor fica no aparelho e o texto puro segue em summary;
--   * excluir conta mostra erro honesto e orienta falar com o suporte.

-- 1) Resumo formatado do editor rich-text (o texto puro continua em summary).
alter table public.material_outputs
  add column if not exists summary_html text;

-- 2) Denúncias de notas.
create table if not exists public.note_reports (
  id uuid primary key default gen_random_uuid(),
  material_id uuid references public.study_materials (id) on delete set null,
  material_title text not null default '',
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 1 and 120),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'aberta'
    check (status in ('aberta', 'em_analise', 'resolvida')),
  created_at timestamptz not null default now()
);

create index if not exists note_reports_created_idx
  on public.note_reports (created_at desc);

alter table public.note_reports enable row level security;

-- Quem denuncia só cria a própria denúncia e vê as próprias.
drop policy if exists "note_reports_insert_own" on public.note_reports;
create policy "note_reports_insert_own"
  on public.note_reports for insert
  with check (auth.uid() = reporter_id);

drop policy if exists "note_reports_select_own_or_admin" on public.note_reports;
create policy "note_reports_select_own_or_admin"
  on public.note_reports for select
  using (
    auth.uid() = reporter_id
    or exists (
      select 1 from public.profiles
      where profiles.user_id = auth.uid() and profiles.role = 'admin'
    )
  );

-- Só admin muda status ou exclui denúncias.
drop policy if exists "note_reports_update_admin" on public.note_reports;
create policy "note_reports_update_admin"
  on public.note_reports for update
  using (
    exists (
      select 1 from public.profiles
      where profiles.user_id = auth.uid() and profiles.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.user_id = auth.uid() and profiles.role = 'admin'
    )
  );

drop policy if exists "note_reports_delete_admin" on public.note_reports;
create policy "note_reports_delete_admin"
  on public.note_reports for delete
  using (
    exists (
      select 1 from public.profiles
      where profiles.user_id = auth.uid() and profiles.role = 'admin'
    )
  );

-- 3) Exclusão da própria conta (chamada de Configurações após confirmar
--    senha + digitar EXCLUIR). Apaga os dados do usuário e o login.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  if to_regclass('public.note_folders') is not null then
    execute 'delete from public.note_folders where user_id = $1' using uid;
  end if;
  delete from public.note_reports where reporter_id = uid;
  delete from public.material_chat_messages where user_id = uid;
  delete from public.study_progress where user_id = uid;
  delete from public.material_outputs where user_id = uid;
  delete from public.study_materials where user_id = uid;
  delete from public.profiles where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
