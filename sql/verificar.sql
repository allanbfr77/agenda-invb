-- Verificação da agenda (opcional). Rode no SQL Editor DEPOIS do 001_agenda.sql.
-- Tudo roda dentro de uma transação desfeita no final: nada fica gravado.
-- Termina com "Success" se estiver tudo certo; qualquer falha para com "FALHA: ...".

begin;

insert into public.admins values ('teste-agenda@exemplo.com') on conflict do nothing;
insert into public.agenda_eventos (data, programacao, horario) values ('2099-01-03', 'CULTO', '10h');

-- 1) Visitante (anon) lê, mas não grava
set local role anon;
do $$
begin
  if (select count(*) from public.agenda_eventos where data = '2099-01-03') <> 1 then
    raise exception 'FALHA: visitante não lê a agenda';
  end if;
  begin
    insert into public.agenda_eventos (data, programacao) values ('2099-01-04', 'X');
    raise exception 'FALHA: visitante conseguiu gravar';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: visitante só lê';
end $$;

-- 2) Usuário logado que não é admin também não grava
reset role;
set local role authenticated;
set local request.jwt.claims = '{"email":"intruso@exemplo.com"}';
do $$
begin
  begin
    insert into public.agenda_eventos (data, programacao) values ('2099-01-04', 'X');
    raise exception 'FALHA: não-admin conseguiu gravar';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.agenda_substituir_ano(2099, '[]'::jsonb);
    raise exception 'FALHA: não-admin conseguiu importar';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: não-admin bloqueado';
end $$;

-- 3) Admin grava e importa um ano inteiro
set local request.jwt.claims = '{"email":"Teste-Agenda@Exemplo.com"}';
do $$
declare n int;
begin
  insert into public.agenda_eventos (data, programacao) values ('2099-01-05', 'CULTO');
  n := public.agenda_substituir_ano(2099, '[{"data":"2099-02-07","ordem":0,"programacao":"CULTO","horario":"10h e 19h"},{"data":"2099-02-06","ordem":0,"descricao":"CARNAVAL"}]');
  if n <> 2 then raise exception 'FALHA: importação gravou % linhas', n; end if;
  if (select count(*) from public.agenda_eventos where extract(year from data) = 2099) <> 2 then
    raise exception 'FALHA: importação não substituiu o ano';
  end if;
  begin
    perform public.agenda_substituir_ano(2099, '[{"data":"2098-12-31","programacao":"X"}]');
    raise exception 'FALHA: aceitou evento de outro ano';
  exception when raise_exception then
    if sqlerrm like 'FALHA%' then raise; end if;
  end;
  raise notice 'OK: admin grava e importa';
end $$;

rollback;
