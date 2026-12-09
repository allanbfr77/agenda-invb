import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distribuirAlturas, escolherEscala, quebrar, palavraLarga } from '../js/imagem.js';

const soma = (a, gap) => a.reduce((n, h) => n + h, 0) + gap * (a.length - 1);

test('poucos cartões: altura limitada a ~130px e sobra para centralizar', () => {
  const r = distribuirAlturas([80, 80, 80], [1, 1, 1], 1500, 12, 130);
  assert.deepEqual(r.alturas, [130, 130, 130]);
  assert.equal(r.sobra, 1500 - soma(r.alturas, 12));
});

test('muitos cartões: dividem a altura disponível exatamente', () => {
  const r = distribuirAlturas(Array(14).fill(70), Array(14).fill(1), 1500, 12, 130);
  assert.ok(Math.abs(soma(r.alturas, 12) - 1500) < 0.5);
  assert.ok(r.sobra < 0.5);
  assert.ok(r.alturas.every(h => h >= 70 && h <= 130));
});

test('cartão com rótulo e explicação recebe um pouco mais de altura', () => {
  const r = distribuirAlturas([70, 70, 70, 70], [1, 1.25, 1, 1], 400, 12, 130);
  assert.ok(r.alturas[1] > r.alturas[0]);
  assert.ok(r.alturas[1] < r.alturas[0] * 1.5);
  assert.ok(Math.abs(soma(r.alturas, 12) - 400) < 0.5);
});

test('cartão com conteúdo maior que o teto mantém a altura do conteúdo', () => {
  const r = distribuirAlturas([200, 60], [1, 1], 1500, 12, 130);
  assert.equal(r.alturas[0], 200);
  assert.equal(r.alturas[1], 130);
});

test('escala: maior k em que tudo cabe; nada é cortado', () => {
  const medir = k => ({ fixH: 0, alturas: Array(20).fill(100 * k), estoura: false, gap: 12 * k });
  const r = escolherEscala(medir, 1500);
  assert.ok(r.k < 1);
  assert.ok(soma(r.alturas, r.gap) <= 1500);
  assert.equal(r.legivel, true);
  assert.equal(escolherEscala(k => ({ fixH: 0, alturas: [100 * k], estoura: false, gap: 0 }), 1500).k, 1);
});

test('escala: palavra que não cabe inteira na coluna obriga a reduzir', () => {
  const r = escolherEscala(k => ({ fixH: 0, alturas: [50], estoura: k > 0.8, gap: 0 }), 1500);
  assert.ok(r.k <= 0.8);
});

const ctxFalso = { measureText: t => ({ width: t.length * 10 }) };

test('nunca hifeniza nem parte palavras', () => {
  const linhas = quebrar(ctxFalso, 'CONFRATERNIZAÇÃO DA IGREJA', 100);
  assert.deepEqual(linhas, ['CONFRATERNIZAÇÃO', 'DA IGREJA']);
  assert.ok(!linhas.join('').includes('-'));
  assert.equal(palavraLarga(ctxFalso, 'CONFRATERNIZAÇÃO DA IGREJA', 100), true);
  assert.equal(palavraLarga(ctxFalso, 'CULTO DE ORAÇÃO', 100), false);
});

test('palavras normais continuam quebrando por espaço', () => {
  assert.deepEqual(quebrar(ctxFalso, 'CULTO DE ORAÇÃO', 100), ['CULTO DE', 'ORAÇÃO']);
});
