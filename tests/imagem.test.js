import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutImagem } from '../js/imagem.js';

// medir(k) devolve alturas já na escala k; o espaço entre cartões é 12·k.
const medidor = (base, fixBase = 0) => k => ({ fixH: fixBase * k, alturas: base.map(a => a * k) });
const altura = (alturas, col, k) => col.reduce((n, i, j) => n + alturas[i] + (j ? 12 * k : 0), 0);

function confere(base, area, fixBase = 0) {
  const r = layoutImagem(medidor(base, fixBase), area);
  const todos = [...r.colunas[0], ...r.colunas[1]];
  assert.deepEqual(todos, base.map((_, i) => i), 'cada bloco aparece uma vez, em ordem de data');
  const alt = base.map(a => a * r.k);
  for (const col of r.colunas) assert.ok(fixBase * r.k + altura(alt, col, r.k) <= area + 0.001, 'cabe na área');
  return r;
}

test('poucos blocos: letra grande e tudo presente', () => {
  const r = confere(Array(6).fill(100), 1500);
  assert.equal(r.k, 1.4);
  assert.equal(r.legivel, true);
});

test('muitos blocos: letra menor, mas tudo cabe', () => {
  const r = confere(Array(20).fill(140), 1500);
  assert.ok(r.k < 1.4 && r.k >= 0.62);
  assert.equal(r.legivel, true);
});

test('colunas equilibradas e em ordem cronológica', () => {
  const r = confere([100, 100, 100, 100], 1500);
  assert.deepEqual(r.colunas, [[0, 1], [2, 3]]);
});

test('bloco da programação fixa ocupa a largura toda e entra na conta', () => {
  const sem = layoutImagem(medidor(Array(10).fill(120)), 1000);
  const com = layoutImagem(medidor(Array(10).fill(120), 400), 1000);
  assert.ok(com.k < sem.k);
});

test('conteúdo demais: avisa que ficou ilegível', () => {
  const r = layoutImagem(medidor(Array(60).fill(200)), 1500);
  assert.equal(r.legivel, false);
  assert.equal(r.k, 0.5);
});

test('um bloco só fica na primeira coluna', () => {
  assert.deepEqual(confere([100], 1500).colunas, [[0], []]);
});

import { quebrar } from '../js/imagem.js';
const ctxFalso = { measureText: t => ({ width: t.length * 10 }) };

test('palavra maior que a largura é partida com hífen', () => {
  const linhas = quebrar(ctxFalso, 'CONFRATERNIZAÇÃO', 100);
  for (const l of linhas) assert.ok(l.length * 10 <= 100, l);
  assert.equal(linhas.join('').replace(/-/g, ''), 'CONFRATERNIZAÇÃO');
});

test('palavras normais continuam quebrando por espaço', () => {
  assert.deepEqual(quebrar(ctxFalso, 'CULTO DE ORAÇÃO', 100), ['CULTO DE', 'ORAÇÃO']);
});
