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

import { mesInicial, INICIO_AGENDA } from '../js/seletor-mes.js';

test('a agenda começa em janeiro de 2027', () => {
  assert.equal(INICIO_AGENDA, '2027-01');
});

test('antes do início, abre e lista a partir de jan/2027', () => {
  assert.equal(mesInicial(new Date(2026, 11, 8)), '2027-01');
  const ops = opcoesDeMes(mesInicial(new Date(2026, 11, 8)), [], '2027-01');
  assert.equal(ops[0].chave, '2027-01');
  assert.ok(!ops.some(o => o.chave === '2026-12'));
});

test('depois do início, abre no mês vigente', () => {
  assert.equal(mesInicial(new Date(2027, 4, 20)), '2027-05');
});

import { gruposPorAno } from '../js/seletor-mes.js';

test('menu: meses abreviados, separados por ano', () => {
  const g = gruposPorAno(opcoesDeMes('2027-11', ['2027-11', '2028-01'], '2027-11'));
  assert.deepEqual(g.map(x => x.ano), [2027, 2028]);
  assert.deepEqual(g[0].meses.map(m => m.curto), ['Nov', 'Dez']);
  assert.deepEqual(g[1].meses.slice(0, 3).map(m => [m.chave, m.curto, m.nome, m.vazio]),
    [['2028-01', 'Jan', 'Janeiro 2028', false], ['2028-02', 'Fev', 'Fevereiro 2028', true], ['2028-03', 'Mar', 'Março 2028', true]]);
});

import { INICIO_ADMIN } from '../js/seletor-mes.js';

test('admin começa em dezembro de 2026; a página pública, em janeiro de 2027', () => {
  const hoje = new Date(2026, 11, 9);
  assert.equal(mesInicial(hoje), '2027-01');
  assert.equal(INICIO_ADMIN, '2026-12');
  assert.equal(mesInicial(hoje, INICIO_ADMIN), '2026-12');
  assert.equal(mesInicial(new Date(2027, 4, 1), INICIO_ADMIN), '2027-05');
});
