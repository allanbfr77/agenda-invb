// Imagem do mês para o WhatsApp: 1080 × 1920, uma só, só datas com algo cadastrado.
// Uma coluna de cartões, com colunas internas fixas: data, horário e título + observações.
import { MESES } from './formato.js';
import { compactar } from './agenda.js';

const W = 1080, H = 1920, HEAD = 210, FOOT = 122, P = 34, ESCALA = 2;
const TOPO = HEAD + 28, AREA = H - FOOT - 28 - TOPO;
const K_MAX = 1, K_MIN = 0.45, K_LEGIVEL = 0.55;
const TETO = 130;      // altura máxima de um cartão comum quando sobra espaço
const PESO_OBS = 1.25; // cartões com rótulo e explicação ficam um pouco mais altos

// Colunas internas do cartão (fixas, em px)
const CW = W - 2 * P, DATA_W = 136, HORA_X = DATA_W + 28, HORA_W = 250, TIT_X = HORA_X + HORA_W, TIT_W = CW - TIT_X - 28;

const COR = {
  escuro: '#14100b', ouro: '#e0b232', ouroTinta: '#8a6508', fundo: '#f7f5ef', bege: '#f1ede1',
  tinta: '#14100b', rotulo: '#3d382f', explicacao: '#6d675c', linha: '#ece7dc', tracejado: '#c9a64a',
};

// ── Layout (puro) ───────────────────────────────────────────────────────
/**
 * Alturas finais dos cartões: dividem a `area`, cada um com `peso` (1 ou mais), nunca menos que o
 * conteúdo (`naturais`) e no máximo `teto`·peso quando sobra espaço. Devolve { alturas, sobra }.
 */
export function distribuirAlturas(naturais, pesos, area, gap, teto = TETO) {
  const n = naturais.length;
  if (!n) return { alturas: [], sobra: area };
  const em = b => naturais.map((h, i) => Math.max(h, b * pesos[i]));
  const total = b => em(b).reduce((s, h) => s + h, 0) + gap * (n - 1);
  let b = teto;
  if (total(teto) > area) {
    let lo = 0, hi = teto;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (total(m) > area) hi = m; else lo = m; }
    b = lo;
  }
  const alturas = em(b);
  return { alturas, sobra: Math.max(0, area - total(b)) };
}

/**
 * Maior escala k (de 1 a 0.45, passo 0.02) em que tudo cabe sem cortar e sem partir palavras.
 * medir(k) → { fixH, alturas, estoura, gap }.
 */
export function escolherEscala(medir, area = AREA) {
  for (let i = 0; ; i++) {
    const k = Math.max(K_MIN, Math.round(K_MAX * 100 - 2 * i) / 100);
    const m = medir(k);
    const total = m.fixH + m.alturas.reduce((s, h) => s + h, 0) + m.gap * Math.max(0, m.alturas.length - 1);
    if ((!m.estoura && total <= area) || k <= K_MIN) return { ...m, k, legivel: k >= K_LEGIVEL };
  }
}

// ── Texto ───────────────────────────────────────────────────────────────
const fonte = (ctx, peso, px) => { ctx.font = `${peso} ${px}px "Montserrat", system-ui, sans-serif`; };
const espaco = (ctx, px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; };
const palavras = t => String(t).split(/\s+/).filter(Boolean);

