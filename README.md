# Agenda · Igreja de Nova Vida em Botafogo

Site da agenda mensal da igreja, em `agenda.invbotafogo.com.br`.

- **Página pública** (`index.html`): agenda do mês, modo compacto, imagem 1080 × 1920 para o WhatsApp, texto para copiar e arquivo para a agenda do celular.
- **Admin** (`admin.html`): login, edição dia a dia (adicionar, editar, apagar, ordenar) e importação da planilha do Excel (um ano por vez).

HTML, CSS e JavaScript sem etapa de build, publicados pelo GitHub Pages. Os dados ficam no Supabase (o mesmo projeto do `meta-biblica`, tabela `agenda_eventos`).

## Rodar no computador

```powershell
python -m http.server 8770
```

- Página pública: http://localhost:8770/
- Admin: http://localhost:8770/admin.html
- Com `?mock` no fim do endereço, as páginas usam os dados de teste de `tests/fixtures/2027.json`, sem tocar no banco. No admin em modo de teste, qualquer senha entra (menos `errada`), e um e-mail que começa com `nao` simula uma conta sem permissão.

Testes:

```powershell
npm test
```

## Colocar no ar (uma vez)

1. **Banco.** No Supabase do `meta-biblica`, abra *SQL Editor*, cole e rode `sql/001_agenda.sql`. Depois rode `sql/verificar.sql` (não grava nada) e confira que todas as linhas dizem `ok`. Em seguida rode `sql/002_observacoes.sql` (rótulo e explicação das observações) e `sql/003_site_oficial.sql` (caixinha "Site" do admin).
2. **Repositório.** Crie o repositório `agenda-invb` no GitHub e envie este projeto. Em *Settings → Pages*, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`. O arquivo `CNAME` já aponta para `agenda.invbotafogo.com.br`.
3. **Domínio.** No painel de DNS de `invbotafogo.com.br`, crie um registro `CNAME` com nome `agenda` e valor `allanbfr77.github.io`. Quando o GitHub confirmar o domínio, marque *Enforce HTTPS*.
4. **Dados.** Abra `https://agenda.invbotafogo.com.br/admin.html`, entre com a conta de administrador e use **Importar planilha** com o `.xlsx` de 2027. Confira o resumo por mês antes de gravar.

## Planilha

Uma aba por mês, com as colunas **Data, Programação, Horário, Descrição** (o cabeçalho pode estar em qualquer linha). Linhas sem data pertencem ao dia da linha anterior. Um dia só com descrição (por exemplo, FERIADO) aparece como destaque daquele dia.

Importar um ano **troca a agenda inteira daquele ano**, inclusive o que foi editado no site. A troca é feita de uma vez: se der erro no meio, nada muda.

## Quem pode editar

Só os e-mails da tabela `public.admins` (a mesma do `meta-biblica`). A chave do Supabase no código é pública por natureza; quem protege a escrita são as regras do banco (RLS).

## Arquivos

| Caminho | O que faz |
|---|---|
| `js/formato.js` | Meses, dias da semana, horários (`19:30` → `19h30`) |
| `js/agenda.js` | Agrupa por dia e monta o modo compacto |
| `js/importar.js` | Lê as abas da planilha |
| `js/dados.js` | Supabase, cache no aparelho e modo `?mock` |
| `js/compartilhar.js` | Texto para WhatsApp e arquivo `.ics` |
| `js/imagem.js` | Imagem 1080 × 1920 |
| `js/publico.js` | Página pública |
| `js/admin.js`, `js/admin-logica.js`, `js/tela-importar.js` | Admin |
| `sql/` | Tabela, regras de acesso e função de importação |
