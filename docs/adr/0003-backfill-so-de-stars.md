# ADR-0003 — Backfill reconstrói só `stars`

**Status:** aceito · execução prática superada por
[ADR-0010](0010-backfill-publico-inviavel-github-restringiu-stargazers.md) —
GitHub restringiu o endpoint de stargazers em 2026-06-30, então o job
`pnpm backfill` descrito aqui não é mais construível contra a API pública. O
raciocínio abaixo (por que só `stars` seria recuperável, nulabilidade do
schema, `daysTracked` por span) continua correto e vale para o schema.

## Contexto

Growth Score é diferença entre snapshots. No dia 1 existe um snapshot, logo
zero deltas: Trending vazio, Hidden Gems vazio, crescimento por linguagem
vazio, gráfico de detalhe com um ponto. O produto fica inutilizável por ~30
dias — fatal para um portfólio.

O que o GitHub permite recuperar retroativamente:

| Métrica | Histórico recuperável? | Como |
|---|---|---|
| **stars** | **sim** | Cada star tem `starred_at` |
| forks | não | Nenhum endpoint expõe quando o fork ocorreu, de forma agregável |
| contributors | não | Só o estado atual |
| open issues | não | Reconstruir exigiria varrer todas as issues e suas transições de estado |
| commits | parcial e caro | Existe, mas seria varrer o histórico inteiro por repo |

Não é limitação de implementação. **A série histórica que não foi coletada não
existe em lugar nenhum.**

## Decisão

1. Backfill de **`stars` apenas**, dos últimos 90 dias, a partir de
   `starred_at`. Snapshot marcado `source = BACKFILL`, demais campos `null`.
2. **Collector em produção antes do frontend.** Rodando desde a semana 1, o
   histórico de forks/contributors/atividade se acumula naturalmente enquanto a
   UI é construída.
3. O Growth Score **renormaliza pesos** sobre os componentes disponíveis, então
   arranca star-only e ganha os outros conforme o cron acumula dias.

## Consequências

- Campos de `Snapshot` são nuláveis, **exceto `stars`**.
- Resolução de janela é **por métrica**: busca o snapshot mais recente em que
  aquele campo específico é não-null.
- `daysTracked` conta pelo span de snapshots, não por `firstSeenAt` — o
  backfill insere pontos anteriores à entrada no radar.
- Gráficos precisam distinguir visualmente o trecho backfillado. Apresentar
  dado reconstruído como medido diariamente seria desonesto.
- Snapshot `BACKFILL` **nunca** sobrescreve `LIVE`.
- Backfill é job manual (`pnpm backfill`), throttled, fora do cron diário.

## Alternativas rejeitadas

**Gerar snapshots históricos plausíveis.** Resolveria a tela na hora. É dado
fabricado — indefensável em entrevista, que é o propósito do artefato.

**Esperar 30 dias sem backfill.** Funciona, mas joga fora um histórico de
stars que está disponível de graça.

**Backfillar forks estimando por proporção com stars.** Inventar número e
chamar de dado. Não.
