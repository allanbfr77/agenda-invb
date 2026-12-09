// Regras do admin sem tela (testadas em tests/admin.test.js).
import { maiusculas, normalizarHorario, formatarDescricao } from './formato.js';

/** Valida e padroniza o formulário de um evento. Lança Error com mensagem para o usuário. */
export function prepararEvento({ id, data, ordem, programacao, horario, descricao }) {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error('Escolha a data.');
  const prog = maiusculas(programacao) || null;
  const desc = formatarDescricao(descricao)?.texto ?? null;
  if (!prog && !desc) throw new Error('Preencha a programação ou a descrição.');
  const hora = horario && String(horario).trim() ? normalizarHorario(String(horario).trim()) : null;
  const ev = { data, programacao: prog, horario: hora, descricao: desc };
  if (id) ev.id = id;
  if (ordem != null) ev.ordem = ordem;
  return ev;
}

/** Nova ordem de ids com `id` deslocado `passo` posições (−1 sobe, +1 desce). */
export function mover(ids, id, passo) {
  const lista = [...ids];
  const i = lista.indexOf(id), j = i + passo;
  if (i < 0 || j < 0 || j >= lista.length) return lista;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  return lista;
}

/** Programações e horários já usados, para as sugestões do formulário. */
export function sugestoes(eventos) {
  const unicos = campo => [...new Set(eventos.map(e => e[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  return { programacoes: unicos('programacao'), horarios: unicos('horario') };
}

/** O ano que a planilha traz. A importação troca um ano inteiro, então só aceita um. */
export function anoDaImportacao(eventos) {
  if (!eventos.length) throw new Error('Nenhuma programação encontrada na planilha.');
  const anos = [...new Set(eventos.map(e => Number(e.data.slice(0, 4))))];
  if (anos.length > 1) throw new Error(`A planilha tem datas de mais de um ano (${anos.join(', ')}). Importe um ano por vez.`);
  return anos[0];
}
