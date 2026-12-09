// Página pública: agenda do mês, navegação, modo compacto e ações.
import { MESES, isoData } from './formato.js';
import { agruparPorDia, compactar, mesPadrao } from './agenda.js';
import { carregarMes, mesEmCache, mesesComDados } from './dados.js';
import { textoWhatsApp, arquivoIcs, compartilharOuBaixar } from './compartilhar.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hojeIso = isoData(new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())));

const estado = {
  ano: 0, mes: 0,
  compacto: localStorage.getItem('agenda:compacto') === '1',
  dias: [],
  meses: [],
  pedido: 0,
};

// ── Desenho ─────────────────────────────────────────────────────────────
function htmlItem(it) {
  const hora = it.horario ? `<span class="hora">${esc(it.horario)}</span>` : '';
  const prog = it.programacao ? `<div class="prog">${esc(it.programacao)}</div>` : '';
  const pil = it.descricao
    ? (it.programacao ? `<span class="pilula">${esc(it.descricao)}</span>` : `<div class="prog">${esc(it.descricao)}</div>`)
    : '';
  return `<li class="item${it.horario ? '' : ' sem-hora'}">${hora}<div>${prog}${pil}</div></li>`;
}

function htmlDia(d) {
  const classes = ['dia', d.fimDeSemana && 'fds', d.soDescricao && 'nota'].filter(Boolean).join(' ');
  const hoje = d.iso === hojeIso ? '<span class="hoje-selo">HOJE</span>' : '';
  return `<article class="${classes}">
    <div class="data"><span class="num">${d.dia}</span><span class="dow">${d.dowCurto}</span>${hoje}</div>
    <ul class="itens">${d.itens.map(htmlItem).join('')}</ul>
  </article>`;
}

function htmlFixos(fixos) {
  return `<h2 class="secao-titulo">Toda semana</h2>
  <div class="fixos">${fixos.map(g => `
    <div class="fixo">
      <div class="fixo__dia">${esc(g.nome)}</div>
      <ul class="fixo__lista">${g.itens.map(it => `
        <li><span class="hora">${esc(it.horario)}</span><span class="prog">${esc(it.programacao)}</span>
        ${it.exceto.length ? `<span class="exceto">exceto ${esc(it.exceto.join(', '))}</span>` : ''}</li>`).join('')}
      </ul>
    </div>`).join('')}
  </div>`;
}

function desenhar() {
  const { ano, mes, dias } = estado;
  $('titulo').innerHTML = `${MESES[mes - 1]} <small>${ano}</small>`;
  document.title = `Agenda · ${MESES[mes - 1]} ${ano} · Nova Vida Botafogo`;
  $('compacto').checked = estado.compacto;

  const itens = dias.reduce((n, d) => n + d.itens.length, 0);
  $('resumo').innerHTML = itens
    ? `<b>${dias.length}</b> ${dias.length === 1 ? 'dia' : 'dias'} · <b>${itens}</b> ${itens === 1 ? 'programação' : 'programações'}`
    : '';

  for (const b of ['btn-imagem', 'btn-texto', 'btn-ics']) {
    $(b).disabled = !itens;
    $(b).title = itens ? '' : 'Nenhuma programação neste mês';
  }

  if (!itens) {
    $('conteudo').innerHTML = `<div class="vazio-msg"><i class="fa-regular fa-calendar"></i>Nenhuma programação neste mês.</div>`;
    return;
  }
  if (estado.compacto) {
    const { fixos, outros } = compactar(dias);
    if (fixos.length) {
      $('conteudo').innerHTML = htmlFixos(fixos)
        + (outros.length ? `<h2 class="secao-titulo" style="margin-top:24px">Outros eventos</h2><div class="dias" style="margin-top:12px">${outros.map(htmlDia).join('')}</div>` : '');
      return;
    }
  }
  $('conteudo').innerHTML = `<div class="dias">${dias.map(htmlDia).join('')}</div>`;
}

function desenharMeses() {
  const { ano, mes } = estado;
  $('meses').innerHTML = MESES.map((nome, i) => {
    const chave = `${ano}-${String(i + 1).padStart(2, '0')}`;
    const vazio = !estado.meses.includes(chave);
    return `<button class="mes-chip${vazio ? ' vazio' : ''}" data-mes="${i + 1}" aria-current="${i + 1 === mes}">${nome.slice(0, 3)}</button>`;
  }).join('');
  const atual = $('meses').querySelector('[aria-current="true"]');
  if (atual) $('meses').scrollTo({ left: atual.offsetLeft - ($('meses').clientWidth - atual.offsetWidth) / 2, behavior: 'smooth' });
}

function mostrarAviso(texto) {
  $('aviso').hidden = !texto;
  $('aviso').textContent = texto || '';
}

