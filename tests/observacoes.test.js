import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarObservacao, emTitulo } from '../js/observacoes.js';

const n = (t, e) => normalizarObservacao(t, e);

test('rótulos em maiúsculas normais', () => {
  assert.deepEqual(n('CEIA DO SENHOR'), { rotulo: 'Ceia do Senhor', explicacao: null });
  assert.deepEqual(n('NOITE DE ADORAÇÃO'), { rotulo: 'Noite de Adoração', explicacao: null });
  assert.equal(n('DIA INTERNACIONAL DAS MULHERES').rotulo, 'Dia Internacional das Mulheres');
  assert.equal(n('ALMOÇO COM A FAMÍLIA NOVA VIDA').rotulo, 'Almoço com a Família Nova Vida');
  assert.equal(n('APRESENTAÇÃO - DIA DAS MÃES (NOITE)').rotulo, 'Apresentação - Dia das Mães (noite)');
  assert.equal(n('PR. LUIZ CARLOS').rotulo, 'Pr. Luiz Carlos');
  assert.equal(n('PRA. SÔNIA').rotulo, 'Pra. Sônia');
  assert.equal(n('CONFRATERNIZAÇÃO APÓS A MINI-VIGÍLIA').rotulo, 'Confraternização após a Mini-Vigília');
  assert.equal(n('RECESSO EBD / NOVOS CONVERTIDOS').rotulo, 'Recesso EBD / Novos Convertidos');
});

test('dia 21/01: rótulo e explicação', () => {
  assert.deepEqual(n('CULTO EXCEPCIONAL, ÀS 19H30. NÃO HAVERÁ CULTO DE ORAÇÃO PELA MANHÃ.'),
    { rotulo: 'Horário excepcional', explicacao: 'Não haverá culto de oração pela manhã' });
});

test('observação com " / " vira rótulo e explicação', () => {
  assert.deepEqual(n('FERIADO / NÃO HAVERÁ CULTO'), { rotulo: 'Feriado', explicacao: 'Não haverá culto' });
  assert.deepEqual(n('CEIA DO SENHOR / NÃO HAVERÁ EBD, CLASSE DE NOVOS CONVERTIDOS E CULTO À NOITE'),
    { rotulo: 'Ceia do Senhor', explicacao: 'Não haverá EBD, classe de novos convertidos e culto à noite' });
  assert.deepEqual(n('OBREIROS / PLANEJAMENTO PÁSCOA'), { rotulo: 'Obreiros', explicacao: 'Planejamento da Páscoa' });
  assert.deepEqual(n('OBREIROS/PLANEJAMENTO DIA DAS CRIANÇAS'), { rotulo: 'Obreiros', explicacao: 'Planejamento do Dia das Crianças' });
});

test('observação nova com " / " (planilhas futuras) também é separada', () => {
  assert.deepEqual(n('RETIRO / SAÍDA ÀS 7H DA IGREJA'), { rotulo: 'Retiro', explicacao: 'Saída às 7h da igreja' });
});

test('coluna de explicação própria tem prioridade', () => {
  assert.deepEqual(n('CEIA DO SENHOR', 'TRAGA SUA FAMÍLIA'), { rotulo: 'Ceia do Senhor', explicacao: 'Traga sua família' });
});

test('texto já digitado em maiúsculas normais fica como está', () => {
  assert.deepEqual(n('Horário excepcional', 'Não haverá culto de oração pela manhã'),
    { rotulo: 'Horário excepcional', explicacao: 'Não haverá culto de oração pela manhã' });
});

test('vazio', () => {
  assert.deepEqual(n(null), { rotulo: null, explicacao: null });
  assert.deepEqual(n('  ', ' '), { rotulo: null, explicacao: null });
});

test('emTitulo mantém siglas e preposições minúsculas', () => {
  assert.equal(emTitulo('INÍCIO DO JEJUM DA EDIFICAÇÃO'), 'Início do Jejum da Edificação');
  assert.equal(emTitulo('ENCONTRO EBD'), 'Encontro EBD');
});
