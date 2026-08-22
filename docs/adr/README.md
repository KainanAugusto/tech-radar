# Architecture Decision Records

Decisões deliberadas do Tech Radar. Existem porque quase todas parecem
**erro** para quem chega depois — e "consertar" qualquer uma delas piora o
sistema.

Leia o ADR antes de mudar o comportamento que ele descreve. Se a decisão
realmente precisar mudar, escreva um novo ADR que supersede o antigo em vez de
editar o histórico.

| # | Decisão | Parece errado porque… |
|---|---|---|
| [0001](0001-categories-como-array-de-enum.md) | `categories` é array de enum, não tabela com FK | "Categoria devia ser entidade normalizada" |
| [0002](0002-open-issues-inclui-prs.md) | O campo se chama `openIssuesAndPrs` | "O nome tá estranho, é só open issues" |
| [0003](0003-backfill-so-de-stars.md) | Backfill reconstrói só `stars` | "Faltou backfillar forks e contributors" |
| [0004](0004-language-radar-mede-curadoria.md) | Language Radar tem rótulo defensivo | "É só um gráfico de linguagens, o rótulo é verboso" |
| [0005](0005-instancia-unica-por-causa-do-cron.md) | API roda com 1 réplica | "Devia escalar horizontalmente" |
| [0006](0006-discovery-semanal-habilita-hidden-gems.md) | Existe job de discovery no MVP | "A spec dizia lista curada, sem discovery" |
| [0007](0007-score-amortecido-e-percentil.md) | Score usa taxa amortecida + percentil | "Crescimento é `(depois-antes)/antes`, e pronto" |
| [0008](0008-sem-cache-distribuido.md) | Não tem Redis | "App de analytics precisa de cache" |
| [0009](0009-identidade-visual-radar-e-alocacao-de-motion.md) | Identidade "radar instrumento" + 7 libs de motion, cada uma com 1 função | "É dark mode com acento, igual todo dev tool" / "por que tantas libs de animação" |
| [0010](0010-backfill-publico-inviavel-github-restringiu-stargazers.md) | `pnpm backfill` não existe e não vai existir contra a API pública | "Faltou implementar o backfill que o ADR-0003 e o roadmap prometem" |
