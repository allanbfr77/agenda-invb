// Menu de meses do título: painel próprio (no lugar do <select> nativo).
// Listbox com grupos por ano; setas movem o foco, Enter escolhe, Esc fecha.
import { opcoesDeMes, gruposPorAno, mesInicial, INICIO_AGENDA } from './seletor-mes.js';

const doisDig = n => String(n).padStart(2, '0');

/** Mês na mesma coluna, na linha de baixo (dir 1) ou de cima (-1), mesmo atravessando o ano. */
function vertical(lista, atual, dir) {
  if (!atual) return lista[0];
  const r = atual.getBoundingClientRect();
  return lista
    .map(el => ({ el, q: el.getBoundingClientRect() }))
    .filter(({ q }) => Math.abs(q.left - r.left) < 4 && (q.top - r.top) * dir > 4)
    .sort((a, b) => (a.q.top - b.q.top) * dir)[0]?.el;
}

/**
 * Liga o botão do título ao painel. `aoEscolher(ano, mes)` é chamado com o mês escolhido.
 * Devolve `desenhar(mesesComDados, ano, mes)`, para atualizar as opções.
 */
export function criarMenuMeses(botao, painel, aoEscolher, inicio = INICIO_AGENDA) {
  const itens = () => [...painel.querySelectorAll('[role="option"]')];
  const aberto = () => botao.getAttribute('aria-expanded') === 'true';

  function desenhar(mesesComDados, ano, mes) {
    const atual = `${ano}-${doisDig(mes)}`;
    const opcoes = opcoesDeMes(mesInicial(new Date(), inicio), mesesComDados, atual);
    const varios = new Set(opcoes.map(o => o.chave.slice(0, 4))).size > 1;
    painel.innerHTML = gruposPorAno(opcoes).map(g => `
      <div class="menu-meses__ano" role="group" aria-labelledby="menu-ano-${g.ano}">
        <div class="menu-meses__titulo" id="menu-ano-${g.ano}">${g.ano}</div>
        <div class="menu-meses__grade">${g.meses.map(m => `
          <div role="option" class="menu-meses__mes${m.vazio ? ' vazio' : ''}" id="mes-${m.chave}" data-chave="${m.chave}"
            tabindex="-1" aria-selected="${m.chave === atual}"
            aria-label="${m.nome}${m.vazio ? ', sem programação' : ''}">${m.curto}</div>`).join('')}
        </div>
      </div>`).join('');
    painel.classList.toggle('varios-anos', varios);
  }

  function posicionar() {
    // Logo abaixo do título, sem sair da tela.
    const base = painel.offsetParent.getBoundingClientRect();
    const b = botao.getBoundingClientRect();
    painel.style.top = `${b.bottom - base.top + 10}px`;
    const min = 12 - base.left;
    const max = document.documentElement.clientWidth - 12 - painel.offsetWidth - base.left;
    painel.style.left = `${Math.max(min, Math.min(b.left - base.left, max))}px`;
  }

  function abrir() {
    painel.hidden = false;
    botao.setAttribute('aria-expanded', 'true');
    posicionar();
    (painel.querySelector('[aria-selected="true"]') || itens()[0])?.focus();
    document.addEventListener('pointerdown', foraDoMenu, true);
  }

  function fechar(devolverFoco = true) {
    if (!aberto()) return;
    painel.hidden = true;
    botao.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', foraDoMenu, true);
    if (devolverFoco) botao.focus({ preventScroll: true });
  }

  function foraDoMenu(e) {
    if (!painel.contains(e.target) && !botao.contains(e.target)) fechar(false);
  }

  function escolher(el) {
    const [a, m] = el.dataset.chave.split('-').map(Number);
    fechar();
    aoEscolher(a, m);
  }

  botao.addEventListener('click', () => (aberto() ? fechar() : abrir()));
  botao.addEventListener('keydown', e => {
    if (['ArrowDown', 'ArrowUp'].includes(e.key) && !aberto()) { e.preventDefault(); abrir(); }
  });

  painel.addEventListener('click', e => {
    const el = e.target.closest('[role="option"]');
    if (el) escolher(el);
  });

  painel.addEventListener('keydown', e => {
    const lista = itens();
    const i = lista.indexOf(document.activeElement);
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (passo !== undefined) {
      e.preventDefault();
      lista[Math.min(lista.length - 1, Math.max(0, i + passo))]?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      vertical(lista, lista[i], e.key === 'ArrowDown' ? 1 : -1)?.focus();
    } else if (e.key === 'Home') { e.preventDefault(); lista[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); lista.at(-1)?.focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (lista[i]) escolher(lista[i]); }
    else if (e.key === 'Escape') { e.preventDefault(); fechar(); }
    else if (e.key === 'Tab') fechar(false);
    e.stopPropagation();
  });

  window.addEventListener('resize', () => { if (aberto()) posicionar(); });

  return { desenhar, fechar, aberto };
}
