# ADR-0005 — API roda com uma réplica

**Status:** aceito

## Contexto

O agendamento usa `@nestjs/schedule`, que registra timers **dentro do processo
Node**. Não há coordenação entre processos.

Com duas réplicas do container `api`, às 03:00 UTC as duas disparam a coleta:

- 2× o consumo de rate limit (3.000 requests em vez de 1.500)
- Duas recomputações concorrentes de `RepositoryMetrics`, podendo intercalar
  transações e produzir ranking incoerente
- Log e `CollectorRun` duplicados, tornando a observabilidade confusa

O `@@unique([repositoryId, date])` do snapshot evita a linha duplicada no
banco, mas não evita nenhum dos problemas acima.

## Decisão

`deploy.replicas: 1` no `docker-compose.yml`, com comentário explicando por quê
no topo do arquivo.

## Consequências

- Escala vertical apenas. Irrelevante: a carga é ~500 leituras/dia de uma
  tabela pré-computada, com 30 min de cache HTTP na frente.
- Reinício do container = janela curta de indisponibilidade. Aceitável.
- Se o cron não rodar porque o container estava caído, o dia fica sem snapshot.
  Por isso a resolução de janela tolera gap
  ([REGRAS-DE-NEGOCIO § 3](../REGRAS-DE-NEGOCIO.md#3-resolução-de-janela)) e
  `CollectorRun` registra a falha.

## Se algum dia precisar escalar

Não aumente `replicas`. Separe primeiro:

1. Extraia o scheduler para um serviço próprio, `replicas: 1`, sem porta HTTP.
2. Aí a API vira stateless e escala à vontade.

Alternativa: advisory lock do Postgres (`pg_try_advisory_lock`) no início do
job. Umas 10 linhas, e é o caminho certo se um dia houver motivo real para
múltiplas réplicas. Hoje não há — e adicionar lock distribuído antes de existir
o segundo processo é complexidade sem contrapartida.
