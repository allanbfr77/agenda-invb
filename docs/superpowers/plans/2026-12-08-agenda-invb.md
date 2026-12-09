# Agenda INVB — site próprio · Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Site estático `agenda.invbotafogo.com.br` com página pública da agenda mensal (normal/compacto, imagem 1080×1920) e área de admin com edição e importação de Excel, dados no Supabase.

**Architecture:** HTML/CSS/JS em módulos sem build, publicado no GitHub Pages. Lógica pura (formatação, agrupamento, modo compacto, importação, layout da imagem) em módulos testados com `node --test`; telas finas por cima. Supabase (projeto do `meta-biblica`) com tabela `agenda_eventos`, RLS usando a função existente `public.eh_admin()`.

**Tech Stack:** HTML, CSS, JS (ES modules), `@supabase/supabase-js@2` (CDN esm.sh), SheetJS `xlsx` 0.20 (CDN, só no admin), Canvas 2D, Montserrat (Google Fonts), Node 20+ só para testes.

**Spec:** `docs/superpowers/specs/2026-12-08-agenda-invb-design.md`

## Global Constraints

- Raiz do projeto: `C:\Projetos\INVB\agenda`. Repositório `allanbfr77/agenda-invb`, `CNAME` = `agenda.invbotafogo.com.br`.
- Sem build; nada de Node no navegador. `package.json` só com `"test": "node --test"` e `"type": "module"`.
- Paleta: escuro `#14110E`/`#0B0B0C`, gradiente `#2E2822`, dourado `#E6B23E`, dourado claro `#F6D27A`, off-white `#F6F5F1`, dourado-tinta `#8A5F0E`, dourado-suave `#FBF3DF`. Fonte Montserrat.
- Textos de programação e descrição sempre em MAIÚSCULAS na tela e na imagem.
- Rótulos: "Toda semana" e "Outros eventos" (nunca "Datas especiais").
- Imagem: exatamente 1080×1920, uma só, só datas com programação ou descrição.
- `.gitignore`: `legado-apps-script/`, `*.xlsx`, `node_modules/`, `.impeccable/`.
- Nunca escrever a senha do usuário em lugar nenhum; a chave anon pode ficar em `js/config.js` (mesmos valores de `C:\Projetos\INVB\meta-biblica\js\config.js`).
- Responsivo de 320 px ao desktop, retrato e paisagem; alvos de toque ≥ 44 px; `env(safe-area-inset-*)`.
- Interface e mensagens em português do Brasil.

## Review Focus

1. **Mês sem nada cadastrado** (ex.: dez/2026, ou ano futuro): a página mostra "Nenhuma programação neste mês" e os botões de imagem/texto/.ics ficam desativados com essa explicação — nada de imagem vazia ou erro.
2. **Texto muito longo** ("CEIA DO SENHOR / NÃO HAVERÁ EBD, CLASSE DE NOVOS CONVERTIDOS E CULTO À NOITE"): quebra em linhas no cartão e na imagem, sem sair da caixa nem sobrepor o vizinho.
3. **Celular deitado baixo (568×320)**: cabeçalho e barra de ações juntos não cobrem mais de ~20% da altura; a lista rola e nada fica inacessível.
4. **Supabase fora do ar ou pausado**: a página pública mostra o último mês em cache com o aviso "Mostrando a última versão salva"; sem cache, mensagem amigável — nunca tela em branco.
5. **Reimportar um ano que já tem dados**: a troca é atômica (função SQL única); se falhar, os dados antigos ficam como estavam e a tela avisa.

---

## Estrutura de arquivos

```
agenda/
  index.html            página pública (só markup + <script type=module src=js/publico.js>)
  admin.html            admin (markup + js/admin.js)
  CNAME  .gitignore  package.json  README.md
  assets/  logo.png icone.png fundo.webp   (copiados de ..\cesta-basica)
  css/base.css          tokens, cabeçalho, cartões, barra de ações, rodapé, responsivo
  css/admin.css         formulários, login, editor, importação
  js/config.js          SUPABASE_URL, SUPABASE_ANON_KEY
  js/formato.js         puro: textos, datas, horários
  js/agenda.js          puro: agrupar dias, modo compacto, mês padrão
  js/importar.js        puro: abas do Excel → eventos
  js/imagem.js          layout puro + desenho no canvas 1080×1920
  js/compartilhar.js    texto WhatsApp, .ics, share/download
  js/dados.js           acesso ao Supabase + cache localStorage
  js/publico.js         tela pública
  js/admin.js           login + editor do mês
  js/tela-importar.js   tela de importação
  sql/001_agenda.sql    tabela, RLS, função de importação
  sql/verificar.sql     testes das políticas (transação desfeita)
  tests/*.test.js       node --test
  tests/fixtures/2027.json   eventos extraídos do xlsx real (gerado na Task 2)
```

