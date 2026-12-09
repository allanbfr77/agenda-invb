// Imagem do mês para o WhatsApp: 1080 × 1920, uma só, só datas com algo cadastrado.
import { MESES } from './formato.js';
import { compactar } from './agenda.js';

const W = 1080, H = 1920, HEAD = 210, FOOT = 122, P = 34, GAP = 20, ESCALA = 2;
const TOPO = HEAD + 26, AREA = H - FOOT - 26 - TOPO;
const K_MAX = 1.4, K_MIN = 0.5, K_LEGIVEL = 0.62;

const COR = { escuro: '#14110E', escuro2: '#2E2822', ouro: '#E6B23E', ouroClaro: '#F6D27A', ouroSuave: '#FBF3DF', ouroTinta: '#8A5F0E', tinta: '#0B0B0C', mudo: '#6B645A', rotulo: '#3A352F', fundo: '#F6F5F1', linha: '#ECE7DC' };

// ── Layout (puro) ───────────────────────────────────────────────────────
/** Corte em ordem de data que deixa as duas colunas com alturas mais parecidas. */
function dividir(alturas, gap) {
  const alt = (a, b) => alturas.slice(a, b).reduce((n, h, i) => n + h + (i ? gap : 0), 0);
  const n = alturas.length;
  let melhor = { s: n, max: alt(0, n) };
  for (let s = 1; s < n; s++) {
    const max = Math.max(alt(0, s), alt(s, n));
    if (max < melhor.max || melhor.s === n) melhor = { s, max };
  }
  const idx = alturas.map((_, i) => i);
  return { colunas: [idx.slice(0, melhor.s), idx.slice(melhor.s)], max: melhor.max };
}

/**
 * Maior escala k (de 1.4 a 0.5, passo 0.02) em que tudo cabe na área.
 * medir(k) → { fixH, alturas } já na escala k; o espaço entre cartões é 12·k.
 */
export function layoutImagem(medir, area = AREA) {
  for (let i = 0; ; i++) {
    const k = Math.max(K_MIN, Math.round(K_MAX * 100 - 2 * i) / 100);
    const { fixH, alturas } = medir(k);
    const gap = 12 * k;
    const { colunas, max } = dividir(alturas, gap);
    if (fixH + max <= area || k <= K_MIN) return { k, colunas, legivel: k >= K_LEGIVEL, fixH, alturas, gap };
  }
}

// ── Canvas ──────────────────────────────────────────────────────────────
const fonte = (ctx, peso, px) => { ctx.font = `${peso} ${px}px "Montserrat", system-ui, sans-serif`; };
const espaco = (ctx, px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; };

/** Parte uma palavra larga demais em pedaços com hífen. */
function partir(ctx, palavra, max) {
  const pedacos = [];
  let resto = palavra;
  while (ctx.measureText(resto).width > max && resto.length > 2) {
    let n = resto.length - 1;
    while (n > 1 && ctx.measureText(resto.slice(0, n) + '-').width > max) n--;
    pedacos.push(resto.slice(0, n) + '-');
    resto = resto.slice(n);
  }
  pedacos.push(resto);
  return pedacos;
}