/** Quebra por espaços; nunca hifeniza nem parte uma palavra. */
export function quebrar(ctx, texto, max) {
  const linhas = [];
  let atual = '';
  for (const p of palavras(texto)) {
    const t = atual ? atual + ' ' + p : p;
    if (!atual || ctx.measureText(t).width <= max) atual = t;
    else { linhas.push(atual); atual = p; }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/** Alguma palavra sozinha é mais larga que a coluna? (aí a escala precisa diminuir) */
export function palavraLarga(ctx, texto, max) {
  return palavras(texto).some(p => ctx.measureText(p).width > max);
}

function ret(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else {
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
}

// ── Medidas ─────────────────────────────────────────────────────────────
/** Título, rótulo e explicação: num dia só com rótulo (Feriado…), o rótulo é o título. */
// Na imagem, todo o texto vai em caixa alta.
const alta = t => (t ? String(t).toLocaleUpperCase('pt-BR') : '');
const titulo = it => alta(it.programacao || it.descricao);
const rotulo = it => alta(it.programacao && it.descricao);
const explicacao = it => alta(it.observacao);

const tipos = k => ({
  titulo: [600, 32 * k, 37 * k], hora: [600, 30 * k, 36 * k],
  rotulo: [600, 24 * k, 28 * k], explicacao: [400, 22 * k, 26 * k],
});

/** Mede um bloco de texto: { linhas, h, estoura }. */
function bloco(ctx, [peso, px, lh], texto, max) {
  if (!texto) return { linhas: [], h: 0, estoura: false, px, lh, peso };
  fonte(ctx, peso, px);
  const linhas = quebrar(ctx, texto, max);
  return { linhas, h: linhas.length * lh, estoura: palavraLarga(ctx, texto, max), px, lh, peso };
}

function medirDia(ctx, d, k) {
  const T = tipos(k), pad = 14 * k, entre = 14 * k;
  let h = 0, estoura = false;
  const itens = d.itens.map((it, i) => {
    if (i) h += entre;
    const y = h;
    const tl = bloco(ctx, T.titulo, titulo(it), TIT_W);
    const rl = bloco(ctx, T.rotulo, rotulo(it), TIT_W);
    const el = bloco(ctx, T.explicacao, explicacao(it), TIT_W);
    const hl = bloco(ctx, T.hora, it.horario, HORA_W - 24);
    const texto = tl.h + (rl.h ? 4 * k + rl.h : 0) + (el.h ? 2 * k + el.h : 0);
    h += Math.max(texto, hl.h);
    estoura ||= tl.estoura || rl.estoura || el.estoura || hl.estoura;
    return { tl, rl, el, hl, y };
  });
  const natural = Math.max(h + 2 * pad, 84 * k, 54);
  const peso = d.itens.some(it => explicacao(it)) ? PESO_OBS : 1;
  return { d, itens, conteudo: h, natural, peso, estoura, k };
}

function medirFixos(ctx, fixos, k, temOutros) {
  const IN = 26 * k, NOME_W = HORA_X - 28 + 64 - 20;
  const T = tipos(k);
  let h = IN + 18 * k + 24 * k, estoura = false;
  const grupos = fixos.map((g, gi) => {
    if (gi) h += 26 * k;
    const gy = h;
    const itens = g.itens.map((it, ii) => {
      if (ii) h += 12 * k;
      const tl = bloco(ctx, T.titulo, alta(it.programacao), TIT_W);
      estoura ||= tl.estoura;
      const y = h;
      h += tl.h + (it.exceto.length ? 28 * k : 0);
      return { it, tl, y };
    });
    return { g, gy, itens };
  });
  h += IN - 6 * k;
  const total = h + (temOutros ? 20 * k + 24 * k + 14 * k : 0);
  return { grupos, h, total, IN, NOME_W, estoura, k };
}

// ── Desenho ─────────────────────────────────────────────────────────────
function sombra(ctx) { ctx.shadowColor = 'rgba(20,16,11,.07)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5; }

function linhas(ctx, b, x, y, cor) {
  if (!b.linhas.length) return;
  fonte(ctx, b.peso, b.px); ctx.fillStyle = cor;
  b.linhas.forEach((l, j) => ctx.fillText(l, x, y + j * b.lh));
}

function desenharFixos(ctx, m, x, y) {
  const k = m.k;
  ctx.save(); sombra(ctx); ret(ctx, x, y, CW, m.h, 16); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  ctx.save(); ret(ctx, x, y, CW, m.h, 16); ctx.clip(); ctx.fillStyle = COR.ouro; ctx.fillRect(x, y, CW, 6); ctx.restore();
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  fonte(ctx, 700, 17 * k); espaco(ctx, 4 * k); ctx.fillStyle = COR.ouroTinta;
  ctx.fillText('TODA SEMANA', x + m.IN, y + m.IN); espaco(ctx, 0);
  m.grupos.forEach((g, gi) => {
    if (gi) { ctx.fillStyle = COR.linha; ctx.fillRect(x + m.IN, y + g.gy - 13 * k, CW - 2 * m.IN, 1); }
    fonte(ctx, 700, 28 * k); ctx.fillStyle = COR.tinta; ctx.fillText(alta(g.g.nome), x + m.IN, y + g.gy + 2 * k);
    for (const r of g.itens) {
      fonte(ctx, 600, 30 * k); ctx.fillStyle = COR.ouroTinta; ctx.fillText(r.it.horario, x + HORA_X + 64 - 20, y + r.y + 2 * k);
      linhas(ctx, r.tl, x + TIT_X, y + r.y, COR.tinta);
      if (r.it.exceto.length) {
        fonte(ctx, 400, 20 * k); ctx.fillStyle = COR.explicacao;
        ctx.fillText(alta('exceto ' + r.it.exceto.join(', ')), x + TIT_X, y + r.y + r.tl.h + 4 * k);
      }
    }
  });
}

function cartao(ctx, m, x, y, h) {
  const { d, k } = m;
  const feriado = d.soDescricao, domingo = d.dow === 0;
  const R = 16;
  if (feriado) {
    ctx.save(); ret(ctx, x + 1, y + 1, CW - 2, h - 2, R);
    ctx.setLineDash([10, 7]); ctx.lineWidth = 2; ctx.strokeStyle = COR.tracejado; ctx.stroke(); ctx.restore();
  } else {
    ctx.save(); sombra(ctx); ret(ctx, x, y, CW, h, R); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    ctx.save(); ret(ctx, x, y, CW, h, R); ctx.clip();
    ctx.fillStyle = domingo ? COR.escuro : COR.bege; ctx.fillRect(x, y, DATA_W, h); ctx.restore();
  }

  // Data
  const corNum = feriado ? COR.ouroTinta : domingo ? '#fff' : COR.tinta;
  const corDow = feriado ? COR.ouroTinta : domingo ? COR.ouro : COR.explicacao;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  // Número do dia com tamanho mínimo: a coluna da data é fixa e tem espaço.
  const kd = Math.max(k, 0.66);
  fonte(ctx, 700, 48 * kd); ctx.fillStyle = corNum; ctx.fillText(d.dia, x + DATA_W / 2, y + h / 2 + 10 * kd);
  fonte(ctx, 700, 16 * kd); espaco(ctx, 3 * kd); ctx.fillStyle = corDow;
  ctx.fillText(d.dowCurto, x + DATA_W / 2 + 1.5 * kd, y + h / 2 + 30 * kd); espaco(ctx, 0);

  // Programações
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const top = y + (h - m.conteudo) / 2;
  m.itens.forEach((r, i) => {
    const yy = top + r.y;
    if (i) { ctx.fillStyle = COR.linha; ctx.fillRect(x + HORA_X, yy - 7 * k, CW - HORA_X - 28, 1); }
    linhas(ctx, r.hl, x + HORA_X, yy + 2 * k, COR.ouroTinta);
    linhas(ctx, r.tl, x + TIT_X, yy, feriado ? COR.ouroTinta : COR.tinta);
    let yo = yy + r.tl.h;
    if (r.rl.h) { yo += 4 * k; linhas(ctx, r.rl, x + TIT_X, yo, COR.rotulo); yo += r.rl.h; }
    if (r.el.h) { yo += 2 * k; linhas(ctx, r.el, x + TIT_X, yo, COR.explicacao); }
  });
}

function cabecalho(ctx, ano, mes) {
  ctx.fillStyle = COR.escuro; ctx.fillRect(0, 0, W, HEAD);
  ctx.save(); ctx.fillStyle = '#fff'; ctx.globalAlpha = .05;
  ctx.beginPath(); ctx.arc(W - 40, -30, 250, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W - 300, HEAD + 80, 160, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = COR.ouro; ctx.fillRect(0, HEAD - 8, W, 8);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  fonte(ctx, 600, 20); espaco(ctx, 6); ctx.fillStyle = COR.ouro;
  ctx.fillText('PROGRAMAÇÃO DE', P + 10, 50);
  const nome = MESES[mes - 1];
  espaco(ctx, -2); fonte(ctx, 700, 96); ctx.fillStyle = '#fff';
  ctx.fillText(nome, P + 6, 78);
  const mw = ctx.measureText(nome).width;
  espaco(ctx, 0); fonte(ctx, 500, 44); ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.fillText(String(ano), P + 6 + mw + 18, 122);
}

function rodape(ctx) {
  const y = H - FOOT;
  ctx.fillStyle = COR.escuro; ctx.fillRect(0, y, W, FOOT);
  ctx.fillStyle = COR.ouro; ctx.fillRect(0, y, W, 6);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const nome = 'NOVA VIDA BOTAFOGO', lema = 'VENHA ADORAR CONOSCO!';
  fonte(ctx, 800, 36); espaco(ctx, 6); ctx.fillStyle = '#fff';
  ctx.fillText(nome, W / 2 + 3, y + FOOT * 0.43);
  const nw = ctx.measureText(nome).width;
  fonte(ctx, 500, 19); espaco(ctx, 2.5); ctx.fillStyle = COR.ouro;
  const ly = y + FOOT * 0.76;
  ctx.fillText(lema, W / 2, ly);
  const lw = ctx.measureText(lema).width;
  const fio = Math.max(24, (nw - lw) / 2 - 16);
  ctx.fillStyle = 'rgba(224,178,50,.55)';
  ctx.fillRect(W / 2 - lw / 2 - 14 - fio, ly, fio, 1.5);
  ctx.fillRect(W / 2 + lw / 2 + 14, ly, fio, 1.5);
  espaco(ctx, 0);
}

async function carregarFontes() {
  await Promise.all(['800 36px Montserrat', '700 96px Montserrat', '600 26px Montserrat', '500 20px Montserrat', '400 20px Montserrat']
    .map(f => document.fonts.load(f).catch(() => {})));
}

/**
 * Gera a imagem do mês. `dias` = agruparPorDia(...) do mês (só dias com itens são usados).
 * Devolve { blob, legivel, k }.
 */
export async function gerarImagem(dias, { ano, mes, compacto }) {
  await carregarFontes();
  const grande = document.createElement('canvas');
  grande.width = W * ESCALA; grande.height = H * ESCALA;
  const ctx = grande.getContext('2d');
  ctx.scale(ESCALA, ESCALA);

  let fixos = [], lista = dias.filter(d => d.itens.length);
  if (compacto) {
    const c = compactar(dias);
    if (c.fixos.length) { fixos = c.fixos; lista = c.outros; }
  }
  const r = escolherEscala(k => {
    const fix = fixos.length ? medirFixos(ctx, fixos, k, lista.length > 0) : null;
    const medidas = lista.map(d => medirDia(ctx, d, k));
    return {
      fix, medidas, fixH: fix ? fix.total : 0, gap: Math.max(6, 12 * k),
      alturas: medidas.map(m => m.natural),
      estoura: (fix?.estoura ?? false) || medidas.some(m => m.estoura),
    };
  });

  // Os cartões dividem a altura que sobra; com poucos eventos, ficam no teto e a lista é centralizada.
  const { alturas, sobra } = distribuirAlturas(r.alturas, r.medidas.map(m => m.peso), AREA - r.fixH, r.gap);

  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  cabecalho(ctx, ano, mes);
  let y = TOPO + sobra / 2;
  if (r.fix) {
    desenharFixos(ctx, r.fix, P, y);
    y += r.fix.h;
    if (lista.length) {
      const k = r.k;
      y += 20 * k;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      fonte(ctx, 700, 17 * k); espaco(ctx, 4 * k); ctx.fillStyle = COR.ouroTinta;
      ctx.fillText('OUTROS EVENTOS', P + 2, y + 12 * k);
      const tw = ctx.measureText('OUTROS EVENTOS').width; espaco(ctx, 0);
      ctx.fillStyle = '#e2d3ae'; ctx.fillRect(P + tw + 20, y + 12 * k, CW - tw - 22, 2);
      y += 24 * k + 14 * k;
    }
  }
  r.medidas.forEach((m, i) => { if (i) y += r.gap; cartao(ctx, m, P, y, alturas[i]); y += alturas[i]; });
  rodape(ctx);

  // Reduz para o tamanho final exato.
  const final = document.createElement('canvas');
  final.width = W; final.height = H;
  const fctx = final.getContext('2d');
  fctx.imageSmoothingQuality = 'high';
  fctx.drawImage(grande, 0, 0, W, H);
  const blob = await new Promise(ok => final.toBlob(ok, 'image/png'));
  return { blob, legivel: r.legivel, k: r.k };
}