Formato de evento usado em todo o JS (igual às colunas do banco):
`{ id?: number, data: 'AAAA-MM-DD', ordem: number, programacao: string|null, horario: string|null, descricao: string|null }`

---

### Task 1: Base do projeto e lógica pura da agenda

**Files:**
- Create: `package.json`, `.gitignore`, `CNAME`, `js/formato.js`, `js/agenda.js`, `tests/formato.test.js`, `tests/agenda.test.js`

**Interfaces:**
- Produces (`js/formato.js`):
  - `MESES: string[]` ('Janeiro'…'Dezembro'), `DIAS_CURTOS: string[]` ('DOM'…'SÁB'), `DIAS_PLURAL: string[]` ('Domingos'…'Sábados')
  - `maiusculas(s: string|null): string` — trim, espaços únicos, `toUpperCase()`; `''` para nulo
  - `normalizarHorario(v: string|Date|number|null): string|null` — `'19:30'`→`'19h30'`, `'10:00 e 19:00'`→`'10h e 19h'`, `'08:30'`→`'8h30'`, `'21:00 às 00:15'`→`'21h às 0h15'`, `Date` (hora do Excel) usa horas/minutos UTC, número fração-do-dia (0.8125)→`'19h30'`, texto sem hora (ex.: `'A DEFINIR'`) volta em maiúsculas, vazio → `null`
  - `isoData(d: Date): string` (componentes UTC), `partesIso(iso): {ano, mes /*1-12*/, dia, dow /*0-6*/}`
- Produces (`js/agenda.js`):
  - `agruparPorDia(eventos, ano, mes, { incluirVazios = false }) : Dia[]` onde `Dia = { iso, dia: '05', dow, dowCurto, fimDeSemana: boolean, soDescricao: boolean, itens: Evento[] }` — itens ordenados por `ordem`, depois `id`; `soDescricao` = todos os itens sem programação
  - `compactar(dias: Dia[]): { fixos: Grupo[], outros: Dia[] }` — regra da v31: fixo = mesma (dow, horario, programacao) em ≥ 60% das datas daquele dia da semana no mês, mínimo 2; `Grupo = { dow, nome /*DIAS_PLURAL*/, itens: [{ horario, programacao, exceto: string[] /*'dd/mm'*/ }] }`; ocorrência de fixo **com descrição** fica em `outros`; dias que ficam sem itens saem de `outros`
  - `mesPadrao(mesesComDados: string[] /*'AAAA-MM'*/, hoje: Date): string` — mês atual se tiver dados; senão o primeiro seguinte com dados; senão o mês atual

- [ ] **Step 1: Criar `package.json` (`{"name":"agenda-invb","private":true,"type":"module","scripts":{"test":"node --test"}}`), `.gitignore` (lista das Global Constraints), `CNAME`; `git init` e primeiro commit só com isso e os docs.**
- [ ] **Step 2: Testes de `formato.js`** — um `test` por caso de `normalizarHorario` listado acima (inclui `new Date(Date.UTC(1899,11,30,7,15))`→`'7h15'` e `0.8125`→`'19h30'`), `maiusculas('  culto  de oração ')==='CULTO DE ORAÇÃO'`, `partesIso('2027-02-07')` → `{ano:2027, mes:2, dia:7, dow:0}`.
- [ ] **Step 3: Testes de `agenda.js`:**
  - `agruparPorDia` com eventos de 03/01/2027 (3 itens, ordens 2,0,1) → um dia `'03'`, `dowCurto 'DOM'`, `fimDeSemana true`, itens na ordem 0,1,2; dia 01/01 só com `descricao:'FERIADO'` → `soDescricao true`; com `incluirVazios:true`, janeiro/2027 tem 31 dias.
  - `compactar` sobre um mês com CULTO 19h30 em todas as 4 quartas, uma delas com `descricao:'NOITE DE ADORAÇÃO'` → grupo Quartas com CULTO, `exceto: []`, e a quarta com descrição em `outros`; CULTO DE ORAÇÃO em 3 de 4 quintas → fixo com `exceto:['dd/mm']` da que falta; CONSAGRAÇÃO num único sábado → só em `outros`.
  - `mesPadrao(['2027-01','2027-02'], new Date('2026-12-08'))==='2027-01'`; `mesPadrao(['2026-12'], new Date('2026-12-08'))==='2026-12'`; `mesPadrao([], …)==='2026-12'`.
