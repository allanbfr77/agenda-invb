// Tela "Importar planilha": lê o .xlsx no navegador, mostra a prévia e troca o ano inteiro.
import { MESES } from './formato.js';
import { interpretarPlanilha } from './importar.js';
import { substituirAno, mesesComDados } from './dados.js';
import { anoDaImportacao } from './admin-logica.js';

const SHEETJS = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Abas do arquivo como { nome, linhas } com valores crus (datas como número de série do Excel). */
async function lerAbas(arquivo) {
  const XLSX = await import(SHEETJS);
  const livro = XLSX.read(await arquivo.arrayBuffer());
  return livro.SheetNames.map(nome => ({
    nome,
    linhas: XLSX.utils.sheet_to_json(livro.Sheets[nome], { header: 1, raw: true, defval: null, blankrows: false }),
  }));
}

/** Três primeiros itens do mês ('AAAA-MM'), para conferir com a planilha. */
function amostra(eventos, mes) {
  const doMes = eventos.filter(e => e.data.startsWith(mes + '-')).slice(0, 3);
  return doMes.map(e => esc(`${e.data.slice(8)}/${e.data.slice(5, 7)} ${e.programacao || e.descricao}${e.horario ? ' · ' + e.horario : ''}`)).join('<br>');
}

/**
 * Liga a tela. `aoTerminar(ano)` é chamado depois de gravar; `aoVoltar()` ao cancelar.
 * Devolve abrir(), que limpa e mostra a tela.
 */
export function configurarImportacao({ aoTerminar, aoVoltar, toast }) {
  let pronto = null; // { ano, eventos }

  function limpar() {
    pronto = null;
    $('imp-arquivo').value = '';
    $('imp-nome').textContent = 'Escolher arquivo .xlsx';
    $('imp-erro').hidden = true;
    $('imp-previa').hidden = true;
  }
  function erro(msg) {
    $('imp-erro').textContent = msg;
    $('imp-erro').hidden = false;
  }

  $('imp-arquivo').addEventListener('change', async e => {
    const arquivo = e.target.files[0];
    if (!arquivo) return;
    pronto = null;
    $('imp-previa').hidden = true;
    $('imp-erro').hidden = true;
    $('imp-nome').textContent = `Lendo ${arquivo.name}…`;
    try {
      const { eventos, avisos, resumo } = interpretarPlanilha(await lerAbas(arquivo));
      const ano = anoDaImportacao(eventos);
      $('imp-nome').textContent = arquivo.name;

      $('imp-tabela').innerHTML = resumo.map(r => `<tr>
        <td>${MESES[Number(r.mes.slice(5)) - 1]}</td><td>${r.dias}</td><td>${r.itens}</td>
        <td class="col-amostra amostra">${amostra(eventos, r.mes)}</td></tr>`).join('');
      $('imp-tot-dias').textContent = resumo.reduce((n, r) => n + r.dias, 0);
      $('imp-tot-itens').textContent = eventos.length;
      $('imp-avisos').innerHTML = avisos.map(a => `<li>${esc(a)}</li>`).join('');

      const jaTem = (await mesesComDados()).some(m => m.startsWith(ano + '-'));
      $('imp-substituir').hidden = !jaTem;
      $('imp-substituir').innerHTML = jaTem
        ? `<b>${ano} já tem programação cadastrada.</b> Ao gravar, toda a agenda de ${ano} será trocada pela desta planilha, inclusive o que foi editado aqui no site.`
        : '';
      $('imp-gravar-txt').textContent = jaTem ? `Substituir ${ano}` : `Gravar ${ano}`;
      $('imp-previa').hidden = false;
      pronto = { ano, eventos };
    } catch (err) {
      console.error(err);
      $('imp-nome').textContent = arquivo.name;
      erro(err.message?.startsWith('A planilha') || err.message?.startsWith('Nenhuma')
        ? err.message
        : 'Não foi possível ler este arquivo. Confira se é a planilha da agenda em formato .xlsx.');
    }
  });

  $('imp-gravar').addEventListener('click', async () => {
    if (!pronto) return;
    const botoes = [$('imp-gravar'), $('imp-cancelar')];
    botoes.forEach(b => { b.disabled = true; });
    $('imp-gravar-txt').textContent = 'Gravando…';
    try {
      const n = await substituirAno(pronto.ano, pronto.eventos);
      toast(`${n} programações de ${pronto.ano} gravadas.`);
      const ano = pronto.ano;
      limpar();
      aoTerminar(ano);
    } catch (err) {
      console.error(err);
      erro(`Não foi possível gravar. Nada foi alterado na agenda. (${err.message})`);
      $('imp-gravar-txt').textContent = 'Tentar de novo';
    } finally {
      botoes.forEach(b => { b.disabled = false; });
    }
  });

  const voltar = () => { limpar(); aoVoltar(); };
  $('imp-cancelar').addEventListener('click', voltar);
  $('imp-voltar').addEventListener('click', voltar);

  return function abrir() { limpar(); };
}
