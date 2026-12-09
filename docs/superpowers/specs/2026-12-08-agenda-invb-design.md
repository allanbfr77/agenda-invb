# Agenda INVB — site próprio (GitHub Pages + Supabase)

Data: 2026-12-08 · Status: rascunho para aprovação

## Intenção e porquê

A agenda mensal da INVB hoje é um app do Google Apps Script lendo uma planilha do Google (uma aba por mês). O usuário quer deixar de depender do Google Sheets e ter um **site próprio da agenda**, em `agenda.invbotafogo.com.br`, com o mesmo visual dos outros endereços da igreja (invbotafogo.com.br, cestabasica, evangelismo…):

1. **Página pública:** qualquer pessoa acompanha a agenda do mês e navega pelos meses.
2. **Área de admin:** o usuário edita a agenda direto no site.

O principal uso continua sendo **gerar a imagem do mês para o WhatsApp**.

## Objetivos

- Página pública com a agenda do mês, navegação entre meses, modo normal e modo compacto, como no app atual (versão 31).
- Imagem exportada em **1080 × 1920**, **sempre uma imagem só**, com **apenas as datas que têm algo** (programação ou descrição).
- Área de admin com login: criar, editar, apagar e ordenar programações; importar uma planilha do Excel.
- Importar a agenda de 2027 (`v3.AGENDA INVB 2027.xlsx`).
- Totalmente responsivo em celulares de qualquer tamanho, na vertical e na horizontal (rotação), além de tablet e computador.

## Fora do escopo (decisão do usuário)

- O calendário da home de invbotafogo.com.br e o `calendario.ics` assinável **continuam lendo a planilha** por enquanto. Nada muda no repositório do site principal.
- Contas para outras pessoas; só existe o perfil admin.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Imagem exportada cortada ou com texto sobreposto.
- Quem não é admin conseguir alterar a agenda (a chave do Supabase é pública no código; a proteção tem que estar no banco).
- Layout quebrado em algum celular ou ao girar a tela.
- Precisar de terminal, Node ou build para publicar uma mudança.

## Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **1. HTML/CSS/JS sem build + supabase-js via CDN (escolhida)** | Mesmo modelo do `meta-biblica`, que já usa esse Supabase; sobe os arquivos e está no ar; reaproveita o código do app atual | Menos estrutura se crescer muito |
| 2. React/Vite como o site principal | Organização de projeto grande | Exige Node e pipeline de build para um site pequeno |
| 3. Página dentro do site principal | Visual herdado de graça | O usuário quer um site à parte |

## Decisões do usuário

- Site separado em `agenda.invbotafogo.com.br`, mesmo estilo dos demais sites da igreja.
- Supabase como banco (o usuário tem conta).
- Manter modo compacto e exportação da imagem para o WhatsApp.
- Imagem 1080 × 1920, sempre **uma** imagem.
- Na imagem só entram datas com algo cadastrado; datas vazias ficam de fora.
- "Datas especiais" passa a se chamar **"Outros eventos"**.
- Dias que têm só descrição, sem programação (FERIADO, CARNAVAL, DIA INTERNACIONAL DAS MULHERES), **entram** e mostram só a descrição.
- Home e `.ics` do site principal ficam como estão.
- Responsivo em todas as resoluções, vertical e horizontal.

## Decisões do Claude (propostas, podem ser corrigidas)

- **Mesmo projeto Supabase do `meta-biblica`**, com tabelas próprias prefixadas `agenda_`, reaproveitando a tabela `public.admins` que já existe (o mesmo login vale nos dois). Evita o limite de projetos do plano grátis.
- **Repositório** `allanbfr77/agenda-invb`, pasta `C:\Projetos\INVB\agenda`, GitHub Pages com `CNAME` = `agenda.invbotafogo.com.br`.
- **Vermelho da planilha é ignorado:** todas as descrições e todos os sábados/domingos estão em vermelho, então a cor não carrega informação. A descrição vira a pílula; fim de semana é calculado pela data.
- **Horário guardado como texto já normalizado** ("19h30", "10h e 19h", "21h às 0h15"); a importação converte `19:30` e `10:00 e 19:00`.
- **Botão "Importar planilha" no admin**, com prévia antes de gravar, para o usuário carregar 2028 sozinho. A agenda de 2027 é importada pelo próprio usuário por esse botão (o Claude não entra com a senha dele); o Claude confere a prévia com o arquivo.
- **Mês que abre por padrão:** o mês atual; se ele não tiver nada cadastrado, o primeiro mês seguinte que tiver (hoje, dez/2026 → jan/2027).
- **Código do app atual reaproveitado:** agrupamento por dia, detecção da programação fixa do modo compacto (mesmo título, dia da semana e horário em ≥ 60% das semanas, mínimo 2), "exceto dd/mm", cópia em texto para WhatsApp e exportação `.ics` do mês.
- **Pasta `legado-apps-script/`** fica só no computador (no `.gitignore`), como referência. O `.xlsx` também não vai para o repositório.

## Arquitetura

- **Hospedagem:** GitHub Pages, arquivos estáticos.
- **Front-end:** HTML + CSS + JS em módulos (`<script type="module">`), sem build. CDN: `@supabase/supabase-js` v2 e SheetJS (só na tela de importação). Fonte Montserrat (Google Fonts), Font Awesome se precisar de ícones, como o site principal.
- **Páginas:** `index.html` (pública) e `admin.html` (admin). CSS compartilhado.
- **Back-end:** Supabase (Postgres + Auth, login por e-mail e senha; cadastro público desligado, a conta já existe).
- **Cache no navegador:** a página pública mostra o que tem em `localStorage` na hora e atualiza com o banco em seguida.
- **Aviso operacional:** no plano grátis o Supabase pausa projetos sem acesso por 7 dias; com a página pública aberta por membros isso é improvável, e reativar é um clique.

