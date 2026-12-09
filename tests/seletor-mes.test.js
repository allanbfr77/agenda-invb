import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opcoesDeMes } from '../js/seletor-mes.js';

const chaves = ops => ops.map(o => o.chave);

test('começa no mês vigente e mostra 12 meses', () => {
  const ops = opcoesDeMes('2026-12', [], '2026-12');
  assert.equal(ops[0].chave, '2026-12');
  assert.equal(ops.length, 12);
  assert.equal(ops.at(-1).chave, '2027-11');
});

test('vai até o último mês com programação', () => {
  const ops = opcoesDeMes('2026-12', ['2027-01', '2027-12'], '2026-12');
  assert.equal(ops.at(-1).chave, '2027-12');
  assert.equal(ops.length, 13);
});

test('marca meses sem programação e nomeia com ano', () => {
  const ops = opcoesDeMes('2026-12', ['2027-01'], '2026-12');
  assert.deepEqual(ops[0], { chave: '2026-12', nome: 'Dezembro 2026', vazio: true });
  assert.deepEqual(ops[1], { chave: '2027-01', nome: 'Janeiro 2027', vazio: false });
});

test('mês aberto fora da lista (passado) entra antes do vigente', () => {
  const ops = opcoesDeMes('2027-03', ['2027-01'], '2027-01');
  assert.deepEqual(chaves(ops).slice(0, 2), ['2027-01', '2027-03']);
});

test('mês aberto muito à frente entra no fim', () => {
  const ops = opcoesDeMes('2026-12', [], '2029-05');
  assert.equal(ops.at(-1).chave, '2029-05');
  assert.equal(ops[0].chave, '2026-12');
});
