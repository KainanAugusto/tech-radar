# Regras de negócio — Growth, Momentum e Hidden Gems

Esta é a especificação do coração do produto. É normativa: o código em
`apps/api/src/scoring/` deve implementar exatamente isto, e a página
`/methodology` deve explicar exatamente isto ao usuário.

Mudar peso, constante ou gate exige, no mesmo commit: esta doc + os testes +
a página `/methodology`.

---

## 1. Por que não é percentual puro

O problema central de um ranking de crescimento:

| Projeto | Antes → Depois | Crescimento % |
|---|---|---|
| pequeno | 100 → 500 stars | **+400%** |
| grande | 10.000 → 12.000 stars | +20% |

Por percentual, qualquer projeto minúsculo domina o ranking para sempre — e
um repo indo de 2 para 10 stars viraria o projeto mais promissor do mundo.
Por valor absoluto acontece o oposto: só repos gigantes aparecem, e o ranking
vira "lista dos mais famosos", que é exatamente o que este produto não quer ser.

### Taxa amortecida

Uma constante no denominador resolve os dois lados:

```
taxa(antes, depois, K) = (depois - antes) / (antes + K)
```

`K` é um "público inicial imaginário": até um projeto ter K stars, ele é
tratado como se fosse maior do que é. Isso remove a alavancagem infinita dos
números pequenos sem apagar o mérito de crescer rápido.

| Constante | Valor | Por quê |
|---|---|---|
| `K_STARS` | 500 | Abaixo de ~500 stars a variação é ruído (um post no HN dá 300 stars) |
| `K_FORKS` | 50 | Forks são ~1 ordem de grandeza menos frequentes que stars |
| `K_CONTRIBUTORS` | 10 | Contributors são contados em dezenas, não milhares |

Resultado nos casos de referência (`K_STARS = 500`):

| Caso | % puro | Taxa amortecida |
|---|---|---|
| 100 → 500 | +400% | **0,6667** |
| 10.000 → 12.000 | +20% | **0,1905** |
| 5.000 → 5.400 | +8% | **0,0727** |
| 30.000 → 30.900 (mês real de projeto grande) | +3% | **0,0295** |
| 100 → 105 | +5% | **0,0083** |

O foguete pequeno ainda ganha do gigante — por **3,5×**, não por 20×. E o
`100 → 105` corretamente fica em último, o que o percentual puro (+5%)
esconderia.

> Estes cinco casos são os testes unitários obrigatórios do motor de score.

---

## 2. Ranking percentil

Taxas brutas vivem entre 0,008 e 0,67. Isso é inútil para uma barra de
progresso e para comparação visual. Então cada componente é convertido em
**percentil dentro do conjunto monitorado**:

```
pct(x, conjunto) = (nº de valores estritamente menores que x) / (n - 1) × 100
```

- Empates recebem o mesmo percentil.
- `n === 1` → retorna `50` (não há com quem comparar).
- O conjunto inclui **apenas repos onde a métrica está disponível**. Se só 120
  dos 500 repos têm histórico de forks, o percentil de forks é calculado
  dentro desses 120.

Exemplo completo, conjunto de 5:

| Repo | Taxa 30d | Ordem | Percentil |
|---|---|---|---|
| D (100→105) | 0,0083 | 1º | **0** |
| C (30k→30,9k) | 0,0295 | 2º | **25** |
| E (5k→5,4k) | 0,0727 | 3º | **50** |
| B (10k→12k) | 0,1905 | 4º | **75** |
| A (100→500) | 0,6667 | 5º | **100** |

**Por que percentil e não normalização linear:** o crescimento real de
projetos estabelecidos se concentra em 1–5% ao mês. Numa escala linear todas
as barras ficariam coladas perto do zero e a tela não comunicaria nada. O
percentil garante que o score sempre ocupe 0–100 e que a ordenação seja
legível, mesmo quando os números absolutos são modestos. É uma decisão de
produto tanto quanto de matemática — ver [docs/DESIGN.md](DESIGN.md).

**Consequência que precisa estar clara na UI:** o score é **relativo ao
conjunto monitorado**, não absoluto. Um score 90 significa "cresce mais que
90% dos projetos que acompanhamos", não "cresceu 90%". A página
`/methodology` diz isso com essas palavras.

---

## 3. Resolução de janela

Cron falha, servidor reinicia, dia fica sem snapshot. Portanto **nunca**
calcule `hoje - 30 dias` e busque aquela data exata.

```ts
interface ResolvedWindow {
  before: Snapshot;
  after: Snapshot;
  /** Dias reais entre os dois pontos. Pode não ser exatamente `windowDays`. */
  actualDays: number;
}

/**
 * Resolve a janela para UMA métrica. `metric` importa porque snapshots de
 * BACKFILL só têm `stars` — os outros campos são null e devem ser ignorados.
 */
function resolveWindow(
  snapshots: Snapshot[],   // ordenados por data asc
  windowDays: number,
  metric: 'stars' | 'forks' | 'contributors' | 'commits30d',
): ResolvedWindow | null;
```

Algoritmo:

