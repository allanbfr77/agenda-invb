// Acesso aos dados da agenda: Supabase, com cache no navegador.
// Com ?mock na URL, usa os dados de tests/fixtures/2027.json em memória (para testes visuais).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const modoMock = new URLSearchParams(location.search).has('mock');
// A biblioteca do Supabase só é baixada quando precisa (admin). A página pública lê direto pela API REST.
let _cliente;
async function sb() {
  _cliente ??= import('https://esm.sh/@supabase/supabase-js@2').then(m => m.createClient(SUPABASE_URL, SUPABASE_ANON_KEY));
  return _cliente;
}

/** Leitura pública via PostgREST, sem biblioteca. */
async function lerRest(consulta) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${TABELA}?${consulta}`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

const TABELA = 'agenda_eventos';
const CAMPOS = 'id,data,ordem,programacao,horario,descricao,observacao,site_oficial';
const doisDig = n => String(n).padStart(2, '0');
const chaveCache = (ano, mes) => `agenda:${ano}-${doisDig(mes)}`;

// ── Mock ────────────────────────────────────────────────────────────────
let memoria = null;
async function mock() {
  if (!memoria) {
    const r = await fetch(new URL('../tests/fixtures/2027.json', import.meta.url));
    memoria = (await r.json()).map((e, i) => ({ id: i + 1, ...e }));
  }
  return memoria;
}
let proximoId = 100000;

function erroDe(resposta) {
  if (resposta.error) throw new Error(resposta.error.message);
  return resposta.data;
}

// ── Leitura ─────────────────────────────────────────────────────────────
/** Eventos do mês (1–12). Em falha de rede devolve o cache com doCache = true. */
export async function carregarMes(ano, mes) {
  const inicio = `${ano}-${doisDig(mes)}-01`;
  const fim = mes === 12 ? `${ano + 1}-01-01` : `${ano}-${doisDig(mes + 1)}-01`;
  try {
    let eventos;
    if (modoMock) eventos = (await mock()).filter(e => e.data >= inicio && e.data < fim);
    else {
      eventos = await lerRest(`select=${CAMPOS}&data=gte.${inicio}&data=lt.${fim}&order=data,ordem,id`);
    }
    try { localStorage.setItem(chaveCache(ano, mes), JSON.stringify(eventos)); } catch { /* sem espaço: segue */ }
    return { eventos, doCache: false };
  } catch (erro) {
    const salvo = localStorage.getItem(chaveCache(ano, mes));
    if (salvo) return { eventos: JSON.parse(salvo), doCache: true };
    throw erro;
  }
}

/** Eventos já salvos no navegador para o mês (para mostrar na hora), ou null. */
export function mesEmCache(ano, mes) {
  const salvo = localStorage.getItem(chaveCache(ano, mes));
  return salvo ? JSON.parse(salvo) : null;
}

/** Meses que têm algo cadastrado, 'AAAA-MM', em ordem. */
export async function mesesComDados() {
  try {
    const linhas = modoMock ? await mock() : await lerRest('select=data');
    const meses = [...new Set(linhas.map(l => l.data.slice(0, 7)))].sort();
    localStorage.setItem('agenda:meses', JSON.stringify(meses));
    return meses;
  } catch {
    return JSON.parse(localStorage.getItem('agenda:meses') || '[]');
  }
}

// ── Escrita (admin) ─────────────────────────────────────────────────────
const limpar = ev => ({
  data: ev.data,
  ordem: ev.ordem ?? 0,
  programacao: ev.programacao?.trim() || null,
  horario: ev.horario?.trim() || null,
  descricao: ev.descricao?.trim() || null,
  observacao: ev.observacao?.trim() || null,
});

/** Cria (sem id) ou atualiza (com id) um evento. Devolve o evento gravado. */
export async function salvarEvento(ev) {
  const dados = limpar(ev);
  if (modoMock) {
    const lista = await mock();
    if (ev.id) { const i = lista.findIndex(e => e.id === ev.id); lista[i] = { ...lista[i], ...dados }; return lista[i]; }
    const novo = { id: proximoId++, ...dados };
    lista.push(novo);
    return novo;
  }
  const cliente = await sb();
  const q = ev.id
    ? cliente.from(TABELA).update({ ...dados, atualizado_em: new Date().toISOString() }).eq('id', ev.id)
    : cliente.from(TABELA).insert(dados);
  return erroDe(await q.select(CAMPOS).single());
}

/** Marca ou desmarca a programação para aparecer no site oficial (invbotafogo.com.br). */
export async function marcarSiteOficial(id, valor) {
  if (modoMock) { const lista = await mock(); lista.find(e => e.id === id).site_oficial = valor; return; }
  erroDe(await (await sb()).from(TABELA).update({ site_oficial: valor }).eq('id', id));
}

export async function apagarEvento(id) {
  if (modoMock) { const lista = await mock(); lista.splice(lista.findIndex(e => e.id === id), 1); return; }
  erroDe(await (await sb()).from(TABELA).delete().eq('id', id));
}

/** Grava a nova ordem dos eventos de um dia: ids na ordem desejada. */
export async function reordenar(ids) {
  if (modoMock) { const lista = await mock(); ids.forEach((id, i) => { lista.find(e => e.id === id).ordem = i; }); return; }
  const cliente = await sb();
  for (const [i, id] of ids.entries()) erroDe(await cliente.from(TABELA).update({ ordem: i }).eq('id', id));
}

/** Troca a agenda inteira de um ano. Devolve quantos eventos gravou. */
export async function substituirAno(ano, eventos) {
  if (modoMock) {
    const lista = await mock();
    const resto = lista.filter(e => !e.data.startsWith(ano + '-'));
    memoria = [...resto, ...eventos.map(e => ({ id: proximoId++, ...limpar(e) }))];
    return eventos.length;
  }
  return erroDe(await (await sb()).rpc('agenda_substituir_ano', { p_ano: ano, p_eventos: eventos.map(limpar) }));
}

// ── Sessão ──────────────────────────────────────────────────────────────
// No modo de teste: qualquer senha entra, menos "errada"; e-mail começando com "nao" não é admin.
export async function entrar(email, senha) {
  if (modoMock) {
    if (senha === 'errada') throw new Error('E-mail ou senha incorretos.');
    sessionStorage.setItem('mock:email', email);
    return { email };
  }
  const { data, error } = await (await sb()).auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error('E-mail ou senha incorretos.');
  return data.user;
}

export async function sair() {
  if (modoMock) sessionStorage.removeItem('mock:email');
  else await (await sb()).auth.signOut();
}

export async function sessaoAtual() {
  if (modoMock) { const email = sessionStorage.getItem('mock:email'); return email ? { email } : null; }
  const { data } = await (await sb()).auth.getSession();
  return data.session?.user ?? null;
}

/** A conta logada está na lista de administradores? */
export async function ehAdmin() {
  if (modoMock) return !sessionStorage.getItem('mock:email')?.startsWith('nao');
  const { data, error } = await (await sb()).rpc('eh_admin');
  return !error && data === true;
}
