import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { textoWhatsApp, arquivoIcs } from '../js/compartilhar.js';
import { agruparPorDia } from '../js/agenda.js';

const eventos = JSON.parse(readFileSync(new URL('./fixtures/2027.json', import.meta.url)));
const jan = agruparPorDia(eventos, 2027, 1);

test('texto do WhatsApp: cabeçalho, dia e descrição', () => {
  const t = textoWhatsApp(jan, 2027, 1, false);
  assert.equal(t.split('\n')[0], '*📅 AGENDA · JANEIRO 2027*');
  assert.match(t, /\*03\/01 \(DOM\)\*/);
  assert.match(t, /10h e 19h — CULTO · _Ceia do Senhor_/);
  assert.match(t, /19h30 — CULTO · _Horário excepcional_ \(Não haverá culto de oração pela manhã\)/);
  assert.match(t, /Feriado/);
});

test('texto compacto separa toda semana e outros eventos', () => {
  const t = textoWhatsApp(jan, 2027, 1, true);
  assert.match(t, /\*🔁 TODA SEMANA\*/);
  assert.match(t, /\*⭐ OUTROS EVENTOS\*/);
  assert.doesNotMatch(t, /DATAS ESPECIAIS/);
});

test('ics: um evento por horário, com data e hora', () => {
  const ics = arquivoIcs(jan, 2027, 1);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.match(ics, /PRODID:-\/\/INVB\/\/Agenda\/\/PT/);
  assert.match(ics, /DTSTART:20270106T193000/);
  // 03/01: CULTO às 10h e às 19h viram dois eventos
  assert.equal((ics.match(/DTSTART:20270103T/g) || []).length, 2);
  // FERIADO (só descrição) vira evento de dia inteiro
  assert.match(ics, /DTSTART;VALUE=DATE:20270101/);
  assert.match(ics, /SUMMARY:Feriado/);
  // explicação vai na descrição do evento
  assert.match(ics, /SUMMARY:CULTO · Horário excepcional\r\nDESCRIPTION:Não haverá culto de oração pela manhã\r\n/);
});

test('ics: intervalo que passa da meia-noite termina no dia seguinte', () => {
  const dias = agruparPorDia([{ data: '2027-12-31', ordem: 0, programacao: 'MINI-VIGÍLIA', horario: '21h às 0h15', descricao: null }], 2027, 12);
  const ics = arquivoIcs(dias, 2027, 12);
  assert.match(ics, /DTSTART:20271231T210000/);
  assert.match(ics, /DTEND:20280101T001500/);
});
