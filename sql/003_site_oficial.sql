-- Agenda INVB — marcação "aparece no site oficial" (substitui o X da coluna F da planilha antiga).
-- Rode este arquivo inteiro uma vez no SQL Editor do Supabase. Pode rodar de novo sem problema.

-- 1) Coluna nova: só as programações marcadas aparecem em invbotafogo.com.br.
alter table public.agenda_eventos add column if not exists site_oficial boolean not null default false;

create index if not exists agenda_eventos_site_oficial_idx
  on public.agenda_eventos (data) where site_oficial;

-- 2) Reimportar a planilha não apaga as marcações: quem tinha a mesma data, programação,
--    horário e rótulo continua marcado.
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

  create temporary table marcados on commit drop as
    select data, coalesce(programacao, '') as programacao, coalesce(horario, '') as horario,
           coalesce(descricao, '') as descricao
      from public.agenda_eventos
     where site_oficial and data >= make_date(p_ano, 1, 1) and data < make_date(p_ano + 1, 1, 1);

  delete from public.agenda_eventos
   where data >= make_date(p_ano, 1, 1) and data < make_date(p_ano + 1, 1, 1);

  insert into public.agenda_eventos (data, ordem, programacao, horario, descricao, observacao, site_oficial)
  select (e ->> 'data')::date,
         coalesce((e ->> 'ordem')::int, 0),
         nullif(trim(e ->> 'programacao'), ''),
         nullif(trim(e ->> 'horario'), ''),
         nullif(trim(e ->> 'descricao'), ''),
         nullif(trim(e ->> 'observacao'), ''),
         coalesce((e ->> 'site_oficial')::boolean, false)
    from jsonb_array_elements(p_eventos) e;
  get diagnostics n = row_count;

  update public.agenda_eventos a
     set site_oficial = true
    from marcados m
   where a.data = m.data
     and coalesce(a.programacao, '') = m.programacao
     and coalesce(a.horario, '') = m.horario
     and coalesce(a.descricao, '') = m.descricao;

  return n;
end;
$$;

revoke execute on function public.agenda_substituir_ano(int, jsonb) from anon, public;
grant execute on function public.agenda_substituir_ano(int, jsonb) to authenticated;

-- Conferência: deve listar a coluna site_oficial (boolean, padrão false).
select column_name, data_type, column_default from information_schema.columns
 where table_schema = 'public' and table_name = 'agenda_eventos' and column_name = 'site_oficial';
