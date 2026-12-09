-- Agenda INVB — observações com rótulo e explicação separados.
-- Rode este arquivo inteiro uma vez no SQL Editor do Supabase. Pode rodar de novo sem problema.

-- 1) Coluna nova para a explicação (texto em cinza abaixo do rótulo).
alter table public.agenda_eventos add column if not exists observacao text;

-- 2) Importação da planilha passa a gravar a explicação.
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

  insert into public.agenda_eventos (data, ordem, programacao, horario, descricao, observacao)
  select (e ->> 'data')::date,
         coalesce((e ->> 'ordem')::int, 0),
         nullif(trim(e ->> 'programacao'), ''),
         nullif(trim(e ->> 'horario'), ''),
         nullif(trim(e ->> 'descricao'), ''),
         nullif(trim(e ->> 'observacao'), '')
    from jsonb_array_elements(p_eventos) e;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.agenda_substituir_ano(int, jsonb) from anon, public;
grant execute on function public.agenda_substituir_ano(int, jsonb) to authenticated;

-- 3) Corrige os textos já gravados: caixa alta da planilha → rótulo com maiúsculas normais
--    e, quando houver, explicação separada. Só mexe em linhas ainda em caixa alta.
update public.agenda_eventos a
   set descricao = m.rotulo, observacao = coalesce(a.observacao, m.explicacao), atualizado_em = now()
  from (values
  ('ALMOÇO COM A FAMÍLIA NOVA VIDA', 'Almoço com a Família Nova Vida', null),
  ('APRESENTAÇÃO - DIA DAS CRIANÇAS (NOITE)', 'Apresentação - Dia das Crianças (noite)', null),
  ('APRESENTAÇÃO - DIA DAS MÃES (NOITE)', 'Apresentação - Dia das Mães (noite)', null),
  ('APRESENTAÇÃO - DIA DOS PAIS (MANHÃ)', 'Apresentação - Dia dos Pais (manhã)', null),
  ('APRESENTAÇÃO - NATAL (MANHÃ)', 'Apresentação - Natal (manhã)', null),
  ('APRESENTAÇÃO - PÁSCOA (MANHÃ)', 'Apresentação - Páscoa (manhã)', null),
  ('CARNAVAL', 'Carnaval', null),
  ('CEIA DO SENHOR', 'Ceia do Senhor', null),
  ('CEIA DO SENHOR / INÍCIO ENSAIO - DIA DOS PAIS', 'Ceia do Senhor', 'Início do ensaio do Dia dos Pais'),
  ('CEIA DO SENHOR / NÃO HAVERÁ EBD, CLASSE DE NOVOS CONVERTIDOS E CULTO À NOITE', 'Ceia do Senhor', 'Não haverá EBD, classe de novos convertidos e culto à noite'),
  ('CEIA DO SENHOR / ÍNICIO ENSAIO DIA DAS CRIANÇAS', 'Ceia do Senhor', 'Início do ensaio do Dia das Crianças'),
  ('CONFRATERNIZAÇÃO APÓS A MINI-VIGÍLIA', 'Confraternização após a Mini-Vigília', null),
  ('CULTO DE ORAÇÃO', 'Culto de Oração', null),
  ('CULTO EXCEPCIONAL, ÀS 19H30. NÃO HAVERÁ CULTO DE ORAÇÃO PELA MANHÃ.', 'Horário excepcional', 'Não haverá culto de oração pela manhã'),
  ('DIA DA BÍBLIA', 'Dia da Bíblia', null),
  ('DIA DA REFORMA PROTESTANTE', 'Dia da Reforma Protestante', null),
  ('DIA DO PASTOR', 'Dia do Pastor', null),
  ('DIA DOS NAMORADOS', 'Dia dos Namorados', null),
  ('DIA INTERNACIONAL DAS MULHERES', 'Dia Internacional das Mulheres', null),
  ('ENCERRAMENTO DAS AULAS', 'Encerramento das Aulas', null),
  ('FERIADO', 'Feriado', null),
  ('FERIADO / NÃO HAVERÁ CULTO', 'Feriado', 'Não haverá culto'),
  ('INÍCIO DA CLASSE', 'Início da Classe', null),
  ('INÍCIO DAS ATIVIDADES', 'Início das Atividades', null),
  ('INÍCIO DO JEJUM DA EDIFICAÇÃO', 'Início do Jejum da Edificação', null),
  ('INÍCIO DOS ENSAIOS - PÁSCOA', 'Início dos Ensaios - Páscoa', null),
  ('INÍCIO ENSAIO - DIA DAS MÃES', 'Início Ensaio - Dia das Mães', null),
  ('INÍCIO ENSAIO - NATAL', 'Início Ensaio - Natal', null),
  ('LOCAL: A SER DEFINIDO', 'Local a definir', null),
  ('NATAL', 'Natal', null),
  ('NOITE DE ADORAÇÃO', 'Noite de Adoração', null),
  ('OBREIROS', 'Obreiros', null),
  ('OBREIROS / PLANEJAMENTO AGENDA 2028', 'Obreiros', 'Planejamento da agenda 2028'),
  ('OBREIROS / PLANEJAMENTO DIA DAS MÃES', 'Obreiros', 'Planejamento do Dia das Mães'),
  ('OBREIROS / PLANEJAMENTO DIA DOS PAIS', 'Obreiros', 'Planejamento do Dia dos Pais'),
  ('OBREIROS / PLANEJAMENTO NATAL', 'Obreiros', 'Planejamento do Natal'),
  ('OBREIROS / PLANEJAMENTO PÁSCOA', 'Obreiros', 'Planejamento da Páscoa'),
  ('OBREIROS/PLANEJAMENTO DIA DAS CRIANÇAS', 'Obreiros', 'Planejamento do Dia das Crianças'),
  ('PR. LUIZ CARLOS', 'Pr. Luiz Carlos', null),
  ('PRA. SÔNIA', 'Pra. Sônia', null),
  ('PRAIA DA URCA', 'Praia da Urca', null),
  ('PRIMEIRA REUNIÃO DO ANO', 'Primeira Reunião do Ano', null),
  ('PRIMEIRO CULTO FEMININO E CONFRATERNIZAÇÃO', 'Primeiro Culto Feminino e Confraternização', null),
  ('PRIMEIRO ENCONTRO DE CASADOS DO ANO', 'Primeiro Encontro de Casados do Ano', null),
  ('RECESSO (ENCONTRO DAS AMIGAS E DOS GUERREIROS)', 'Recesso (Encontro das Amigas e dos Guerreiros)', null),
  ('RECESSO DOS ENCONTROS DE MULHERES RESTAURADAS E DE GUERREIROS', 'Recesso dos Encontros de Mulheres Restauradas e de Guerreiros', null),
  ('RECESSO EBD / NOVOS CONVERTIDOS', 'Recesso EBD / Novos Convertidos', null),
  ('REUNIÃO MENSAL', 'Reunião Mensal', null),
  ('SEGUNDO CULTO FEMININO', 'Segundo Culto Feminino', null),
  ('SEGUNDO ENCONTRO DE CASADOS DO ANO', 'Segundo Encontro de Casados do Ano', null),
  ('SEM ATIVIDADE', 'Sem Atividade', null),
  ('TERCEIRO CULTO FEMININO', 'Terceiro Culto Feminino', null),
  ('TERCEIRO ENCONTRO DE CASADOS DO ANO', 'Terceiro Encontro de Casados do Ano', null),
  ('TÉRMINO JEJUM DA EDIFICAÇÃO', 'Término Jejum da Edificação', null),
  ('ÚLTIMA REUNIÃO DO ANO', 'Última Reunião do Ano', null),
  ('ÚLTIMO ENCONTRO DE CASADOS DO ANO', 'Último Encontro de Casados do Ano', null)
  ) as m(original, rotulo, explicacao)
 where a.descricao = m.original;

-- 4) Dia 21/01/2027: aviso do culto da noite.
update public.agenda_eventos
   set descricao = 'Horário excepcional', observacao = 'Não haverá culto de oração pela manhã', atualizado_em = now()
 where data = '2027-01-21' and programacao = 'CULTO';

-- Conferência: deve listar só textos com maiúsculas normais.
select descricao, observacao, count(*) from public.agenda_eventos
 where descricao is not null group by 1, 2 order by 1, 2;