- [ ] **Step 4: `npm test` → FAIL (módulos não existem).**
- [ ] **Step 5: Implementar `js/formato.js` e `js/agenda.js`** (portar `agrupar`/`compactar` de `legado-apps-script/Index.html`, adaptando ao formato de evento acima).
- [ ] **Step 6: `npm test` → PASS.**
- [ ] **Step 7: Commit** `feat: lógica pura da agenda (formatos, dias, modo compacto)`.

---

### Task 2: Importação do Excel (puro) + fixture real

**Files:**
- Create: `js/importar.js`, `tests/importar.test.js`, `tests/fixtures/2027.json`, `scripts/xlsx-para-linhas.py` (só desenvolvimento)

**Interfaces:**
- Consumes: `normalizarHorario`, `maiusculas`, `isoData` (Task 1)
- Produces: `interpretarPlanilha(abas: { nome: string, linhas: any[][] }[]): { eventos: Evento[], avisos: string[], resumo: { mes: 'AAAA-MM', dias: number, itens: number }[] }`
  - acha a linha de cabeçalho (células contendo DIA, DATA, PROGRAMA, HOR, DESCRI — sem acento/maiúsculas); colunas pela posição do cabeçalho
  - data: `Date` ou número serial do Excel; linha sem data herda a anterior; `ordem` = 0,1,2… dentro do dia
  - linha sem programação e sem descrição é ignorada; texto passa por `maiusculas`; horário por `normalizarHorario`
  - aviso (não erro) quando a data da linha não pertence ao mês do nome da aba, ou aba sem cabeçalho

- [ ] **Step 1: `scripts/xlsx-para-linhas.py`** — lê o `.xlsx` com openpyxl e grava `[{nome, linhas}]` em `tests/fixtures/abas-2027.json` (datas/horas como ISO; o teste converte para `Date`). A saída de `interpretarPlanilha` vira `tests/fixtures/2027.json` no Step 5.
- [ ] **Step 2: Testes** com linhas montadas à mão: cabeçalho na linha 2; 07/02/2027 com CULTO `'10:00'` e descrição longa; linha seguinte sem data (herda, `ordem 1`); `'FERIADO'` só descrição entra; linha totalmente vazia sai; data serial `46388` → `'2027-01-01'`; aba `'Março'` com uma data de abril → 1 aviso.
- [ ] **Step 3: Teste com o arquivo real** (lê o JSON do Step 1 de `tests/fixtures/abas-2027.json`): 12 meses no resumo; `2027-03-07` tem 3 itens na ordem EBD, CULTO, NOVOS CONVERTIDOS com horários `'8h30'`, `'10h e 19h'`, `'18h'`; `2027-02-06` só descrição CARNAVAL.
- [ ] **Step 4: `npm test` → FAIL.**
- [ ] **Step 5: Implementar `js/importar.js`; gerar `tests/fixtures/2027.json`.**
- [ ] **Step 6: `npm test` → PASS. Conferir à mão 3 meses do resumo contra o Excel.**
- [ ] **Step 7: Commit** `feat: importação da planilha do Excel`.

---

### Task 3: Banco (SQL) e camada de dados

**Files:**
- Create: `sql/001_agenda.sql`, `sql/verificar.sql`, `js/config.js`, `js/dados.js`

