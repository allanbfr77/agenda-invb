// Menu suspenso de meses: começa sempre no mês vigente.
import { MESES } from './formato.js';

const doisDig = n => String(n).padStart(2, '0');
const somar = (chave, n) => {
  const [a, m] = chave.split('-').map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${doisDig((t % 12) + 1)}`;
};

/**
 * Opções do menu: do mês vigente até o último mês com programação (no mínimo 12 meses).
 * O mês aberto, se estiver fora desse intervalo, também entra, na posição dele.
 * Chaves no formato 'AAAA-MM'.
 */
export function opcoesDeMes(vigente, mesesComDados, aberto) {
  const ultimo = [somar(vigente, 11), ...mesesComDados].sort().at(-1);
  const chaves = [];
  for (let c = vigente; c <= ultimo; c = somar(c, 1)) chaves.push(c);
  if (aberto && !chaves.includes(aberto)) {
    if (aberto < vigente) chaves.unshift(aberto); else chaves.push(aberto);
  }
  return chaves.map(chave => {
    const [a, m] = chave.split('-').map(Number);
    return { chave, nome: `${MESES[m - 1]} ${a}`, vazio: !mesesComDados.includes(chave) };
  });
}

/** Primeiro mês da agenda no site: nada antes disso aparece. */
export const INICIO_AGENDA = '2027-01';

/** Mês em que a página abre e o menu começa: o vigente, mas nunca antes do início da agenda. */
export function mesInicial(hoje = new Date()) {
  const v = mesVigente(hoje);
  return v < INICIO_AGENDA ? INICIO_AGENDA : v;
}

/** Mês vigente, 'AAAA-MM', pela data do aparelho. */
export function mesVigente(hoje = new Date()) {
  return `${hoje.getFullYear()}-${doisDig(hoje.getMonth() + 1)}`;
}

/** Preenche o <select> com as opções e marca o mês aberto. */
export function desenharSeletor(select, mesesComDados, ano, mes) {
  const aberto = `${ano}-${doisDig(mes)}`;
  select.innerHTML = opcoesDeMes(mesInicial(), mesesComDados, aberto)
    .map(o => `<option value="${o.chave}"${o.chave === aberto ? ' selected' : ''}>${o.nome}${o.vazio ? ' · vazio' : ''}</option>`)
    .join('');
}

/** Opções do menu agrupadas por ano, com o nome curto do mês (Jan, Fev…). */
export function gruposPorAno(opcoes) {
  const grupos = [];
  for (const o of opcoes) {
    const [a, m] = o.chave.split('-').map(Number);
    if (grupos.at(-1)?.ano !== a) grupos.push({ ano: a, meses: [] });
    grupos.at(-1).meses.push({ ...o, curto: MESES[m - 1].slice(0, 3) });
  }
  return grupos;
}
