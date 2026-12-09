// Textos, datas e horários da agenda (funções puras).

export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const DIAS_CURTOS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
export const DIAS_PLURAL = ['Domingos', 'Segundas', 'Terças', 'Quartas', 'Quintas', 'Sextas', 'Sábados'];

/** Texto em MAIÚSCULAS, sem espaços sobrando. */
export function maiusculas(s) {
  return s == null ? '' : String(s).trim().replace(/\s+/g, ' ').toUpperCase();
}

const doisDig = n => String(n).padStart(2, '0');
const hm = (h, m) => `${Number(h)}h${Number(m) ? doisDig(m) : ''}`;

/**
 * Horário no padrão da agenda: 19h30, 10h e 19h, 21h às 0h15.
 * Aceita texto ("19:30"), hora do Excel como Date (componentes UTC) ou fração do dia.
 */
export function normalizarHorario(v) {
  if (v == null) return null;
  if (v instanceof Date) return hm(v.getUTCHours(), v.getUTCMinutes());
  if (typeof v === 'number') {
    const min = Math.round((v % 1) * 24 * 60);
    return hm(Math.floor(min / 60), min % 60);
  }
  const t = String(v).trim().replace(/\s+/g, ' ');
  if (!t) return null;
  const r = t.replace(/(\d{1,2}):(\d{2})(?::\d{2})?/g, (_, h, m) => hm(h, m));
  return r === t && !/\d+h/.test(t) ? t.toUpperCase() : r;
}

/** 'AAAA-MM-DD' a partir dos componentes UTC. */
export function isoData(d) {
  return `${d.getUTCFullYear()}-${doisDig(d.getUTCMonth() + 1)}-${doisDig(d.getUTCDate())}`;
}

export function partesIso(iso) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return { ano, mes, dia, dow: new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay() };
}

/** 'dd/mm' */
export const ddmm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);

/** Minutos desde 0h do primeiro horário do texto (para ordenar); 9999 se não houver. */
export function minutosDe(horario) {
  const m = String(horario || '').match(/(\d{1,2})h(\d{2})?/);
  return m ? Number(m[1]) * 60 + Number(m[2] || 0) : 9999;
}

// ── Descrições: etiqueta curta ou aviso ─────────────────────────────────
const LIMITE_ETIQUETA = 28;
// Palavras que voltam com a grafia certa depois de passar o aviso para minúsculas.
const GRAFIAS = ['Senhor', 'Deus', 'Jesus', 'Cristo', 'Espírito Santo', 'Páscoa', 'Natal', 'Pentecostes',
  'Nova Vida', 'Botafogo', 'EBD', 'INVB'];

function textoNormal(s) {
  let t = s.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu, (_, a, l) => a + l.toUpperCase());
  for (const g of GRAFIAS) t = t.replace(new RegExp('(?<!\\p{L})' + g.toLowerCase() + '(?!\\p{L})', 'gu'), g);
  return t;
}

/**
 * Como mostrar uma descrição. Curta e sem pontuação → etiqueta em caixa alta.
 * Longa ou com pontuação → aviso em texto normal (o que veio em caixa alta passa a texto normal;
 * o que já foi digitado em texto normal fica como está).
 */
export function formatarDescricao(d) {
  const s = d == null ? '' : String(d).trim().replace(/\s+/g, ' ');
  if (!s) return null;
  if (s.length <= LIMITE_ETIQUETA && !/[.,:;!?]/.test(s)) return { texto: s.toUpperCase(), aviso: false };
  return { texto: s === s.toUpperCase() ? textoNormal(s) : s, aviso: true };
}
