// Área de admin: login, editor do mês e importação.
import { MESES, isoData } from './formato.js';
import { agruparPorDia } from './agenda.js';
import { mesInicial, INICIO_ADMIN } from './seletor-mes.js';
import { criarMenuMeses } from './menu-meses.js';
import {
  carregarMes, mesesComDados, salvarEvento, apagarEvento, reordenar, marcarSiteOficial,
  entrar, sair, sessaoAtual, ehAdmin,
} from './dados.js';
import { prepararEvento, mover, sugestoes } from './admin-logica.js';
import { configurarImportacao } from './tela-importar.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const doisDig = n => String(n).padStart(2, '0');
const agora = new Date();
const hojeIso = isoData(new Date(Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate())));

const estado = { ano: 0, mes: 0, eventos: [], meses: [], pedido: 0, editando: null };

// ── Telas ───────────────────────────────────────────────────────────────
function mostrar(tela) {
  for (const t of ['login', 'negado', 'editor', 'importar']) $('tela-' + t).hidden = t !== tela;
  $('tela-carregando').hidden = true;
  $('topo-acoes').hidden = tela === 'login' || tela === 'negado';
  scrollTo(0, 0);
}

let toastT;
function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('mostrar');
  clearTimeout(toastT);
  toastT = setTimeout(() => $('toast').classList.remove('mostrar'), 2600);
}

function confirmar(texto) {
  return new Promise(ok => {
    const dlg = $('dlg-confirmar');
    $('dlg-confirmar-texto').textContent = texto;
    const fim = r => () => { dlg.close(); ok(r); };
    $('conf-sim').onclick = fim(true);
    $('conf-nao').onclick = fim(false);
    dlg.oncancel = () => ok(false);
    dlg.showModal();
  });
}

// ── Sessão ──────────────────────────────────────────────────────────────
async function verificarConta(usuario) {
  if (!(await ehAdmin())) {
    $('negado-email').textContent = usuario.email;
    mostrar('negado');
    return;
  }
  mostrar('editor');
  estado.meses = await mesesComDados();
  const m = location.hash.match(/^#(\d{4})-(\d{2})$/);
  if (m) irPara(Number(m[1]), Number(m[2]));
  else { const [a, mm] = mesInicial(new Date(), INICIO_ADMIN).split('-').map(Number); irPara(a, mm); }
}

$('form-login').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('login-email').value.trim(), senha = $('login-senha').value;
  $('login-erro').hidden = true;
  if (!email || !senha) { $('login-erro').textContent = 'Preencha e-mail e senha.'; $('login-erro').hidden = false; return; }
  $('login-btn').disabled = true;
  $('login-btn').textContent = 'Entrando…';
  try {
    const usuario = await entrar(email, senha);
    $('login-senha').value = '';
    await verificarConta(usuario);
  } catch (err) {
    $('login-erro').textContent = err.message || 'E-mail ou senha incorretos.';
    $('login-erro').hidden = false;
  } finally {
    $('login-btn').disabled = false;
    $('login-btn').textContent = 'Entrar';
  }
});

async function fazerSair() {
  await sair();
  mostrar('login');
  $('login-email').focus();
}
$('btn-sair').addEventListener('click', fazerSair);
$('negado-sair').addEventListener('click', fazerSair);

// ── Editor do mês ───────────────────────────────────────────────────────
function htmlEvento(ev, i, total) {
  const titulo = ev.programacao || ev.descricao;
  return `<div class="ev">
    <button class="ev__texto" data-acao="editar" data-id="${ev.id}" aria-label="Editar ${esc(titulo)}">
      <span class="ev__linha"><span class="ev__prog">${esc(titulo)}</span>${ev.horario ? `<span class="ev__hora">${esc(ev.horario)}</span>` : ''}</span>
      ${ev.programacao && ev.descricao ? `<span class="ev__desc">${esc(ev.descricao)}</span>` : ''}
      ${ev.observacao ? `<span class="ev__obs">${esc(ev.observacao)}</span>` : ''}
    </button>
    <span class="ev__botoes">
      <label class="site-oficial" title="Mostrar no site oficial (invbotafogo.com.br)">
        <input type="checkbox" data-site="${ev.id}" ${ev.site_oficial ? 'checked' : ''}
          aria-label="Mostrar ${esc(titulo)} de ${ev.data.slice(8)}/${ev.data.slice(5, 7)} no site oficial" />
        <span aria-hidden="true">Site</span>
      </label>
      <button class="icone" data-acao="subir" data-id="${ev.id}" aria-label="Subir" ${i === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
      <button class="icone" data-acao="descer" data-id="${ev.id}" aria-label="Descer" ${i === total - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
      <button class="icone apagar" data-acao="apagar" data-id="${ev.id}" aria-label="Apagar"><i class="fa-regular fa-trash-can"></i></button>
    </span>
  </div>`;
}

