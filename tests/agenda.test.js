import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agruparPorDia, compactar, mesPadrao } from '../js/agenda.js';

const ev = (data, ordem, programacao, horario = null, descricao = null, id = undefined) =>
  ({ id, data, ordem, programacao, horario, descricao });

test('agrupa por dia e ordena pela ordem', () => {
  const dias = agruparPorDia([
    ev('2027-01-03', 2, 'NOVOS CONVERTIDOS', '18h'),
    ev('2027-01-03', 0, 'ESCOLA BÍBLICA DOMINICAL', '8h30'),
    ev('2027-01-03', 1, 'CULTO', '10h e 19h', 'CEIA DO SENHOR'),
  ], 2027, 1);
  assert.equal(dias.length, 1);
  const d = dias[0];
  assert.equal(d.dia, '03');
  assert.equal(d.dowCurto, 'DOM');
  assert.equal(d.fimDeSemana, true);
  assert.equal(d.soDescricao, false);
  assert.deepEqual(d.itens.map(i => i.ordem), [0, 1, 2]);
});

test('dia só com descrição', () => {
  const [d] = agruparPorDia([ev('2027-01-01', 0, null, null, 'FERIADO')], 2027, 1);
  assert.equal(d.soDescricao, true);
  assert.equal(d.fimDeSemana, false);
});

test('ignora eventos de outro mês', () => {
  assert.equal(agruparPorDia([ev('2027-02-01', 0, 'CULTO')], 2027, 1).length, 0);
});

test('incluirVazios devolve todos os dias do mês', () => {
  const dias = agruparPorDia([ev('2027-01-06', 0, 'CULTO', '19h30')], 2027, 1, { incluirVazios: true });
  assert.equal(dias.length, 31);
  assert.equal(dias[5].itens.length, 1);
  assert.equal(dias[0].itens.length, 0);
});

// Fevereiro/2027: quartas 3,10,17,24; quintas 4,11,18,25; sábados 6,13,20,27.
function fevereiro() {
  const e = [];
  for (const d of ['03', '10', '17', '24']) e.push(ev(`2027-02-${d}`, 0, 'CULTO', '19h30', d === '10' ? 'NOITE DE ADORAÇÃO' : null));
  for (const d of ['04', '11', '18']) e.push(ev(`2027-02-${d}`, 0, 'CULTO DE ORAÇÃO', '7h15'));
  e.push(ev('2027-02-06', 0, 'CONSAGRAÇÃO', '8h', 'OBREIROS'));
  e.push(ev('2027-02-25', 0, null, null, 'FERIADO'));
  return agruparPorDia(e, 2027, 2);
}

test('compacto: culto de quarta é fixo e a ocorrência com descrição vai para outros', () => {
  const { fixos, outros } = compactar(fevereiro());
  const quartas = fixos.find(g => g.dow === 3);
  assert.equal(quartas.nome, 'Quartas');
  assert.deepEqual(quartas.itens, [{ horario: '19h30', programacao: 'CULTO', exceto: [] }]);
  assert.ok(outros.some(d => d.iso === '2027-02-10' && d.itens[0].descricao === 'NOITE DE ADORAÇÃO'));
  assert.ok(!outros.some(d => d.iso === '2027-02-03'));
});

test('compacto: fixo com uma semana faltando ganha exceto', () => {
  const { fixos } = compactar(fevereiro());
  const quintas = fixos.find(g => g.dow === 4);
  assert.deepEqual(quintas.itens[0].exceto, ['25/02']);
});

test('compacto: evento único fica em outros', () => {
  const { fixos, outros } = compactar(fevereiro());
  assert.ok(!fixos.some(g => g.dow === 6));
  assert.ok(outros.some(d => d.iso === '2027-02-06'));
  assert.ok(outros.some(d => d.iso === '2027-02-25' && d.soDescricao));
});

test('mês padrão', () => {
  const hoje = new Date(2026, 11, 8);
  assert.equal(mesPadrao(['2027-01', '2027-02'], hoje), '2027-01');
  assert.equal(mesPadrao(['2026-12'], hoje), '2026-12');
  assert.equal(mesPadrao([], hoje), '2026-12');
  assert.equal(mesPadrao(['2026-10'], hoje), '2026-12');
});
