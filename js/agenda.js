// Agrupamento por dia, modo compacto e mês padrão (funções puras).
import { MESES, DIAS_CURTOS, DIAS_PLURAL, partesIso, ddmm, minutosDe } from './formato.js';

const doisDig = n => String(n).padStart(2, '0');
const chaveMes = (ano, mes) => `${ano}-${doisDig(mes)}`;
const diasNoMes = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

function novoDia(iso) {
  const { dia, dow } = partesIso(iso);
  return { iso, dia: doisDig(dia), dow, dowCurto: DIAS_CURTOS[dow], fimDeSemana: dow === 0 || dow === 6, soDescricao: false, itens: [] };
}

/** Dias do mês (1–12) com seus eventos, em ordem de data e, no dia, por `ordem`. */
export function agruparPorDia(eventos, ano, mes, { incluirVazios = false } = {}) {
  const prefixo = chaveMes(ano, mes) + '-';
  const mapa = new Map();
  if (incluirVazios) {
    for (let d = 1; d <= diasNoMes(ano, mes); d++) mapa.set(prefixo + doisDig(d), novoDia(prefixo + doisDig(d)));
  }
  for (const e of eventos) {
    if (!e.data || !e.data.startsWith(prefixo)) continue;
    if (!mapa.has(e.data)) mapa.set(e.data, novoDia(e.data));
    mapa.get(e.data).itens.push(e);
  }
  const dias = [...mapa.values()].sort((a, b) => a.iso.localeCompare(b.iso));
  for (const d of dias) {
    d.itens.sort((a, b) => (a.ordem - b.ordem) || ((a.id ?? 0) - (b.id ?? 0)));
    d.soDescricao = d.itens.length > 0 && d.itens.every(i => !i.programacao);
  }
  return dias;
}

/** Dias agrupados por semana (domingo a sábado), com rótulo recortado no mês: '03 a 09 de janeiro'. */
export function agruparPorSemana(dias) {
  const semanas = [];
  for (const d of dias) {
    const { ano, mes, dia, dow } = partesIso(d.iso);
    const inicio = Math.max(1, dia - dow);
    let s = semanas.at(-1);
    if (!s || s.inicio !== inicio) {
      const fim = Math.min(diasNoMes(ano, mes), dia - dow + 6);
      const nome = MESES[mes - 1].toLowerCase();
      const rotulo = inicio === fim ? `${doisDig(inicio)} de ${nome}` : `${doisDig(inicio)} a ${doisDig(fim)} de ${nome}`;
      s = { inicio, rotulo, dias: [] };
      semanas.push(s);
    }
    s.dias.push(d);
  }
  return semanas.map(({ rotulo, dias }) => ({ rotulo, dias }));
}

const ORDEM_DOW = [0, 1, 2, 3, 4, 5, 6];

/**
 * Modo compacto: programação fixa ("Toda semana") + "Outros eventos".
 * Fixo = mesma (dia da semana, horário, programação) em ≥ 60% das datas daquele dia da semana
 * entre a primeira e a última data com eventos do mês, mínimo 2. Ocorrência de fixo com
 * descrição continua em "outros".
 */
export function compactar(dias) {
  const comItens = dias.filter(d => d.itens.length);
  if (!comItens.length) return { fixos: [], outros: [] };
  const primeiro = comItens[0].iso, ultimo = comItens[comItens.length - 1].iso;
  const { ano, mes } = partesIso(primeiro);

  const doMes = ORDEM_DOW.map(() => []);
  for (let n = 1; n <= diasNoMes(ano, mes); n++) {
    const iso = `${chaveMes(ano, mes)}-${doisDig(n)}`;
    if (iso >= primeiro && iso <= ultimo) doMes[partesIso(iso).dow].push(iso);
  }

  const chave = (dow, it) => `${dow}|${it.horario}|${it.programacao}`;
  const cont = new Map();
  for (const d of comItens) {
    for (const it of d.itens) {
      if (!it.horario || !it.programacao) continue;
      const k = chave(d.dow, it);
      if (!cont.has(k)) cont.set(k, { dow: d.dow, horario: it.horario, programacao: it.programacao, datas: new Set() });
      cont.get(k).datas.add(d.iso);
    }
  }

  const fixosK = new Set();
  const grupos = new Map();
  for (const [k, v] of cont) {
    if (v.datas.size < 2 || v.datas.size < doMes[v.dow].length * 0.6) continue;
    fixosK.add(k);
    if (!grupos.has(v.dow)) grupos.set(v.dow, []);
    grupos.get(v.dow).push({
      horario: v.horario, programacao: v.programacao,
      exceto: doMes[v.dow].filter(iso => !v.datas.has(iso)).map(ddmm),
    });
  }

  const fixos = ORDEM_DOW.filter(d => grupos.has(d)).map(dow => ({
    dow, nome: DIAS_PLURAL[dow],
    itens: grupos.get(dow).sort((a, b) => minutosDe(a.horario) - minutosDe(b.horario)),
  }));

  const outros = comItens.map(d => ({
    ...d, itens: d.itens.filter(it => it.descricao || !fixosK.has(chave(d.dow, it))),
  })).filter(d => d.itens.length);

  return { fixos, outros };
}

/** Mês que abre por padrão: o atual se tiver dados, senão o próximo com dados, senão o atual. */
export function mesPadrao(mesesComDados, hoje) {
  const atual = chaveMes(hoje.getFullYear(), hoje.getMonth() + 1);
  if (mesesComDados.includes(atual)) return atual;
  return [...mesesComDados].sort().find(m => m > atual) || atual;
}
