-- Agenda INVB — rode este arquivo inteiro uma vez no SQL Editor do Supabase
-- (o mesmo projeto do Controle de Metas). Pode rodar de novo sem problema.
-- Usa a tabela public.admins e a função public.eh_admin() que já existem lá.

create table if not exists public.agenda_eventos (
  id bigint generated always as identity primary key,
  data date not null,
  ordem int not null default 0,
  programacao text,
  horario text,
  descricao text,
  atualizado_em timestamptz not null default now(),
  constraint agenda_eventos_tem_texto check (
    nullif(trim(programacao), '') is not null or nullif(trim(descricao), '') is not null
  )
);

create index if not exists agenda_eventos_data_idx on public.agenda_eventos (data, ordem);

alter table public.agenda_eventos enable row level security;

-- Todo mundo lê (a página é pública); só admin grava.
drop policy if exists agenda_leitura on public.agenda_eventos;
create policy agenda_leitura on public.agenda_eventos
  for select to anon, authenticated using (true);

drop policy if exists agenda_escrita on public.agenda_eventos;
create policy agenda_escrita on public.agenda_eventos
  for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

grant select on public.agenda_eventos to anon, authenticated;
grant insert, update, delete on public.agenda_eventos to authenticated;

-- Troca a agenda de um ano inteiro de uma vez (importação da planilha).
-- Se algo falhar, nada muda: a função roda numa transação só.
create or replace function public.agenda_substituir_ano(p_ano int, p_eventos jsonb)
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  n int;
begin
  if not public.eh_admin() then
    raise exception 'Apenas administradores podem importar a agenda.' using errcode = '42501';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_eventos) e
    where extract(year from (e ->> 'data')::date) <> p_ano
  ) then
    raise exception 'Há eventos fora do ano %.', p_ano;
  end if;

  delete from public.agenda_eventos
   where data >= make_date(p_ano, 1, 1) and data < make_date(p_ano + 1, 1, 1);

  insert into public.agenda_eventos (data, ordem, programacao, horario, descricao)
  select (e ->> 'data')::date,
         coalesce((e ->> 'ordem')::int, 0),
         nullif(trim(e ->> 'programacao'), ''),
         nullif(trim(e ->> 'horario'), ''),
         nullif(trim(e ->> 'descricao'), '')
    from jsonb_array_elements(p_eventos) e;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.agenda_substituir_ano(int, jsonb) from anon, public;
grant execute on function public.agenda_substituir_ano(int, jsonb) to authenticated;