### Modelo de dados

`agenda_eventos`
- `id` bigint identity PK
- `data` date not null
- `ordem` int not null default 0 (ordem dentro do dia)
- `programacao` text null (ex.: "CULTO")
- `horario` text null (ex.: "10h e 19h")
- `descricao` text null (ex.: "CEIA DO SENHOR")
- `atualizado_em` timestamptz default now()
- check: `programacao` ou `descricao` preenchido.
- índice em `data`.

RLS: `select` liberado para todos (anon e authenticated); `insert/update/delete` só para usuário autenticado cujo e-mail esteja em `public.admins` (comparação sem diferenciar maiúsculas). O SQL usa `create table if not exists` para não tocar no que o `meta-biblica` já criou. Uma função `agenda_substituir_ano(ano, eventos jsonb)` faz a importação de um ano numa transação só (apaga o ano e grava os novos), também restrita a admin.

### Regras de exibição

- Programação e descrição sempre em MAIÚSCULAS na tela e na imagem.
- Sábado e domingo: data com destaque escuro. Dia só com descrição: destaque dourado (como o antigo NATAL).
- Modo compacto: bloco **"Toda semana"** (programação fixa) + **"Outros eventos"** (o resto, incluindo ocorrências da programação fixa que tenham descrição).

## Telas

### Pública (`index.html`)
Cabeçalho escuro com logo e nome da igreja, mês e ano, setas e faixa de meses do ano; navegação passa de um ano para outro. Alternância normal / compacto. Lista de dias em cartões. Barra de ações fixa embaixo: **Gerar imagem**, **Copiar texto**, **Agenda (.ics)**. Rodapé no estilo dos outros sites.

### Admin (`admin.html`)
1. **Login** (e-mail e senha). Sem sessão, nada mais abre.
2. **Mês** — mesma navegação da pública; lista dos dias do mês (todos, inclusive os vazios, para poder preencher). Em cada dia: adicionar programação; cada item com editar, apagar, subir/descer. Formulário com Data, Programação, Horário, Descrição (Programação e Horário com sugestões das já usadas).
3. **Importar planilha** — escolhe o `.xlsx`, mostra a prévia por mês (quantos dias e itens, e uma amostra), avisa se o ano já tem dados e que serão substituídos, e grava ao confirmar.
4. Link "Ver página pública" e "Sair".

```
┌ AGENDA INVB · admin ─────────── [Importar] [Sair] ┐
│  ‹  Janeiro 2027  ›                               │
│  03 DOM  CULTO · 10h e 19h · CEIA DO SENHOR  ✎ 🗑 │
│          + adicionar                              │
│  04 SEG  + adicionar                              │
│  06 QUA  CULTO · 19h30                       ✎ 🗑 │
└───────────────────────────────────────────────────┘
```

### Importação do Excel
Uma aba por mês. Cabeçalho na linha com "DIA / DATA / PROGRAMAÇÃO / HORÁRIO / DESCRIÇÃO". Linhas sem data herdam a data da linha anterior (vários itens no mesmo dia). Linhas sem programação e sem descrição são ignoradas. Data vem como data do Excel; horário como hora do Excel ou texto. Trechos como "LOCAL: A SER DEFINIDO" ficam na descrição como estão.

## Imagem exportada

- **1080 × 1920**, uma imagem, PNG, escala 2 internamente para nitidez (saída final em 1080 × 1920).
- Cabeçalho (mês, ano) e rodapé ("NOVA VIDA BOTAFOGO" + "VENHA ADORAR CONOSCO!") como na versão 31, com a paleta e a fonte do site.
- Duas colunas; só datas com algo; as duas colunas terminam na mesma altura.
- O tamanho do texto se ajusta para caber numa imagem; o mínimo é o que ainda se lê no celular. O modo (normal ou compacto) segue o que está selecionado na tela.
- No celular, compartilha direto (Web Share API) quando possível; senão, baixa o arquivo.
- Validar com o mês mais cheio de 2027 nos dois modos; se no modo normal ficar ilegível, avisar o usuário antes de seguir.

## Responsividade

- Larguras de 320 px a desktop; vertical e horizontal.
- Celular na horizontal (altura ~320–430 px): cabeçalho encolhe, barra de ações fica compacta, nada fixo cobre mais que ~20% da altura.
- Áreas seguras (notch) respeitadas com `env(safe-area-inset-*)`.
- Alvos de toque ≥ 44 px.
- Matriz de teste: 320×568, 375×667, 390×844, 412×915, 568×320, 844×390, 768×1024, 1024×768, 1440×900.

## Visual

Identidade de invbotafogo.com.br: escuro `#14110e`/`#0b0b0c`, dourado `#e6b23e`, dourado claro `#f6d27a`, off-white `#f6f5f1`, fonte Montserrat. Logo, ícone e fundo iguais aos de `cesta-basica` (`logo.png`, `icone.png`, `fundo.webp`). Fundo claro no conteúdo, como na versão 31.

## O que o usuário precisa fazer (passo a passo em português no README)

1. Rodar o SQL da agenda no SQL Editor do Supabase (projeto do `meta-biblica`).
2. Criar o repositório `agenda-invb` no GitHub e ativar o Pages (ou o Claude faz pelo navegador, se ele autorizar).
3. No DNS do domínio, criar `agenda` → CNAME → `allanbfr77.github.io`.
4. Entrar no admin e importar o `.xlsx` de 2027.

## Deixado para quem construir

- Organização dos arquivos JS e CSS.
- Detalhes finos de espaçamento dentro da paleta.
- Mensagens de erro e estados de carregamento.
- SQL de verificação das políticas (como o `verificar.sql` do `meta-biblica`).