**Interfaces:**
- SQL produz: tabela `public.agenda_eventos` (colunas do spec, check `programacao is not null or descricao is not null`, índice em `data`); RLS: `agenda_leitura` `for select to anon, authenticated using (true)`; `agenda_escrita` `for all to authenticated using (public.eh_admin()) with check (public.eh_admin())`; função `public.agenda_substituir_ano(p_ano int, p_eventos jsonb) returns int` (`security invoker`, lança exceção se `not eh_admin()`, apaga o ano e insere os novos numa transação, devolve quantos gravou); `grant execute` só para `authenticated`. Tudo idempotente (`if not exists`, `create or replace`, `drop policy if exists`); não toca em `admins` nem em `eh_admin`.
- `js/dados.js` produz:
  - `cliente` (supabase-js)
  - `carregarMes(ano, mes): Promise<{ eventos: Evento[], doCache: boolean }>` — lê do banco; grava/lê cache `localStorage['agenda:AAAA-MM']`; em erro devolve o cache com `doCache: true` ou lança
  - `mesesComDados(): Promise<string[]>` ('AAAA-MM', ordenado)
  - `salvarEvento(ev): Promise<Evento>`, `apagarEvento(id)`, `reordenar(iso, ids: number[])`, `substituirAno(ano, eventos): Promise<number>`
  - `entrar(email, senha)`, `sair()`, `sessaoAtual()`

- [ ] **Step 1: Escrever `sql/001_agenda.sql`.**
- [ ] **Step 2: Escrever `sql/verificar.sql`** no modelo do `meta-biblica` (begin … rollback): anon lê; anon não grava (`insufficient_privilege`); autenticado não-admin não grava; admin grava; `agenda_substituir_ano(2099, …)` troca e devolve a contagem; não-admin chamando a função recebe erro.
- [ ] **Step 3: `js/config.js`** com os mesmos URL/chave do `meta-biblica`; `js/dados.js` com as funções acima.
- [ ] **Step 4: Verificação (usuário):** pedir ao usuário que rode `001_agenda.sql` e depois `verificar.sql` no SQL Editor; esperado "Success" sem `FALHA`. Enquanto isso não acontecer, as telas usam `?mock` (Task 4).
- [ ] **Step 5: Commit** `feat: tabela da agenda no Supabase com RLS e camada de dados`.

---

### Task 4: Página pública responsiva

**Files:**
- Create: `index.html`, `css/base.css`, `js/publico.js`, `js/compartilhar.js`, `assets/*` (copiar de `..\cesta-basica`)

**Interfaces:**
- Consumes: `carregarMes`, `mesesComDados` (Task 3); `agruparPorDia`, `compactar`, `mesPadrao` (Task 1)
- Com `?mock` na URL, `publico.js` usa `tests/fixtures/2027.json` em vez do Supabase.
- `compartilhar.js` produz: `textoWhatsApp(dias, ano, mes, compacto): string`, `arquivoIcs(dias, ano, mes): string` (`PRODID:-//INVB//Agenda//PT`; aqui não há Apps Script, então `//` em string é permitido), `compartilharOuBaixar(blob, nome)`. Portar de `legado-apps-script/Index.html`.

- [ ] **Step 1: Teste** `tests/compartilhar.test.js`: `textoWhatsApp` de jan/2027 começa com `*AGENDA · JANEIRO 2027*`, contém `03/01 (DOM)` e `CEIA DO SENHOR`; `arquivoIcs` tem um `BEGIN:VEVENT` por item com programação e `DTSTART` com data e hora quando o horário é simples (`19h30` → `T193000`).
- [ ] **Step 2: `npm test` → FAIL; implementar `compartilhar.js`; `npm test` → PASS.**
- [ ] **Step 3: Montar `index.html` + `base.css` + `publico.js`** — layout da v31 com paleta/Montserrat, logo e rodapé no estilo de `cesta-basica`; faixa de meses do ano exibido, setas atravessam anos; alternância compacto (lembrada em `localStorage`); estados: carregando, vazio (Review Focus 1), cache (Review Focus 4), erro.
- [ ] **Step 4: Verificar no navegador** com `?mock` (servidor `python -m http.server 8770`), em cada tamanho da matriz do spec, retrato e paisagem: nada cortado, sem rolagem horizontal, barra de ações + cabeçalho ≤ 20% da altura em 568×320 (Review Focus 3), descrição longa de 07/02 quebra dentro do cartão (Review Focus 2). Fevereiro e dez/2026 (vazio) conferidos.
- [ ] **Step 5: Commit** `feat: página pública da agenda`.

---

### Task 5: Imagem 1080×1920

**Files:**
- Create: `js/imagem.js`, `tests/imagem.test.js`
- Modify: `js/publico.js` (botão Gerar imagem)

