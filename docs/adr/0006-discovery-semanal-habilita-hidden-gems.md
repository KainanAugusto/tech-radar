# ADR-0006 — Job de discovery entra no MVP

**Status:** aceito · contraria a especificação original de propósito

## Contexto

A especificação inicial dizia duas coisas incompatíveis:

> "Você pode começar com uma lista de 300–500 repositórios selecionados. E
> depois usar a API do GitHub para descobrir outros. **Mas não precisa fazer
> isso no MVP.**"

> "💎 HIDDEN GEMS — projetos que têm boa atividade, estão crescendo, **mas
> ainda têm relativamente poucas stars**. Isso dá personalidade ao produto."

Uma lista curada de projetos conhecidos — Next.js, Docker, Kubernetes,
PostgreSQL — **não contém nenhuma gem**. Por construção, todos são grandes e
já descobertos. Sem discovery, a seção Hidden Gems fica permanentemente vazia,
ou é preenchida com os menores projetos famosos, o que não é a mesma coisa.

As duas exigências se anulam. Uma tinha que ceder.

### Medição: semear gems à mão não funciona

A ideia inicial era semear ~40 repos pequenos à mão no `data/repos.yaml`, para
Hidden Gems ter candidatos desde o dia 1. **Foi tentado e medido.**

45 candidatos escolhidos justamente por parecerem "projetos menores" foram
verificados na API em 2026-08-17. Resultado: **apenas 1 caiu na faixa de
elegibilidade** (`h3js/h3`, 5.410 stars). Todos os outros estavam entre 9.152 e
124.332 stars — incluindo vários que a intuição classificava como pequenos
(`apache/datafusion` 9,1k, `paradedb/paradedb` 9,2k, `ClementTsang/bottom`
13,9k, `eza-community/eza` 23k).

A conclusão é quase tautológica em retrospecto: **projeto que se conhece de
cabeça não é escondido.** A curadoria humana é enviesada exatamente na direção
que exclui gems. Somando o fato de que estimativas de star count envelhecem
rápido, uma lista de gems escrita à mão é um artefato que já nasce errado.

## Decisão

Job semanal de discovery. É a **única** fonte de candidatos a Hidden Gem.

```
GET /search/repositories
  ?q=stars:200..8000 created:>{-12 meses} pushed:>{-30d} is:public archived:false
  &sort=stars&order=desc&per_page=100
```

`sort=updated` foi testado e descartado: traz listas de proxy, blocklists com
commit automático e repos-índice. `created:>` + `sort=stars` traz projeto novo
que já conquistou tração, que é um proxy honesto de crescimento — a Search API
não expõe crescimento diretamente. Filtros de ruído em
[COLETA-DE-DADOS.md](../COLETA-DE-DADOS.md#filtros-de-ruído).

## Consequências

- Search API tem limite próprio (**30 req/min**, máx. 1.000 resultados por
  query). O job pagina devagar e para em ~200 candidatos por rodada.
- Repo descoberto entra com `source = DISCOVERED` e `categories = []`.
- **Categoria continua sendo curadoria humana.** Descoberto fica sem categoria
  até alguém classificar no `repos.yaml`. Não se tenta inferir categoria
  automaticamente — era uma decisão correta da spec original e ela se mantém.
- O `q` varia entre rodadas (faixa de stars, linguagem) para não trazer sempre
  os mesmos.
- O conjunto monitorado cresce com o tempo. Como o score é percentil **dentro
  do conjunto**, o score de um repo pode mudar sem que ele tenha mudado. É
  esperado, e é por isso que `/methodology` explica que o score é relativo.
- **Hidden Gems só tem conteúdo ~14 dias depois da primeira rodada de
  discovery** (é o `daysTracked >= 14` da elegibilidade). Consequência direta de
  não ser possível semear gems à mão. Rode o discovery junto com o deploy da
  Fase 1, não na Fase 4 — o job é independente do frontend, e adiantá-lo é de
  graça.
- A faixa `200..8000` é uma constante nomeada, não um literal. Só a primeira
  safra de dados reais dirá se o teto está calibrado — num conjunto cuja mediana
  passa de 20k stars, é defensável que "escondido" chegue mais alto. Ajuste com
  dado na mão, não por intuição.

## Por que isso vale o escopo extra

É a parte tecnicamente mais interessante do projeto: o produto deixa de ser
"um dashboard de uma lista que eu digitei" e passa a descobrir coisa nova
sozinho. Também é o que dá sentido a Hidden Gems, que era a feature apontada
como diferencial na própria especificação.

## Alternativa rejeitada

**Só curar repos pequenos à mão, sem discovery.** Custo zero de código. Mas
além do pool ser fixo — as "gems" seriam sempre as mesmas e o produto nunca
descobriria nada — a medição acima mostra que a lista **não é construível**: de
45 tentativas, 1 acertou a faixa. E a palavra *discover* está na tagline do
produto.
