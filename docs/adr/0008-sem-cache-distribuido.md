# ADR-0008 — Sem Redis

**Status:** aceito

## Contexto

"App de analytics com dashboard e ranking" sugere cache. A intuição não se
aplica aqui por causa de dois fatos:

1. **O dado muda uma vez por dia.** O collector roda às 03:00 UTC e nada muda
   até a próxima madrugada.
2. **O resultado já é pré-computado e durável.** `RepositoryMetrics` existe
   porque o score percentil precisa ser batch — e como ele já está materializado
   no Postgres, toda query de leitura é um `SELECT` indexado sobre ~500 linhas.

Redis seria uma terceira cópia do mesmo número, com invalidação para manter.

## Decisão

Três camadas de cache, nenhuma delas um serviço novo:

| Camada | Mecanismo |
|---|---|
| Banco | `RepositoryMetrics` — o resultado já materializado |
| API | `Cache-Control: public, max-age=1800, stale-while-revalidate=86400` |
| Web | RSC com `fetch(..., { next: { revalidate: 1800 } })` |

## Consequências

- Um container a menos, uma dependência a menos, uma falha a menos.
- Sem invalidação de cache para escrever ou depurar.
- `stale-while-revalidate` de 24h significa que a API pode ficar fora do ar por
  um deploy sem o site quebrar.
- O cache do Next é em disco/memória por instância. Com uma réplica
  ([ADR-0005](0005-instancia-unica-por-causa-do-cron.md)), não há incoerência
  entre instâncias.
- Se algum dia o tráfego justificar, o próximo passo é CDN na frente do web —
  não Redis atrás da API.

## Quando isto passaria a estar errado

Se surgir dado por usuário (favoritos, listas), escrita em tempo real, ou
ranking recalculado sob demanda com parâmetro do usuário. Nada disso está no
roadmap, e todos exigiriam repensar o modelo antes de exigir Redis.