// ── Navegação ───────────────────────────────────────────────────────────
async function irPara(ano, mes) {
  estado.ano = ano; estado.mes = mes;
  const pedido = ++estado.pedido;
  history.replaceState(null, '', `${location.pathname}${location.search}#${ano}-${String(mes).padStart(2, '0')}`);
  desenharMeses();

  const cache = mesEmCache(ano, mes);
  if (cache) { estado.dias = agruparPorDia(cache, ano, mes); desenhar(); }
  else $('conteudo').innerHTML = '<div class="dias"><div class="carregando"></div><div class="carregando"></div></div>';

  try {
    const { eventos, doCache } = await carregarMes(ano, mes);
    if (pedido !== estado.pedido) return;
    estado.dias = agruparPorDia(eventos, ano, mes);
    mostrarAviso(doCache ? 'Sem conexão com a agenda agora. Mostrando a última versão salva neste aparelho.' : '');
    desenhar();
  } catch {
    if (pedido !== estado.pedido) return;
    estado.dias = [];
    mostrarAviso('Não foi possível carregar a agenda agora. Verifique a internet e tente de novo.');
    $('conteudo').innerHTML = '';
    for (const b of ['btn-imagem', 'btn-texto', 'btn-ics']) $(b).disabled = true;
  }
}

function andar(passo) {
  let { ano, mes } = estado;
  mes += passo;
  if (mes < 1) { mes = 12; ano--; }
  if (mes > 12) { mes = 1; ano++; }
  irPara(ano, mes);
}

// ── Ações ───────────────────────────────────────────────────────────────
let toastT;
function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('mostrar');
  clearTimeout(toastT);
  toastT = setTimeout(() => $('toast').classList.remove('mostrar'), 2600);
}

const nomeArquivo = ext => `agenda-${MESES[estado.mes - 1].toLowerCase()}-${estado.ano}.${ext}`;

async function gerarImagem() {
  const btn = $('btn-imagem');
  btn.disabled = true;
  try {
    const { gerarImagem } = await import('./imagem.js');
    const { blob, legivel } = await gerarImagem(estado.dias, { ano: estado.ano, mes: estado.mes, compacto: estado.compacto });
    if (!legivel) toast('O mês está muito cheio para uma imagem bem legível. Tente o modo compacto.');
    const r = await compartilharOuBaixar(blob, nomeArquivo('png'));
    if (r === 'baixado' && legivel) toast('Imagem salva');
  } catch (e) {
    console.error(e);
    toast('Não foi possível gerar a imagem.');
  } finally {
    btn.disabled = false;
  }
}

async function copiarTexto() {
  const texto = textoWhatsApp(estado.dias, estado.ano, estado.mes, estado.compacto);
  try {
    await navigator.clipboard.writeText(texto);
    toast('Texto copiado. É só colar no WhatsApp.');
  } catch {
    await compartilharOuBaixar(new Blob([texto], { type: 'text/plain' }), nomeArquivo('txt'));
  }
}

async function baixarIcs() {
  const ics = arquivoIcs(estado.dias, estado.ano, estado.mes);
  await compartilharOuBaixar(new Blob([ics], { type: 'text/calendar' }), nomeArquivo('ics'));
}

// ── Início ──────────────────────────────────────────────────────────────
$('anterior').addEventListener('click', () => andar(-1));
$('proximo').addEventListener('click', () => andar(1));
$('meses').addEventListener('click', e => {
  const b = e.target.closest('[data-mes]');
  if (b) irPara(estado.ano, Number(b.dataset.mes));
});
$('compacto').addEventListener('change', e => {
  estado.compacto = e.target.checked;
  localStorage.setItem('agenda:compacto', estado.compacto ? '1' : '0');
  desenhar();
});
$('btn-imagem').addEventListener('click', gerarImagem);
$('btn-texto').addEventListener('click', copiarTexto);
$('btn-ics').addEventListener('click', baixarIcs);
window.addEventListener('hashchange', () => {
  const m = location.hash.match(/^#(\d{4})-(\d{2})$/);
  if (m && (Number(m[1]) !== estado.ano || Number(m[2]) !== estado.mes)) irPara(Number(m[1]), Number(m[2]));
});
document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea')) return;
  if (e.key === 'ArrowLeft') andar(-1);
  if (e.key === 'ArrowRight') andar(1);
});

(async function iniciar() {
  $('ano-rodape').textContent = new Date().getFullYear();
  const pedidoNaUrl = location.hash.match(/^#(\d{4})-(\d{2})$/);
  if (pedidoNaUrl) {
    irPara(Number(pedidoNaUrl[1]), Number(pedidoNaUrl[2]));
    estado.meses = await mesesComDados();
    desenharMeses();
    return;
  }
  estado.meses = JSON.parse(localStorage.getItem('agenda:meses') || '[]');
  const [a, m] = mesPadrao(estado.meses, new Date()).split('-').map(Number);
  irPara(a, m);
  estado.meses = await mesesComDados();
  const [a2, m2] = mesPadrao(estado.meses, new Date()).split('-').map(Number);
  if (a2 !== estado.ano || m2 !== estado.mes) irPara(a2, m2);
  else desenharMeses();
})();