1. `after` = snapshot mais recente com `metric` não-null.
2. `target` = `after.date - windowDays`.
3. `before` = snapshot mais recente com `metric` não-null e `date <= target`.
4. Se não existe `before` → `null` (repo novo demais para esta janela).
5. `actualDays = after.date - before.date`.
6. **Tolerância:** se `actualDays > windowDays * 1.5` → `null`. Um gap de 60
   dias não pode ser apresentado como janela de 30.

`actualDays` é devolvido até a UI: exibir "+3,0% em 32 dias" é honesto,
exibir "+3,0% em 30 dias" quando foram 32 não é.

### `daysTracked` e `historyQuality`

```
daysTracked = (data do snapshot mais recente - data do snapshot mais antigo) + 1
```

Conta pelo **span de snapshots**, não por `firstSeenAt`: o backfill de stars
insere pontos anteriores à entrada do repo no radar, e esse histórico conta.

| `daysTracked` | `historyQuality` | O que existe |
|---|---|---|
| `< 7` | `BUILDING` | Nada. `growthScore = null` |
| `7..29` | `PARTIAL` | Growth em janela de 7d. Sem momentum |
| `>= 30` | `FULL` | Growth em 30d + momentum |

---

## 4. Growth Score

Quanto o projeto cresceu. `0..100`, inteiro.

### Componentes e pesos

| Componente | Peso | Fórmula |
|---|---|---|
| Stars | **50%** | `pct(taxa(stars, K_STARS))` |
| Forks | **20%** | `pct(taxa(forks, K_FORKS))` |
| Atividade | **20%** | `pct(commits30d)` — nível, não taxa |
| Contributors | **10%** | `pct(taxa(contributors, K_CONTRIBUTORS))` |