export function quebrar(ctx, texto, max) {
  const linhas = [];
  let atual = '';
  const palavras = String(texto).split(/\s+/).flatMap(p => partir(ctx, p, max));
  for (const p of palavras) {
    const t = atual ? atual + ' ' + p : p;
    if (!atual || ctx.measureText(t).width <= max) atual = t;
    else { linhas.push(atual); atual = p; }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

function ret(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else {
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
}

/** Título, rótulo e explicação: num dia só com rótulo (FERIADO…), o rótulo é o título. */
const titulo = it => it.programacao || it.descricao || '';
const rotulo = it => (it.programacao && it.descricao) || '';
const explicacao = it => it.observacao || '';

function medirDia(ctx, d, k, colW) {
  const dateW = 92 * k, pad = 16 * k, cx = dateW + 20 * k, timeW = 112 * k, tw = colW - cx - 18 * k - timeW;
  let h = 0;
  const itens = d.itens.map((it, i) => {
    if (i) h += 24 * k;
    fonte(ctx, 600, 26 * k); const tl = quebrar(ctx, titulo(it), tw);
    const y = h;
    let eh = tl.length * 32 * k;
    let rl = [], el = [];
    if (rotulo(it)) {
      fonte(ctx, 600, 21 * k); rl = quebrar(ctx, rotulo(it), tw);
      eh += 6 * k + rl.length * 26 * k;
    }
    if (explicacao(it)) {
      fonte(ctx, 500, 19 * k); el = quebrar(ctx, explicacao(it), tw);
      eh += 4 * k + el.length * 24 * k;
    }
    fonte(ctx, 600, 22 * k); const hl = it.horario ? quebrar(ctx, it.horario, timeW - 10 * k) : [];
    eh = Math.max(eh, hl.length * 28 * k);
    h += eh;
    return { it, tl, rl, el, hl, y };
  });
  const alt = Math.max(h + 2 * pad, 88 * k);
  return { d, itens, conteudo: h, h: alt, off: (alt - h) / 2, dateW, cx, timeW, k };
}

function medirFixos(ctx, fixos, k, w, temOutros) {
  const IN = 28 * k, labelW = 170 * k, timeW = 130 * k;
  let h = IN + 22 * k + 22 * k;
  const grupos = fixos.map((g, gi) => {
    if (gi) h += 30 * k;
    const gy = h;
    const itens = g.itens.map((it, ii) => {
      if (ii) h += 12 * k;
      fonte(ctx, 600, 26 * k);
      const tl = quebrar(ctx, it.programacao, w - 2 * IN - labelW - timeW);
      const y = h;
      h += tl.length * 32 * k + (it.exceto.length ? 26 * k : 0);
      return { it, tl, y };
    });
    return { g, gy, itens };
  });
  h += IN - 4 * k;
  const total = h + (temOutros ? 22 * k + 26 * k + 14 * k : 0);
  return { grupos, h, total, IN, labelW, timeW, k };
}

function desenharFixos(ctx, m, x, y, w) {
  const k = m.k;
  ctx.save(); ctx.shadowColor = 'rgba(20,17,14,.08)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
  ret(ctx, x, y, w, m.h, 20 * k); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  ctx.save(); ret(ctx, x, y, w, m.h, 20 * k); ctx.clip(); ctx.fillStyle = COR.ouro; ctx.fillRect(x, y, w, 6 * k); ctx.restore();
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  fonte(ctx, 700, 16 * k); espaco(ctx, 4 * k); ctx.fillStyle = COR.ouroTinta;
  ctx.fillText('TODA SEMANA', x + m.IN, y + m.IN); espaco(ctx, 0);
  const xl = x + m.IN, xh = xl + m.labelW, xt = xh + m.timeW;
  m.grupos.forEach((g, gi) => {
    if (gi) { ctx.fillStyle = COR.linha; ctx.fillRect(xl, y + g.gy - 15 * k, w - 2 * m.IN, 1); }
    fonte(ctx, 700, 26 * k); ctx.fillStyle = COR.escuro; ctx.fillText(g.g.nome, xl, y + g.gy);
    for (const r of g.itens) {
      fonte(ctx, 600, 22 * k); ctx.fillStyle = COR.ouroTinta; ctx.fillText(r.it.horario, xh, y + r.y + 4 * k);
      fonte(ctx, 600, 26 * k); ctx.fillStyle = COR.tinta; r.tl.forEach((l, j) => ctx.fillText(l, xt, y + r.y + j * 32 * k));
      if (r.it.exceto.length) {
        fonte(ctx, 500, 17 * k); ctx.fillStyle = COR.mudo;
        ctx.fillText('exceto ' + r.it.exceto.join(', '), xt, y + r.y + r.tl.length * 32 * k + 3 * k);
      }
    }
  });
}

function cartao(ctx, m, x, y, w) {
  const { d, k, h } = m;
  const nota = d.soDescricao;
  ctx.save(); ctx.shadowColor = 'rgba(20,17,14,.08)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
  ret(ctx, x, y, w, h, 20 * k); ctx.fillStyle = nota ? COR.ouroSuave : '#fff'; ctx.fill(); ctx.restore();
  ctx.save(); ret(ctx, x, y, w, h, 20 * k); ctx.clip();
  let corNum = COR.escuro, corDow = COR.mudo;
  if (nota) {
    const g = ctx.createLinearGradient(x, y, x + m.dateW, y + h); g.addColorStop(0, COR.ouroClaro); g.addColorStop(1, COR.ouro);
    ctx.fillStyle = g; corDow = COR.escuro;
  } else if (d.fimDeSemana) {
    const g = ctx.createLinearGradient(x, y, x + m.dateW, y + h); g.addColorStop(0, COR.escuro); g.addColorStop(1, COR.escuro2);
    ctx.fillStyle = g; corNum = '#fff'; corDow = COR.ouro;
  } else ctx.fillStyle = '#F3EFE6';
  ctx.fillRect(x, y, m.dateW, h); ctx.restore();

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  fonte(ctx, 700, 40 * k); ctx.fillStyle = corNum; ctx.fillText(d.dia, x + m.dateW / 2, y + h / 2 + 8 * k);
  fonte(ctx, 700, 14 * k); espaco(ctx, 3 * k); ctx.fillStyle = corDow;
  ctx.fillText(d.dowCurto, x + m.dateW / 2 + 1.5 * k, y + h / 2 + 30 * k); espaco(ctx, 0);

  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const x0 = x + m.cx, xt = x0 + m.timeW;
  m.itens.forEach((r, i) => {
    const yy = y + m.off + r.y;
    if (i) { ctx.fillStyle = nota ? 'rgba(138,95,14,.15)' : COR.linha; ctx.fillRect(x0, yy - 12 * k, w - m.cx - 18 * k, 1); }
    fonte(ctx, 600, 22 * k); ctx.fillStyle = COR.ouroTinta; r.hl.forEach((l, j) => ctx.fillText(l, x0, yy + 4 * k + j * 28 * k));
    fonte(ctx, 600, 26 * k); ctx.fillStyle = nota ? COR.ouroTinta : COR.tinta;
    r.tl.forEach((l, j) => ctx.fillText(l, xt, yy + j * 32 * k));
    // Rótulo neutro em semibold e explicação cinza logo abaixo, sem caixa.
    let yo = yy + r.tl.length * 32 * k;
    if (r.rl.length) {
      yo += 6 * k;
      fonte(ctx, 600, 21 * k); ctx.fillStyle = COR.rotulo;
      r.rl.forEach((t, j) => ctx.fillText(t, xt, yo + j * 26 * k));
      yo += r.rl.length * 26 * k;
    }
    if (r.el.length) {
      yo += 4 * k;
      fonte(ctx, 500, 19 * k); ctx.fillStyle = COR.mudo;
      r.el.forEach((t, j) => ctx.fillText(t, xt, yo + j * 24 * k));
    }
  });
}

function cabecalho(ctx, ano, mes) {
  const g = ctx.createLinearGradient(0, 0, W, HEAD); g.addColorStop(0, COR.escuro); g.addColorStop(1, COR.escuro2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HEAD);
  ctx.save(); ctx.fillStyle = '#fff'; ctx.globalAlpha = .06;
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
  ctx.fillStyle = 'rgba(230,178,62,.55)';
  ctx.fillRect(W / 2 - lw / 2 - 14 - fio, ly, fio, 1.5);
  ctx.fillRect(W / 2 + lw / 2 + 14, ly, fio, 1.5);
  espaco(ctx, 0);
}

async function carregarFontes() {
  await Promise.all(['800 36px Montserrat', '700 96px Montserrat', '600 26px Montserrat', '500 20px Montserrat']
    .map(f => document.fonts.load(f).catch(() => {})));
}

/**
 * Gera a imagem do mês. `dias` = agruparPorDia(...) do mês (só dias com itens são usados).
 * Devolve { blob, legivel }.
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
  const colW = (W - 2 * P - GAP) / 2;
  let medidas = null, fix = null;
  const r = layoutImagem(k => {
    fix = fixos.length ? medirFixos(ctx, fixos, k, W - 2 * P, lista.length > 0) : null;
    medidas = lista.map(d => medirDia(ctx, d, k, colW));
    return { fixH: fix ? fix.total : 0, alturas: medidas.map(m => m.h) };
  });

  // Estica os cartões para as duas colunas terminarem na mesma linha.
  const alvo = AREA - r.fixH;
  for (const col of r.colunas) {
    if (!col.length) continue;
    const ocupado = col.reduce((n, i, j) => n + medidas[i].h + (j ? r.gap : 0), 0);
    const extra = Math.max(0, alvo - ocupado) / col.length;
    for (const i of col) { medidas[i].h += extra; medidas[i].off = (medidas[i].h - medidas[i].conteudo) / 2; }
  }

  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  cabecalho(ctx, ano, mes);
  let y = TOPO;
  if (fix) {
    desenharFixos(ctx, fix, P, y, W - 2 * P);
    y += fix.h;
    if (lista.length) {
      const k = r.k;
      y += 22 * k;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      fonte(ctx, 700, 16 * k); espaco(ctx, 4 * k); ctx.fillStyle = COR.ouroTinta;
      ctx.fillText('OUTROS EVENTOS', P + 2, y + 13 * k);
      const tw = ctx.measureText('OUTROS EVENTOS').width; espaco(ctx, 0);
      ctx.fillStyle = '#E2D3AE'; ctx.fillRect(P + tw + 20, y + 13 * k, W - 2 * P - tw - 22, 2);
      y += 26 * k + 14 * k;
    }
  }
  r.colunas.forEach((col, ci) => {
    let yy = y;
    const x = P + ci * (colW + GAP);
    col.forEach((i, j) => { if (j) yy += r.gap; cartao(ctx, medidas[i], x, yy, colW); yy += medidas[i].h; });
  });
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
