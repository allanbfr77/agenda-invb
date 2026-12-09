import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepararEvento, mover, sugestoes, anoDaImportacao } from '../js/admin-logica.js';

test('prepararEvento: maiúsculas, horário normalizado, vazios viram null', () => {
  assert.deepEqual(
    prepararEvento({ data: '2027-03-07', programacao: ' culto  de oração ', horario: '19:30', descricao: '' }),
    { data: '2027-03-07', programacao: 'CULTO DE ORAÇÃO', horario: '19h30', descricao: null, observacao: null });
});

test('prepararEvento: só descrição é válido (FERIADO)', () => {
  assert.equal(prepararEvento({ data: '2027-04-21', programacao: '', horario: '', descricao: 'FERIADO' }).descricao, 'Feriado');
});

test('prepararEvento: exige data e programação ou descrição', () => {
  assert.throws(() => prepararEvento({ data: '2027-03-07', programacao: ' ', descricao: '' }), /programação ou a descrição/);
  assert.throws(() => prepararEvento({ data: '', programacao: 'CULTO' }), /data/);
});

test('prepararEvento: horário em texto livre é mantido', () => {
  assert.equal(prepararEvento({ data: '2027-03-07', programacao: 'x', horario: '21h às 0h15' }).horario, '21h às 0h15');
});

test('mover: sobe e desce dentro dos limites', () => {
  assert.deepEqual(mover([1, 2, 3], 3, -1), [1, 3, 2]);
  assert.deepEqual(mover([1, 2, 3], 1, 1), [2, 1, 3]);
  assert.deepEqual(mover([1, 2, 3], 1, -1), [1, 2, 3]);
  assert.deepEqual(mover([1, 2, 3], 3, 1), [1, 2, 3]);
});

test('sugestoes: valores únicos e ordenados', () => {
  const s = sugestoes([
    { programacao: 'CULTO', horario: '19h30' }, { programacao: 'CULTO', horario: '10h e 19h' },
    { programacao: null, horario: null, descricao: 'FERIADO' }, { programacao: 'BATISMO', horario: '19h30' }]);
  assert.deepEqual(s.programacoes, ['BATISMO', 'CULTO']);
  assert.deepEqual(s.horarios, ['10h e 19h', '19h30']);
});

test('anoDaImportacao: um ano só; vários anos ou nada é erro', () => {
  assert.equal(anoDaImportacao([{ data: '2027-01-03' }, { data: '2027-12-25' }]), 2027);
  assert.throws(() => anoDaImportacao([{ data: '2027-01-03' }, { data: '2028-01-02' }]), /mais de um ano/);
  assert.throws(() => anoDaImportacao([]), /Nenhuma programação/);
});

test('prepararEvento: rótulo e explicação separados, como digitados', () => {
  const ev = prepararEvento({ data: '2027-01-21', programacao: 'culto', horario: '19:30',
    descricao: 'Horário excepcional', observacao: ' Não haverá culto de oração pela manhã ' });
  assert.equal(ev.descricao, 'Horário excepcional');
  assert.equal(ev.observacao, 'Não haverá culto de oração pela manhã');
});

test('prepararEvento: explicação sem rótulo não é aceita', () => {
  assert.throws(() => prepararEvento({ data: '2027-01-21', programacao: 'CULTO', descricao: '', observacao: 'algo' }), /rótulo/);
});
