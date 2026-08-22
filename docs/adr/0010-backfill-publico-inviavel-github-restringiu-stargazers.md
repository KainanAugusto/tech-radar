# ADR-0010 — Backfill de stars via API pública sai de escopo

**Status:** aceito · supersede a Fase 1.5 do [ROADMAP](../ROADMAP.md) e a parte
executável do [ADR-0003](0003-backfill-so-de-stars.md)

## Contexto

A Fase 1.5 do roadmap era um spike isolado com uma pergunta objetiva: o
GraphQL `stargazers(orderBy: { field: STARRED_AT, direction: DESC })` pagina
do mais recente para trás? O ADR-0003 já previa os dois desfechos — se sim,
backfill de 90 dias via GraphQL; se não, fallback REST dentro do teto de ~400
páginas. **Nenhum dos dois caminhos existia em código ainda** (`pnpm backfill`
apontava para `src/cli/backfill.ts`, que nunca foi escrito).

### Medição contra a API real (2026-08-22, token classic com escopo `repo`)

**GraphQL** — `stargazers` sempre volta vazio, com ou sem `orderBy`, em
qualquer repo testado (`honojs/hono`, `vercel/next.js`, `octocat/Hello-World`):

```
{"data":{"repository":{"stargazerCount":31766,
  "stargazers":{"pageInfo":{"hasNextPage":false,"endCursor":null},"edges":[]}}}}
```

`stargazerCount` (contagem simples) funciona normalmente — só a conexão que
expõe `starredAt` por usuário está afetada. `forks` e `issues` no mesmo repo,
mesma query, retornam dados completos — não é um problema de token quebrado
nem de rate limit, é específico da conexão `stargazers`.

**REST** — `GET /repos/{owner}/{repo}/stargazers` responde `404 Not Found`
quando autenticado (era `401 Requires authentication` sem token, então o
endpoint existe — só nega acesso a quem não é admin/collaborator do repo):

```
$ curl -H "Authorization: Bearer $TOKEN" \
    https://api.github.com/repos/octocat/Hello-World/stargazers
{"message":"Not Found","documentation_url":".../rest/activity/starring#list-stargazers"}
```

Confirmado contra o [GitHub Changelog de 2026-06-30](https://github.blog/changelog/2026-06-30-upcoming-access-restrictions-to-public-api-endpoints-and-ui-views/):
GitHub restringiu `/repos/{owner}/{repo}/stargazers` (REST) e a conexão
equivalente em GraphQL a admins/collaborators do repositório, para reduzir uso
indevido de dados de stargazers para spam. A mudança **não tem alternativa
documentada** — não existe endpoint substituto que exponha `starred_at` para
repositórios de terceiros.

O ADR-0003 já classificava isso corretamente como o único risco real: "**A
série histórica que não foi coletada não existe em lugar nenhum**." A parte
que não estava prevista é que a série *que existia* deixasse de ser acessível
de fora do repositório.

## Decisão

1. **Backfill de stars via API pública do GitHub sai de escopo.** Não existe
   caminho — nem GraphQL nem REST — para reconstruir `starred_at` de um repo
   que o token não administra. `pnpm backfill` não será implementado nos
   moldes do ADR-0003.
2. **O produto nasce sem atalho de histórico.** `daysTracked` cresce só pela
   coleta diária real, a partir de quando cada repo entrou no radar. Os gates
   de `historyQuality` (CLAUDE.md #8, REGRAS-DE-NEGOCIO.md §3) continuam
   exatamente como especificados — eles já foram desenhados para tratar
   histórico parcial como caminho normal, então nenhuma fórmula muda.
3. **Consequência de calendário, não de código:** todo repo novo passa
   literalmente por `BUILDING` (7 dias) → `PARTIAL` (14–29 dias, elegível a
   Hidden Gem a partir do dia 14) → `FULL` (30 dias, momentum). Isso eleva a
   prioridade da Fase 1 — "deploy contínuo no servidor" — de item de
   fechamento para **o único mecanismo que faz o produto sair do estado
   `BUILDING`**. Antes deste ADR, um deploy atrasado custava "menos dias de
   enriquecimento de forks/contributors"; agora custa "menos dias de
   qualquer coisa".
4. **`pnpm backfill` removido dos `scripts` de `package.json`** (raiz e
   `apps/api`) — apontava para um arquivo que nunca chegou a existir, e agora
   não vai existir nestes moldes.
5. **O schema não muda.** `SnapshotSource.BACKFILL`, `CollectorRunKind.BACKFILL`
   e a nulabilidade de `forks`/`contributors`/`commits30d`/`openIssuesAndPrs`
   em `Snapshot` continuam no schema — não por bagagem, mas porque a regra de
   ouro do schema é "coluna se adiciona depois, histórico não" e porque um
   caminho de entrada manual (dump fornecido pelo dono do repo, por exemplo)
   continua tecnicamente possível, só deixou de ser automatizável contra
   repositório de terceiros. Se esse caminho nunca for usado, o enum fica
   como documentação de uma tentativa registrada — mais barato do que
   remover e ter que reexplicar o `null` de `forks` do zero.

## Consequências

- [ROADMAP.md](../ROADMAP.md) Fase 1.5 fecha com resultado negativo, não com
  código. O spike cumpriu o propósito — responder a pergunta antes de
  construir em cima dela.
- [COLETA-DE-DADOS.md](../COLETA-DE-DADOS.md) e [ARQUITETURA.md](../ARQUITETURA.md)
  atualizados para não descrever `backfill/` como módulo ativo.
- A UI já tratava `historyQuality: 'BUILDING'` como caminho legítimo desde a
  Fase 3 (verificado com 315/316 repos em `BUILDING` no lançamento) — o
  produto não fica "quebrado" por isso, só demora mais para acumular as
  seções que dependem de janela de 30 dias.
- Se o GitHub reverter ou criar uma via alternativa (ex.: escopo de app
  autorizado pelo dono do repo), isso é um ADR novo, não uma reedição deste.

## Alternativas rejeitadas

**Pedir para o dono de cada repo do `data/repos.yaml` autorizar uma GitHub
App como collaborator só para ler stargazers.** Tecnicamente contornaria a
restrição (admins/collaborators têm acesso), mas exigiria ação humana de
terceiros para cada um dos ~300+ repos monitorados, incluindo projetos como
Next.js e Kubernetes. Não escala e não é o tipo de dependência que um projeto
de portfólio deveria ter.

**Estimar histórico de stars por interpolação/regressão a partir de dados
públicos indiretos (ex.: menções em release notes, tráfego de npm/crates).**
Dado fabricado com passos extras. Mesma objeção do ADR-0003 a "gerar
snapshots históricos plausíveis".

**Manter `pnpm backfill` como stub que sempre falha, "para documentar a
intenção".** Código morto que engana leitura — CLAUDE.md já pede para não
manter meio-implementado. Este ADR é o registro; o script não precisa existir
para isso.