function desenharResumo() {
  const dias = new Set(estado.eventos.map(e => e.data)).size;
  const itens = estado.eventos.length;
  const noSite = estado.eventos.filter(e => e.site_oficial).length;
  $('resumo').innerHTML = `<b>${dias}</b> ${dias === 1 ? 'dia' : 'dias'} com programação · <b>${itens}</b> ${itens === 1 ? 'item' : 'itens'} · <b>${noSite}</b> no site oficial`;
}

function desenhar() {
  const { ano, mes } = estado;
  const dias = agruparPorDia(estado.eventos, ano, mes, { incluirVazios: true });
  $('titulo').innerHTML = `${MESES[mes - 1]} <small>${ano}</small>`;
  desenharResumo();
  $('lista').innerHTML = dias.map(d => {
    const cls = ['linha-dia', d.fimDeSemana && 'fds', !d.itens.length && 'vazio', d.iso === hojeIso && 'hoje'].filter(Boolean).join(' ');
    return `<article class="${cls}">
      <div class="data"><span class="num">${d.dia}</span><span class="dow">${d.dowCurto}</span></div>
      <div class="linha-dia__corpo">
        ${d.itens.map((ev, i) => htmlEvento(ev, i, d.itens.length)).join('')}
        <button class="adicionar" data-acao="adicionar" data-iso="${d.iso}"><i class="fa-solid fa-plus"></i> adicionar</button>
      </div>
    </article>`;
  }).join('');
}

const menuMeses = criarMenuMeses($('btn-meses'), $('menu-meses'), (a, m) => irPara(a, m), INICIO_ADMIN);
function desenharMeses() {
  $('meses-rotulo').textContent = `${MESES[estado.mes - 1]} ${estado.ano}`;
  menuMeses.desenhar(estado.meses, estado.ano, estado.mes);
}

async function irPara(ano, mes) {
  const [ia, im] = INICIO_ADMIN.split('-').map(Number);
  if (ano * 12 + mes < ia * 12 + im) { ano = ia; mes = im; }
  estado.ano = ano; estado.mes = mes;
  $('anterior').disabled = ano === ia && mes === im;
  const pedido = ++estado.pedido;
  history.replaceState(null, '', `${location.pathname}${location.search}#${ano}-${doisDig(mes)}`);
  desenharMeses();
  $('lista').innerHTML = '<div class="carregando"></div><div class="carregando"></div>';
  try {
    const { eventos, doCache } = await carregarMes(ano, mes);
    if (pedido !== estado.pedido) return;
    estado.eventos = eventos;
    $('aviso').hidden = !doCache;
    $('aviso').textContent = doCache ? 'Sem conexão com o banco. Mostrando a última versão salva; alterações podem não ser gravadas.' : '';
    desenhar();
  } catch {
    if (pedido !== estado.pedido) return;
    estado.eventos = [];
    $('aviso').hidden = false;
    $('aviso').textContent = 'Não foi possível carregar este mês. Verifique a internet e tente de novo.';
    $('lista').innerHTML = '';
  }
}

async function recarregar() {
  estado.meses = await mesesComDados();
  await irPara(estado.ano, estado.mes);
}

function andar(passo) {
  let { ano, mes } = estado;
  mes += passo;
  if (mes < 1) { mes = 12; ano--; }
  if (mes > 12) { mes = 1; ano++; }
  irPara(ano, mes);
}

// ── Formulário ──────────────────────────────────────────────────────────
function preencherSugestoes() {
  const todos = [...estado.eventos];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (/^agenda:\d{4}-\d{2}$/.test(k)) { try { todos.push(...JSON.parse(localStorage.getItem(k))); } catch { /* ignora */ } }
  }
  const s = sugestoes(todos);
  $('sug-prog').innerHTML = s.programacoes.map(v => `<option value="${esc(v)}">`).join('');
  $('sug-hora').innerHTML = s.horarios.map(v => `<option value="${esc(v)}">`).join('');
}

function abrirFormulario(ev) {
  estado.editando = ev;
  preencherSugestoes();
  $('dlg-evento-titulo').textContent = ev.id ? 'Editar programação' : 'Nova programação';
  $('ev-data').value = ev.data;
  $('ev-prog').value = ev.programacao || '';
  $('ev-hora').value = ev.horario || '';
  $('ev-desc').value = ev.descricao || '';
  $('ev-obs').value = ev.observacao || '';
  $('ev-erro').hidden = true;
  $('dlg-evento').showModal();
  (ev.id ? $('ev-prog') : $('ev-prog')).focus();
}

