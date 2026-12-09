import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarHorario, maiusculas, partesIso, isoData, MESES, DIAS_CURTOS, DIAS_PLURAL } from '../js/formato.js';

test('horário 19:30 vira 19h30', () => assert.equal(normalizarHorario('19:30'), '19h30'));
test('horário com dois turnos', () => assert.equal(normalizarHorario('10:00 e 19:00'), '10h e 19h'));
test('zero à esquerda some', () => assert.equal(normalizarHorario('08:30'), '8h30'));
test('intervalo que passa da meia-noite', () => assert.equal(normalizarHorario('21:00 às 00:15'), '21h às 0h15'));
test('hora do Excel como Date', () => assert.equal(normalizarHorario(new Date(Date.UTC(1899, 11, 30, 7, 15))), '7h15'));
test('hora do Excel como fração do dia', () => assert.equal(normalizarHorario(0.8125), '19h30'));
test('texto sem hora fica em maiúsculas', () => assert.equal(normalizarHorario('a definir'), 'A DEFINIR'));
test('horário vazio é nulo', () => {
  assert.equal(normalizarHorario(''), null);
  assert.equal(normalizarHorario(null), null);
  assert.equal(normalizarHorario('   '), null);
});
test('horário já normalizado não muda', () => assert.equal(normalizarHorario('10h e 19h'), '10h e 19h'));
test('maiúsculas limpa espaços', () => assert.equal(maiusculas('  culto  de oração '), 'CULTO DE ORAÇÃO'));
test('maiúsculas de nulo é vazio', () => assert.equal(maiusculas(null), ''));
test('partesIso', () => assert.deepEqual(partesIso('2027-02-07'), { ano: 2027, mes: 2, dia: 7, dow: 0 }));
test('isoData usa UTC', () => assert.equal(isoData(new Date(Date.UTC(2027, 0, 3))), '2027-01-03'));
test('nomes', () => {
  assert.equal(MESES[0], 'Janeiro');
  assert.equal(DIAS_CURTOS[6], 'SÁB');
  assert.equal(DIAS_PLURAL[3], 'Quartas');
});