Stars pesa metade porque é o único sinal com histórico recuperável e o mais
difícil de inflar por acidente. Contributors pesa menos porque é o número
menos confiável da coleta (aproximado pelo GitHub — ver
[COLETA-DE-DADOS.md](COLETA-DE-DADOS.md#contributors-é-aproximado)).

**Atividade** é `commits30d` ranqueado direto, sem amortecimento, porque é um
nível e não uma variação. Viés conhecido e aceito: monorepos e projetos com
bots de commit ficam inflados. Documentado em `/methodology`.

### Renormalização

Componente indisponível não zera o score — ele sai da conta e os pesos
restantes são reescalados:

```
peso_efetivo(i) = peso(i) / Σ peso(j)   para todo j disponível
growthScore = round( Σ peso_efetivo(i) × percentil(i) )
```

| Situação | Pesos efetivos | Exemplo (pct: stars 50, forks 62, ativ. 80, contrib. 30) |
|---|---|---|
| Tudo disponível | 0,50 / 0,20 / 0,20 / 0,10 | **56** |
| Stars + forks | 0,714 / 0,286 | **53** |
| Só stars (lançamento) | 1,0 | **50** |

Isto é o que permite o produto funcionar no dia 1: o histórico de stars vem
do backfill, os outros componentes entram sozinhos conforme o cron acumula
dias.

### Gates

- `daysTracked < 7` → `growthScore = null`, `historyQuality = 'BUILDING'`.
- Janela: usa a **maior janela disponível** entre 30d e 7d. Qual foi usada
  fica registrado em `scoreComponents`.
- Repo `archived` ou `active === false` recebe score, mas é excluído de
  Trending e de Hidden Gems.

### `scoreComponents`

Persistido em `RepositoryMetrics.scoreComponents` (JSON) e exposto na API.
Sem isso o score é caixa preta e a página de detalhe não tem o que mostrar:

```json
{
  "window": 30,
  "actualDays": 31,
  "components": [
    { "key": "stars",        "percentile": 50, "weight": 0.714, "available": true  },
    { "key": "forks",        "percentile": 62, "weight": 0.286, "available": true  },
    { "key": "activity",     "percentile": null, "weight": 0,   "available": false },
    { "key": "contributors", "percentile": null, "weight": 0,   "available": false }
  ]
}
```

---

## 5. Momentum Score

Growth responde "cresceu?". Momentum responde **"está acelerando agora?"** —
que é a pergunta mais interessante e a que diferencia este produto de uma
lista de mais-estrelados.

```
ritmo7  = taxa(stars, 7d)  × (30 / 7)     // extrapolado para escala mensal
ritmo30 = taxa(stars, 30d)
momentum = pct( ritmo7 - ritmo30 )
```

Se o ritmo dos últimos 7 dias, projetado para um mês, supera a média dos 30
dias, o projeto está ganhando força. Valor positivo = acelerando; negativo =
desacelerando.

Exemplo — repo com 30.000 stars:

```
7d:   30.000 → 30.300   taxa = 300/30.500   = 0,00984
      ritmo7 = 0,00984 × 30/7               = 0,04215
30d:  30.000 → 30.900   taxa = 900/30.500   = 0,02951
      diferença = 0,04215 - 0,02951         = +0,01265  → acelerando
```

**Gate:** exige as duas janelas → `historyQuality === 'FULL'`
(`daysTracked >= 30`). Caso contrário `null`, e a UI não exibe o indicador.
Não existe momentum "parcial": comparar 7d com 12d não significa nada.

---

## 6. Hidden Gem Score

Projetos com boa atividade, crescendo, mas ainda com relativamente poucas
stars. É a feature que dá personalidade ao produto.

### Elegibilidade

Todas as condições precisam valer:

| Condição | Por quê |
|---|---|
| `200 <= stars <= 8000` | Abaixo de 200 é ruído; acima de 8.000 já não é escondido |
| `pushedAt` nos últimos 30 dias | Projeto morto não é gem |
| `archived === false` | Idem |
| `active === true` | Repo existe |
| `daysTracked >= 14` | Precisa de sinal mínimo de crescimento |
| `growthScore !== null` | Sem growth não há gem |

### Fórmula

```
hiddenGemScore = round( 0,6 × growthScore + 0,4 × (100 - pct(stars, elegíveis)) )
```

O termo `(100 - pct(stars))` é o bônus de "ainda fora do radar": entre os
elegíveis, quem tem menos stars ganha mais. O percentil é calculado **dentro
do conjunto elegível**, não em todos os repos — comparar um projeto de 4k
stars com o Kubernetes tornaria o termo constante e inútil.

Exemplo: repo com 4.200 stars, `growthScore = 87`, percentil de stars entre os
elegíveis = 35:

```
0,6 × 87 + 0,4 × (100 - 35) = 52,2 + 26,0 = 78,2 → 78
```

> **Pré-requisito de dados:** Hidden Gems depende **inteiramente** do job
> semanal de discovery. Semear gems à mão no `repos.yaml` foi tentado e medido:
> de 45 candidatos escolhidos por parecerem "projetos menores", **1** caiu na
> faixa de elegibilidade. Projeto que se conhece de cabeça não é escondido.
> Ver [ADR-0006](adr/0006-discovery-semanal-habilita-hidden-gems.md).
>
> Consequência: a seção fica vazia até ~14 dias após a primeira rodada de
> discovery. Por isso o job de discovery sobe junto com a Fase 1, não na Fase 4.
>
> `200..8000` é constante nomeada e provisória. Num conjunto monitorado cuja
> mediana passa de 20k stars, é defensável que o teto suba. Calibre com a
> primeira safra de dados reais, não por intuição.

---

## 7. Regras de listagem

### Trending

```
FILTRO:  active = true AND archived = false AND historyQuality != 'BUILDING'
ORDEM:   growthScore DESC, starsDelta30 DESC, stars DESC
```

Desempate por delta absoluto e depois por stars mantém a ordem estável entre
execuções — importante para não embaralhar a home a cada coleta.

### Hidden Gems

```
FILTRO:  elegibilidade da seção 6
ORDEM:   hiddenGemScore DESC, growthScore DESC
```

### Language Radar

Por linguagem primária, considerando só repos `active`:

| Métrica | Definição |
|---|---|
| `trackedCount` | Nº de repos monitorados com essa linguagem primária |
| `medianStarsPct30` | **Mediana** do crescimento % em 30d |
| `medianGrowthScore` | **Mediana** do growthScore |
| `totalStars` | Soma de stars |

Mediana, não média: um único repo explodindo não pode sequestrar a barra de
uma linguagem inteira.

**Linguagem precisa de no mínimo 3 repos monitorados para aparecer.** Com 1 ou
2 a mediana é uma anedota.

> **`trackedCount` mede a curadoria, não o ecossistema.** "TypeScript tem mais
> repos" significa "escolhemos mais repos de TypeScript". A UI é obrigada a
> rotular como *"in our tracked set (n=X)"*. Além disso o GitHub atribui **uma
> só** linguagem primária, por contagem de bytes, e ela muda com o tempo.
> Ver [ADR-0004](adr/0004-language-radar-mede-curadoria.md).

---

## 8. Recomputação

O score usa ranking percentil, logo **não existe "calcular o score de um repo
isolado"**. É sempre batch sobre o conjunto inteiro:

```
coleta diária termina
   └─ carrega todos os repos ativos + snapshots das últimas 400 janelas
   └─ calcula taxas por repo e por métrica
   └─ monta os conjuntos de ranking (um por métrica, só com disponíveis)
   └─ calcula percentis → growthScore → momentum
   └─ monta conjunto de elegíveis → hiddenGemScore
   └─ substitui RepositoryMetrics inteiro, em UMA transação
```

Transação única porque um `RepositoryMetrics` parcialmente atualizado
significa ranking incoerente servido pela API.

O motor é **função pura**: recebe repos + snapshots, devolve métricas. Sem
Prisma, sem I/O, sem data do sistema. É o que o torna testável e é onde os
testes precisam ser densos.

## 9. Arredondamento e nulos

- Scores: inteiro, `Math.round`.
- Taxas persistidas: `Float`, sem arredondar (são para debug e breakdown).
- `starsPct30`: percentual real (`3.04` = 3,04%), 2 casas na exibição.
- `null` significa **"não há dados suficientes"**, nunca zero. A UI mostra
  estado de histórico, não um `0` que parece resultado ruim. Esta distinção é
  obrigatória em todo componente.
