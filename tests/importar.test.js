import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { interpretarPlanilha } from '../js/importar.js';

const CAB = ['DIA', 'DATA', 'PROGRAMAÇÃO', 'HORÁRIO', 'DESCRIÇÃO'];
// 46425 = 07/02/2027 (serial do Excel)
const fevereiro = {
  nome: 'Fevereiro',
  linhas: [
    [null, null, null, '   ', null],
    CAB,
    ['Domingo', 46425, 'culto', '10:00', 'CEIA DO SENHOR / NÃO HAVERÁ EBD'],
    [null, null, 'NOVOS CONVERTIDOS', 0.75, null],
    ['Segunda-feira', 46426, null, null, null],
    ['Sábado', 46424, null, null, 'CARNAVAL'],
  ],
};

test('lê linhas, herda a data e numera a ordem', () => {
  const { eventos } = interpretarPlanilha([fevereiro]);
  const dia7 = eventos.filter(e => e.data === '2027-02-07');
  assert.deepEqual(dia7.map(e => [e.ordem, e.programacao, e.horario]), [[0, 'CULTO', '10h'], [1, 'NOVOS CONVERTIDOS', '18h']]);
  assert.equal(dia7[0].descricao, 'Ceia do Senhor');
  assert.equal(dia7[0].observacao, 'Não haverá EBD');
});

test('dia só com descrição entra e linha vazia sai', () => {
  const { eventos } = interpretarPlanilha([fevereiro]);
  assert.deepEqual(eventos.find(e => e.data === '2027-02-06'), { data: '2027-02-06', ordem: 0, programacao: null, horario: null, descricao: 'Carnaval', observacao: null });
  assert.ok(!eventos.some(e => e.data === '2027-02-08'));
  assert.equal(eventos.length, 3);
});

test('serial 46388 é 01/01/2027', () => {
  const { eventos } = interpretarPlanilha([{ nome: 'Janeiro', linhas: [CAB, ['Sexta', 46388, null, null, 'FERIADO']] }]);
  assert.equal(eventos[0].data, '2027-01-01');
});

test('data fora do mês da aba gera aviso', () => {
  const { eventos, avisos } = interpretarPlanilha([{ nome: 'Março', linhas: [CAB, ['Quinta', 46478, 'CULTO DE ORAÇÃO', 0.302083, null]] }]);
  assert.equal(eventos.length, 1);
  assert.equal(avisos.length, 1);
  assert.match(avisos[0], /Março/);
});

test('aba sem cabeçalho gera aviso e é ignorada', () => {
  const { eventos, avisos } = interpretarPlanilha([{ nome: 'Notas', linhas: [['qualquer coisa']] }]);
  assert.equal(eventos.length, 0);
  assert.equal(avisos.length, 1);
});

test('resumo por mês', () => {
  const { resumo } = interpretarPlanilha([fevereiro]);
  assert.deepEqual(resumo, [{ mes: '2027-02', dias: 2, itens: 3 }]);
});

test('arquivo real de 2027', () => {
  const abas = JSON.parse(readFileSync(new URL('./fixtures/abas-2027.json', import.meta.url)));
  const { eventos, resumo, avisos } = interpretarPlanilha(abas);
  assert.equal(resumo.length, 12);
  assert.deepEqual(avisos, []);
  const d7 = eventos.filter(e => e.data === '2027-03-07');
  assert.deepEqual(d7.map(e => [e.programacao, e.horario]), [['ESCOLA BÍBLICA DOMINICAL', '8h30'], ['CULTO', '10h e 19h'], ['NOVOS CONVERTIDOS', '18h']]);
  assert.deepEqual(eventos.filter(e => e.data === '2027-02-06').map(e => [e.programacao, e.descricao]), [[null, 'Carnaval']]);
});

test('coluna OBSERVAÇÃO opcional vira a explicação', () => {
  const { eventos } = interpretarPlanilha([{ nome: 'Janeiro', linhas: [
    ['DIA', 'DATA', 'PROGRAMAÇÃO', 'HORÁRIO', 'DESCRIÇÃO', 'OBSERVAÇÃO'],
    ['Quinta', 46408, 'CULTO', '19:30', 'HORÁRIO EXCEPCIONAL', 'NÃO HAVERÁ CULTO DE ORAÇÃO PELA MANHÃ'],
  ] }]);
  assert.equal(eventos[0].descricao, 'Horário Excepcional');
  assert.equal(eventos[0].observacao, 'Não haverá culto de oração pela manhã');
});
