import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agruparPorDia, agruparPorSemana } from '../js/agenda.js';
import { formatarDescricao } from '../js/formato.js';

const ev = (data, programacao = 'CULTO') => ({ data, programacao, horario: '19h30', descricao: null, ordem: 0 });

test('semanas de domingo a sábado, recortadas no mês', () => {
  const dias = agruparPorDia([ev('2027-01-01'), ev('2027-01-03'), ev('2027-01-09'), ev('2027-01-10'), ev('2027-01-31')], 2027, 1);
  const s = agruparPorSemana(dias);
  assert.deepEqual(s.map(x => x.rotulo), ['01 a 02 de janeiro', '03 a 09 de janeiro', '10 a 16 de janeiro', '31 de janeiro']);
  assert.deepEqual(s.map(x => x.dias.map(d => d.dia)), [['01'], ['03', '09'], ['10'], ['31']]);
});

test('semana sem dias com programação não aparece', () => {
  const dias = agruparPorDia([ev('2027-01-03'), ev('2027-01-24')], 2027, 1);
  assert.deepEqual(agruparPorSemana(dias).map(x => x.rotulo), ['03 a 09 de janeiro', '24 a 30 de janeiro']);
});

test('descrição curta é etiqueta em caixa alta', () => {
  assert.deepEqual(formatarDescricao('ceia do senhor'), { texto: 'CEIA DO SENHOR', aviso: false });
  assert.deepEqual(formatarDescricao('NOITE DE ADORAÇÃO'), { texto: 'NOITE DE ADORAÇÃO', aviso: false });
});

test('descrição longa vira aviso em texto normal', () => {
  assert.deepEqual(
    formatarDescricao('CULTO EXCEPCIONAL, ÀS 19H30. NÃO HAVERÁ CULTO DE ORAÇÃO PELA MANHÃ.'),
    { texto: 'Culto excepcional, às 19h30. Não haverá culto de oração pela manhã.', aviso: true });
});

test('aviso mantém nomes próprios e siglas', () => {
  assert.equal(formatarDescricao('CEIA DO SENHOR / NÃO HAVERÁ EBD, CLASSE DE NOVOS CONVERTIDOS E CULTO À NOITE').texto,
    'Ceia do Senhor / não haverá EBD, classe de novos convertidos e culto à noite');
});

test('aviso digitado já em texto normal fica como está', () => {
  assert.deepEqual(formatarDescricao('Horário especial: não haverá oração pela manhã'),
    { texto: 'Horário especial: não haverá oração pela manhã', aviso: true });
});

test('sem descrição', () => {
  assert.equal(formatarDescricao(null), null);
  assert.equal(formatarDescricao('  '), null);
});