**Interfaces:**
- Produces:
  - `layoutImagem(blocos: { alturaBase: number }[], opcoes): { k: number, colunas: number[][], legivel: boolean }` — puro: área útil = 1920 − cabeçalho − rodapé; distribui blocos em 2 colunas na ordem (coluna 1 cheia primeiro), procura o maior `k` (de 1.4 até 0.5, passo 0.02) em que a coluna mais alta cabe; `legivel = k >= 0.62`
  - `gerarImagem(dias, outros?, { ano, mes, compacto }): Promise<Blob>` — canvas 1080×1920 (desenhado em escala 2 e reduzido), só dias com itens, colunas esticadas para terminar na mesma altura

- [ ] **Step 1: Testes de `layoutImagem`:** 10 blocos pequenos → `k` alto e todos presentes; 40 blocos → `k` menor mas soma de cada coluna × k ≤ área; nenhum bloco perdido ou duplicado; `legivel` falso abaixo de 0.62.
- [ ] **Step 2: `npm test` → FAIL; implementar `layoutImagem`; PASS.**
- [ ] **Step 3: Implementar `gerarImagem`** portando o desenho de cartões/fixos/cabeçalho/rodapé da v31 para 1080×1920; quando `legivel` for falso, a tela mostra "O mês está muito cheio para uma imagem legível; use o modo compacto" e ainda gera.
- [ ] **Step 4: Verificar visualmente** salvando PNGs de mar, mai e ago/2027 (os mais cheios) nos dois modos; conferir 1080×1920 exatos, nada cortado, letra do nome ≥ ~22 px no PNG final no modo compacto. Se o modo normal ficar ilegível, parar e avisar o usuário (spec).
- [ ] **Step 5: Commit** `feat: imagem do mês em 1080×1920`.

---

### Task 6: Admin — login, editor do mês e importação

**Files:**
- Create: `admin.html`, `css/admin.css`, `js/admin.js`, `js/tela-importar.js`

**Interfaces:**
- Consumes: `entrar`, `sair`, `sessaoAtual`, `carregarMes`, `salvarEvento`, `apagarEvento`, `reordenar`, `substituirAno` (Task 3); `agruparPorDia(..., {incluirVazios:true})` (Task 1); `interpretarPlanilha` (Task 2)
- SheetJS por CDN só em `tela-importar.js`: `XLSX.read(buf, { cellDates: true })`, `sheet_to_json(ws, { header: 1, raw: true })` → `{ nome, linhas }`.

- [ ] **Step 1: Login** — sem sessão mostra só o formulário; erro "E-mail ou senha incorretos"; usuário logado que não é admin vê "Esta conta não é administradora" (testa gravando nada: consulta `rpc('eh_admin')`).
- [ ] **Step 2: Editor do mês** — todos os dias do mês; adicionar/editar (Data, Programação, Horário, Descrição; Programação e Horário com `<datalist>` dos valores já usados), apagar com confirmação, subir/descer; salva na hora e mostra "Salvo".
- [ ] **Step 3: Importar** — escolher `.xlsx` → resumo por mês + avisos; se o ano já tem dados, aviso de substituição; botão Gravar chama `substituirAno`; erro mantém dados (Review Focus 5).
- [ ] **Step 4: Verificar no navegador** com `?mock` (escrita simulada em memória) nos tamanhos 375×667, 844×390 e 1440×900; importar o `v3.AGENDA INVB 2027.xlsx` real e conferir o resumo com o Excel (12 meses).
- [ ] **Step 5: Commit** `feat: área de admin com editor e importação`.

---

### Task 7: README, publicação e conferência final

**Files:**
- Create: `README.md`

- [ ] **Step 1: README em português** — o que é, como rodar local, passo a passo: (1) SQL no Supabase; (2) repositório `agenda-invb` + Pages (branch `main`, raiz); (3) DNS `agenda` CNAME `allanbfr77.github.io`; (4) entrar no admin e importar o Excel.
- [ ] **Step 2: Commit** `docs: README com passo a passo`.
- [ ] **Step 3: Publicar** — com a autorização do usuário: criar o repositório (ele cria, ou o Claude via navegador), `git push`, ativar Pages com domínio. Não publicar antes do usuário confirmar.
- [ ] **Step 4: Conferência no ar** — `https://agenda.invbotafogo.com.br` abre; com dados importados, jan/2027 aparece; imagem gerada no celular (o usuário confirma).