const doDia = iso => estado.eventos.filter(e => e.data === iso).sort((a, b) => (a.ordem - b.ordem) || (a.id - b.id));

$('form-evento').addEventListener('submit', async e => {
  e.preventDefault();
  const base = estado.editando;
  let ev;
  try {
    ev = prepararEvento({
      id: base.id, data: $('ev-data').value,
      programacao: $('ev-prog').value, horario: $('ev-hora').value, descricao: $('ev-desc').value,
      observacao: $('ev-obs').value,
    });
  } catch (err) {
    $('ev-erro').textContent = err.message;
    $('ev-erro').hidden = false;
    return;
  }
  // Item novo, ou que mudou de dia, vai para o fim do dia.
  ev.ordem = base.id && base.data === ev.data ? base.ordem : doDia(ev.data).length;
  $('ev-salvar').disabled = true;
  try {
    await salvarEvento(ev);
    $('dlg-evento').close();
    toast('Salvo');
    const [a, m] = ev.data.split('-').map(Number);
    if (a !== estado.ano || m !== estado.mes) { estado.meses = await mesesComDados(); irPara(a, m); }
    else await recarregar();
  } catch (err) {
    $('ev-erro').textContent = `Não foi possível salvar. (${err.message})`;
    $('ev-erro').hidden = false;
  } finally {
    $('ev-salvar').disabled = false;
  }
});
$('ev-cancelar').addEventListener('click', () => $('dlg-evento').close());

// ── Ações da lista ──────────────────────────────────────────────────────
$('lista').addEventListener('click', async e => {
  const b = e.target.closest('[data-acao]');
  if (!b) return;
  const acao = b.dataset.acao;
  if (acao === 'adicionar') return abrirFormulario({ data: b.dataset.iso });
  const ev = estado.eventos.find(x => x.id === Number(b.dataset.id));
  if (!ev) return;
  if (acao === 'editar') return abrirFormulario(ev);
  try {
    if (acao === 'apagar') {
      const nome = ev.programacao || ev.descricao;
      if (!(await confirmar(`Apagar "${nome}" de ${ev.data.slice(8)}/${ev.data.slice(5, 7)}? Isso não pode ser desfeito.`))) return;
      await apagarEvento(ev.id);
      toast('Apagado');
    } else {
      const ids = doDia(ev.data).map(x => x.id);
      const nova = mover(ids, ev.id, acao === 'subir' ? -1 : 1);
      await reordenar(nova);
      toast('Ordem salva');
    }
    await recarregar();
  } catch (err) {
    toast(`Não foi possível gravar: ${err.message}`);
  }
});

// Caixinha "Site": grava na hora; se falhar, volta ao estado anterior.
$('lista').addEventListener('change', async e => {
  const caixa = e.target.closest('input[data-site]');
  if (!caixa) return;
  const ev = estado.eventos.find(x => x.id === Number(caixa.dataset.site));
  if (!ev) return;
  caixa.disabled = true;
  try {
    await marcarSiteOficial(ev.id, caixa.checked);
    ev.site_oficial = caixa.checked;
    toast(caixa.checked ? 'Vai aparecer no site oficial' : 'Saiu do site oficial');
    desenharResumo();
  } catch (err) {
    caixa.checked = !caixa.checked;
    toast(`Não foi possível gravar: ${err.message}`);
  } finally {
    caixa.disabled = false;
  }
});

window.addEventListener('hashchange', () => {
  const m = location.hash.match(/^#(\d{4})-(\d{2})$/);
  if (m && !$('tela-editor').hidden && (Number(m[1]) !== estado.ano || Number(m[2]) !== estado.mes)) irPara(Number(m[1]), Number(m[2]));
});
$('anterior').addEventListener('click', () => andar(-1));
$('proximo').addEventListener('click', () => andar(1));

// ── Importação ──────────────────────────────────────────────────────────
const abrirImportacao = configurarImportacao({
  toast,
  aoVoltar: () => mostrar('editor'),
  aoTerminar: async ano => {
    mostrar('editor');
    estado.meses = await mesesComDados();
    irPara(ano, 1);
  },
});
$('btn-importar').addEventListener('click', () => { abrirImportacao(); mostrar('importar'); });

// ── Início ──────────────────────────────────────────────────────────────
(async function iniciar() {
  const usuario = await sessaoAtual();
  if (!usuario) { mostrar('login'); return; }
  await verificarConta(usuario);
})();
