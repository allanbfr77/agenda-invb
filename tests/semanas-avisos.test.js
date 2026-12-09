import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agruparPorDia, agruparPorSemana } from '../js/agenda.js';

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
