// Planilha do Excel (uma aba por mês) → eventos da agenda. Função pura.
// Entrada: abas como o SheetJS entrega com { header: 1, raw: true }: datas como número
// serial do Excel (ou Date), horas como fração do dia (ou texto).
import { MESES, maiusculas, normalizarHorario, isoData } from './formato.js';
import { normalizarObservacao } from './observacoes.js';

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
const MESES_SA = MESES.map(semAcento);
const EXCEL_ZERO = Date.UTC(1899, 11, 30);

function paraIso(v) {
  if (v instanceof Date) return isoData(v);
  if (typeof v === 'number' && v >= 1) return isoData(new Date(EXCEL_ZERO + Math.floor(v) * 86400000));
  if (typeof v === 'string') {
    const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return null;
}

function acharCabecalho(linhas) {
  for (let i = 0; i < linhas.length; i++) {
    const cel = (linhas[i] || []).map(semAcento);
    const col = nome => cel.findIndex(c => c.startsWith(nome));
    const idx = { data: col('DATA'), programacao: col('PROGRAMA'), horario: col('HOR'), descricao: col('DESCRI') };
    if (Object.values(idx).every(n => n >= 0)) return { linha: i, idx: { ...idx, observacao: col('OBS') } };
  }
  return null;
}

const texto = v => {
  const t = maiusculas(v);
  return t ? t : null;
};

export function interpretarPlanilha(abas) {
  const eventos = [];
  const avisos = [];
  for (const aba of abas) {
    const cab = acharCabecalho(aba.linhas || []);
    if (!cab) { avisos.push(`Aba "${aba.nome}" ignorada: não achei o cabeçalho DIA / DATA / PROGRAMAÇÃO / HORÁRIO / DESCRIÇÃO.`); continue; }
    const mesAba = MESES_SA.indexOf(semAcento(aba.nome)) + 1;
    const { idx } = cab;
    let data = null, ordem = 0, foraDoMes = 0;
    for (const linha of aba.linhas.slice(cab.linha + 1)) {
      if (!linha) continue;
      const nova = paraIso(linha[idx.data]);
      if (nova && nova !== data) { data = nova; ordem = 0; }
      const programacao = texto(linha[idx.programacao]);
      const { rotulo: descricao, explicacao: observacao } = normalizarObservacao(
        texto(linha[idx.descricao]), idx.observacao >= 0 ? texto(linha[idx.observacao]) : null);
      if (!data || (!programacao && !descricao)) continue;
      if (mesAba && Number(data.slice(5, 7)) !== mesAba) foraDoMes++;
      eventos.push({ data, ordem: ordem++, programacao, horario: normalizarHorario(linha[idx.horario]), descricao, observacao });
    }
    if (foraDoMes) avisos.push(`Aba "${aba.nome}": ${foraDoMes} linha(s) com data de outro mês.`);
  }

  const porMes = new Map();
  for (const e of eventos) {
    const m = e.data.slice(0, 7);
    if (!porMes.has(m)) porMes.set(m, { mes: m, dias: new Set(), itens: 0 });
    const r = porMes.get(m);
    r.dias.add(e.data);
    r.itens++;
  }
  const resumo = [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes))
    .map(r => ({ mes: r.mes, dias: r.dias.size, itens: r.itens }));
  return { eventos, avisos, resumo };
}
