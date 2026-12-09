-- Agenda INVB — dezembro de 2026 (planilha "AGENDA DEZEMBRO - 2026.xlsx").
-- Só para o site oficial (invbotafogo.com.br) não perder dezembro ao deixar a planilha do Sheets:
-- a página pública da agenda continua começando em janeiro de 2027.
-- Já vem com a caixinha "Site" marcada nos 5 eventos que o site oficial mostra hoje
-- (05, 06, 09, 30 e 31/12). Rode no SQL Editor do Supabase; pode rodar de novo (troca dezembro inteiro).

begin;

delete from public.agenda_eventos where data >= '2026-12-01' and data < '2027-01-01';

insert into public.agenda_eventos (data, ordem, programacao, horario, descricao, observacao, site_oficial) values
  ('2026-12-02'::date, 0, 'CULTO', '19h30', null, null, false),
  ('2026-12-03'::date, 0, 'CULTO DE ORAÇÃO', '7h15', null, null, false),
  ('2026-12-05'::date, 0, 'CONSAGRAÇÃO', '8h', 'Obreiros', null, true),
  ('2026-12-06'::date, 0, 'ESCOLA BÍBLICA DOMINICAL', '8h30', null, null, false),
  ('2026-12-06'::date, 1, 'CULTO', '10h e 19h', 'Ceia do Senhor', null, true),
  ('2026-12-06'::date, 2, 'NOVOS CONVERTIDOS', '18h', null, null, false),
  ('2026-12-09'::date, 0, 'CULTO', '19h30', 'Noite de Adoração', null, true),
  ('2026-12-10'::date, 0, 'CULTO DE ORAÇÃO', '7h15', null, null, false),
  ('2026-12-13'::date, 0, 'ESCOLA BÍBLICA DOMINICAL', '8h30', null, null, false),
  ('2026-12-13'::date, 1, 'CULTO', '10h e 19h', 'Dia da Bíblia', null, false),
  ('2026-12-13'::date, 2, 'NOVOS CONVERTIDOS', '18h', null, null, false),
  ('2026-12-16'::date, 0, 'CULTO', '19h30', null, null, false),
  ('2026-12-17'::date, 0, 'CULTO DE ORAÇÃO', '7h15', null, null, false),
  ('2026-12-20'::date, 0, 'ESCOLA BÍBLICA DOMINICAL', '8h30', 'Encerramento das Aulas', null, false),
  ('2026-12-20'::date, 1, 'CULTO DE NATAL', '10h e 19h', 'Apresentação das Crianças - Natal (noite)', null, false),
  ('2026-12-20'::date, 2, 'NOVOS CONVERTIDOS', '18h', 'Encerramento das Aulas', null, false),
  ('2026-12-23'::date, 0, 'CULTO', '19h30', null, null, false),
  ('2026-12-24'::date, 0, 'CULTO DE ORAÇÃO', '7h15', null, null, false),
  ('2026-12-25'::date, 0, null, null, 'Natal', null, false),
  ('2026-12-27'::date, 0, 'CULTO', '10h e 19h', null, null, false),
  ('2026-12-30'::date, 0, 'CULTO', '19h30', 'Culto de Oração', null, true),
  ('2026-12-31'::date, 0, 'MINI-VIGÍLIA', '21h às 0h15', 'Confraternização após a Mini-Vigília', null, true);

commit;

-- Conferência: 22 itens em dezembro, 5 no site oficial.
select count(*) as itens, count(*) filter (where site_oficial) as no_site_oficial
  from public.agenda_eventos where data >= '2026-12-01' and data < '2027-01-01';
