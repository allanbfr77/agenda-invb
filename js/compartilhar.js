// Texto para o WhatsApp, arquivo .ics e compartilhamento.
import { MESES, DIAS_CURTOS } from './formato.js';
import { compactar } from './agenda.js';

const LEMA = 'Venha adorar conosco!';
const IGREJA = 'Nova Vida Botafogo';

function linhaItem(it) {
  const rotulo = it.descricao && (it.programacao ? `_${it.descricao}_` : it.descricao);
  const explicacao = it.observacao && `(${it.observacao})`;
  return [it.horario && `${it.horario} —`, it.programacao, it.programacao && it.descricao && '·', rotulo, explicacao]
    .filter(Boolean).join(' ');
}

/** Agenda do mês em texto com a formatação do WhatsApp. */
export function textoWhatsApp(dias, ano, mes, compacto) {
  const mm = String(mes).padStart(2, '0');
  const linhas = [`*📅 AGENDA · ${MESES[mes - 1].toUpperCase()} ${ano}*`, `_${IGREJA}_`, ''];
  let lista = dias.filter(d => d.itens.length);
  if (compacto) {
    const { fixos, outros } = compactar(dias);
    if (fixos.length) {
      linhas.push('*🔁 TODA SEMANA*');
      for (const g of fixos) {
        linhas.push(`*${g.nome}*`);
        for (const it of g.itens) {
          linhas.push(`▫️ ${it.horario} — ${it.programacao}${it.exceto.length ? ` _(exceto ${it.exceto.join(', ')})_` : ''}`);
        }
      }
      linhas.push('');
      if (outros.length) linhas.push('*⭐ OUTROS EVENTOS*', '');
      lista = outros;
    }
  }
  for (const d of lista) {
    linhas.push(`*${d.dia}/${mm} (${DIAS_CURTOS[d.dow]})*`);
    for (const it of d.itens) linhas.push((d.soDescricao ? '⭐ ' : '▫️ ') + linhaItem(it));
    linhas.push('');
  }
  linhas.push(LEMA);
  return linhas.join('\n');
}

const compacta = iso => iso.replace(/-/g, '');
const doisDig = n => String(n).padStart(2, '0');
const quando = (iso, h, m) => `${compacta(iso)}T${doisDig(h)}${doisDig(m)}00`;
function diaSeguinte(iso) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Arquivo .ics (iCalendar) com os eventos do mês. Horário local, sem fuso. */
export function arquivoIcs(dias, ano, mes) {
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//INVB//Agenda//PT', 'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:Agenda INVB · ${MESES[mes - 1]} ${ano}`];
  let n = 0;
  for (const d of dias) {
    for (const it of d.itens) {
      const nome = [it.programacao, it.descricao].filter(Boolean).join(' · ');
      // A explicação vai na descrição do evento (vírgula e ponto e vírgula escapados, como pede o .ics).
      const extra = it.observacao ? [`DESCRIPTION:${it.observacao.replace(/[\\,;]/g, c => '\\' + c)}`] : [];
      const horas = [...String(it.horario || '').matchAll(/(\d{1,2})h(\d{2})?/g)].map(x => [+x[1], +(x[2] || 0)]);
      const intervalo = /às|até|-/.test(it.horario || '') && horas.length === 2;
      const inicios = intervalo ? [horas[0]] : horas;
      if (!inicios.length) {
        out.push('BEGIN:VEVENT', `UID:${d.iso}-${n++}@agenda.invbotafogo.com.br`,
          `DTSTART;VALUE=DATE:${compacta(d.iso)}`, `DTEND;VALUE=DATE:${compacta(diaSeguinte(d.iso))}`,
          `SUMMARY:${nome}`, ...extra, 'END:VEVENT');
        continue;
      }
      for (const [h, m] of inicios) {
        let fimIso = d.iso, fh = h + 2, fm = m;
        if (intervalo) { [fh, fm] = horas[1]; if (fh < h) fimIso = diaSeguinte(d.iso); }
        else if (fh > 23) { fh -= 24; fimIso = diaSeguinte(d.iso); }
        out.push('BEGIN:VEVENT', `UID:${d.iso}-${n++}@agenda.invbotafogo.com.br`,
          `DTSTART:${quando(d.iso, h, m)}`, `DTEND:${quando(fimIso, fh, fm)}`, `SUMMARY:${nome}`, ...extra, 'END:VEVENT');
      }
    }
  }
  out.push('END:VCALENDAR');
  return out.join('\r\n');
}

/** No celular abre o compartilhar do sistema; senão baixa o arquivo. */
export async function compartilharOuBaixar(blob, nome) {
  const arquivo = new File([blob], nome, { type: blob.type });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: nome });
      return 'compartilhado';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelado';
    }
  }
  return baixar(blob, nome);
}

/** Salva o arquivo no aparelho (pasta de downloads), sem abrir o compartilhamento. */
export function baixar(blob, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'baixado';
}
