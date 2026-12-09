// Observações dos eventos: rótulo (ex.: "Ceia do Senhor") e explicação opcional
// (ex.: "Não haverá culto de oração pela manhã"). Converte o texto em caixa alta da planilha.

const MINUSCULAS = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'a', 'o', 'os', 'as', 'em', 'no', 'na', 'nos', 'nas',
  'com', 'para', 'por', 'após', 'à', 'às', 'ao', 'aos', 'um', 'uma']);
const SIGLAS = new Set(['EBD', 'INVB']);
// Palavras que mantêm a grafia própria dentro de uma frase.
const PROPRIOS = ['Senhor', 'Deus', 'Jesus', 'Cristo', 'Espírito Santo', 'Páscoa', 'Natal', 'Pentecostes',
  'Nova Vida', 'Botafogo', 'EBD', 'INVB', 'Dia dos Pais', 'Dia das Mães', 'Dia das Crianças'];

// Textos da planilha que pedem redação própria (caixa alta → rótulo + explicação).
const REDACAO = {
  'CULTO EXCEPCIONAL, ÀS 19H30. NÃO HAVERÁ CULTO DE ORAÇÃO PELA MANHÃ.': ['Horário excepcional', 'Não haverá culto de oração pela manhã'],
  'CEIA DO SENHOR / INÍCIO ENSAIO - DIA DOS PAIS': ['Ceia do Senhor', 'Início do ensaio do Dia dos Pais'],
  'CEIA DO SENHOR / ÍNICIO ENSAIO DIA DAS CRIANÇAS': ['Ceia do Senhor', 'Início do ensaio do Dia das Crianças'],
  'OBREIROS / PLANEJAMENTO AGENDA 2028': ['Obreiros', 'Planejamento da agenda 2028'],
  'OBREIROS / PLANEJAMENTO DIA DAS MÃES': ['Obreiros', 'Planejamento do Dia das Mães'],
  'OBREIROS / PLANEJAMENTO DIA DOS PAIS': ['Obreiros', 'Planejamento do Dia dos Pais'],
  'OBREIROS / PLANEJAMENTO NATAL': ['Obreiros', 'Planejamento do Natal'],
  'OBREIROS / PLANEJAMENTO PÁSCOA': ['Obreiros', 'Planejamento da Páscoa'],
  'OBREIROS/PLANEJAMENTO DIA DAS CRIANÇAS': ['Obreiros', 'Planejamento do Dia das Crianças'],
  'RECESSO EBD / NOVOS CONVERTIDOS': ['Recesso EBD / Novos Convertidos', null],
  'LOCAL: A SER DEFINIDO': ['Local a definir', null],
};

const limpo = s => (s == null ? '' : String(s).trim().replace(/\s+/g, ' '));
const emCaixaAlta = s => s === s.toUpperCase() && s !== s.toLowerCase();
const inicial = p => p.charAt(0).toUpperCase() + p.slice(1);

/** Título com maiúsculas normais: "INÍCIO DO JEJUM DA EDIFICAÇÃO" → "Início do Jejum da Edificação". */
export function emTitulo(texto) {
  return limpo(texto).split(' ').map((palavra, i) => {
    if (SIGLAS.has(palavra.replace(/[^\p{L}]/gu, ''))) return palavra;
    const p = palavra.toLowerCase();
    if (/^\((manhã|tarde|noite)\)$/.test(p)) return p;                 // "(noite)"
    if (i > 0 && MINUSCULAS.has(p)) return p;
    return p.split('-').map(parte => parte.replace(/^(\(?)(\p{L})/u, (_, a, l) => a + l.toUpperCase())).join('-');
  }).join(' ');
}

/** Frase com maiúscula só no começo e nos nomes próprios. */
function emFrase(texto) {
  let t = inicial(limpo(texto).toLowerCase());
  for (const p of PROPRIOS) t = t.replace(new RegExp('(?<!\\p{L})' + p.toLowerCase() + '(?!\\p{L})', 'gu'), p);
  return t.replace(/\.$/, '');
}

/**
 * Rótulo e explicação de uma observação. `explicacao` vem de uma coluna própria (opcional);
 * sem ela, "RÓTULO / EXPLICAÇÃO" é separado na barra. Texto já em maiúsculas normais fica como está.
 */
export function normalizarObservacao(texto, explicacao) {
  const t = limpo(texto), e = limpo(explicacao);
  let rotulo = t || null, exp = e || null;
  if (t && emCaixaAlta(t)) {
    if (REDACAO[t]) [rotulo, exp] = [REDACAO[t][0], exp ?? REDACAO[t][1]];
    else {
      const barra = !exp && t.match(/^(.+?)\s*\/\s*(.+)$/);
      if (barra && !REDACAO[t]) { rotulo = emTitulo(barra[1]); exp = emFrase(barra[2]); }
      else rotulo = emTitulo(t);
    }
  }
  if (exp && emCaixaAlta(exp)) exp = emFrase(exp);
  return { rotulo, explicacao: exp };
}
