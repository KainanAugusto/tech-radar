# ADR-0007 — Taxa amortecida + ranking percentil

**Status:** aceito

Este é o ADR mais importante do projeto. O score é o diferencial do produto, e
as duas decisões abaixo são o que o tornam defensável.

## Contexto

### Problema 1 — percentual puro quebra o ranking

| Projeto | Antes → Depois | % |
|---|---|---|
| pequeno | 100 → 500 stars | **+400%** |
| grande | 10.000 → 12.000 stars | +20% |

Por percentual, qualquer projeto minúsculo domina para sempre: um repo indo de
2 para 10 stars seria o mais promissor do mundo. Por valor absoluto, o oposto —
só gigantes aparecem, e o ranking vira "lista dos mais estrelados", que é
exatamente o que este produto existe para não ser.

### Problema 2 — os números reais são planos

Medido na API: `honojs/hono` tem 31.695 stars. Um mês muito bom são ~900
stars — **3%**. Projeto estabelecido cresce 1–5% ao mês, ponto.

Uma coluna de `+1,2%` `+0,8%` `+2,1%` não tem contraste. Barras de progresso
todas coladas no zero. A tela não comunica nada, mesmo com o dado correto.

## Decisão

### 1. Taxa amortecida

```
taxa(antes, depois, K) = (depois - antes) / (antes + K)
```

`K` funciona como "público inicial imaginário": até ter K stars, o projeto é
tratado como maior do que é. Remove a alavancagem infinita dos números
pequenos sem apagar o mérito de crescer rápido.

`K_STARS = 500` · `K_FORKS = 50` · `K_CONTRIBUTORS = 10`

| Caso | % puro | Amortecido |
|---|---|---|
| 100 → 500 | +400% | **0,6667** |
| 10.000 → 12.000 | +20% | **0,1905** |
| 30.000 → 30.900 | +3% | **0,0295** |
| 100 → 105 | +5% | **0,0083** |

O foguete pequeno ganha do gigante por **3,5×**, não por 20×. E `100 → 105`
corretamente fica em último — o que o percentual puro (+5%) esconderia.

### 2. Ranking percentil

Cada componente vira percentil dentro do conjunto monitorado, e o score final é
a soma ponderada dos percentis.

Isso garante que o score **sempre** ocupe 0–100, independentemente de o
crescimento absoluto do mês ter sido modesto. É o que faz a barra de progresso
funcionar como elemento visual primário.

## Consequências

- **O score é relativo, não absoluto.** `87` significa "cresce mais que 87% dos
  projetos que acompanhamos", não "cresceu 87%". A UI é obrigada a dizer isso
  com essas palavras ([DESIGN.md § 4](../DESIGN.md#4-regras-dos-gráficos)).
- **Não existe calcular o score de um repo isolado.** Percentil exige o
  conjunto inteiro → recomputação é batch, em transação única.
- **O score de um repo muda quando o conjunto muda.** Entrada de novos repos
  pelo discovery redistribui percentis. Esperado; explicado em `/methodology`.
- Os cinco casos da tabela são **testes unitários obrigatórios**.
- `K` e os pesos são constantes nomeadas num único módulo, não literais
  espalhados.

## Alternativas rejeitadas

**Percentual puro.** Problema 1.

**Log do crescimento absoluto.** Resolve a escala, mas volta a favorecer repos
grandes: `log(2000)` > `log(400)` sempre.

**Z-score em vez de percentil.** Sensível a outlier — um repo explodindo
comprime todo o resto perto da média. Percentil é robusto por construção.

**Normalização min-max.** Um único outlier no topo empurra todo o resto para
perto de zero. Exatamente o problema visual que se quer evitar.

**Modelo de ML / LLM para "prever" crescimento.** Sem dado de treino, sem
target definido, e indefensável numa entrevista. Uma fórmula de duas linhas que
o autor explica em trinta segundos vale mais no portfólio.
