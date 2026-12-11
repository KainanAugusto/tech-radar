# Design

Este arquivo tem duas metades, e a distinção importa:

- **§1–§4 — não negociável.** Vem dos dados reais. Ignorar essas regras produz
  uma tela que parece boa no mockup e quebra com o dado de verdade.
- **§5 em diante — identidade decidida.** Paleta, tipografia, motion e a
  alocação de biblioteca por biblioteca. Se algo aqui não agradar, é ajustável
  — mas é ponto de partida específico deste produto, não um placeholder.

UI e todo texto de interface em **inglês**. Docs e comentários em PT-BR.

---

## 1. A hierarquia numérica

O erro mais fácil de cometer aqui: construir a tela em cima do percentual de
crescimento.

**Crescimento real de projeto estabelecido é 1–5% ao mês.** Medido:
`honojs/hono` tem 31.695 stars; um mês muito bom são ~900 stars, ou 3%. Números
como `↑42% / 30 days` não acontecem acima de alguns milhares de stars.

Uma coluna de `+1,2%` `+0,8%` `+2,1%` `+3,0%` não tem contraste visual, não
tem hierarquia e não comunica nada. Portanto:

| Nível | O que | Por quê |
|---|---|---|
| **Primário** | `growthScore` 0–100 | Ranking percentil: ocupa a faixa inteira por construção. É o único número com spread garantido |
| **Secundário** | `starsDelta30` (`+912 stars`) | Concreto, legível, dá noção de escala real |
| **Terciário** | `starsPct30` (`+3.0%`) | Texto pequeno. Contexto, não manchete |

Percentual grande é um **selo raro**, não o padrão da tela. Se algum dia
aparecer um `+87%`, é um projeto pequeno explodindo e merece destaque — mas o
layout não pode depender disso existir.

**Nunca hardcode número de exemplo em componente.** Todo dado em dev vem do
banco real. Mockup com `48.2k` para um repo que tem `31.7k` foi exatamente o
que produziu a hierarquia errada na especificação original.

## 2. `null` não é zero

`null` significa **"ainda não há dados suficientes"**. Renderizar `0`, `0%` ou
uma barra vazia comunica "esse projeto não cresce" — que é falso e é o oposto
da verdade.

Todo componente que exibe score, delta ou percentual precisa de um terceiro
estado além de "tem valor" e "erro":

```
growthScore: 87    →  ████████████████░░░░  87
growthScore: null  →  history building · 3/7 days
```

(O gate de `BUILDING` é `daysTracked < 7` — ver § 3. `N/7 days` é o formato
real usado pela UI; um exemplo anterior aqui citava `12/30 days`, que não
batia com o próprio gate definido logo abaixo.)

## 3. Estado parcial é o estado de lançamento

Não é caso de borda. **No lançamento, a maioria dos repos vai estar em
`BUILDING` ou `PARTIAL`.** Construa esses estados primeiro, não por último.

| `historyQuality` | Dias | O que a UI mostra |
|---|---|---|
| `BUILDING` | < 7 | Sem score. Selo `history building · N/7 days` |
| `PARTIAL` | 7–29 | Score em janela de 7d, rotulado `7d`. Sem momentum |
| `FULL` | ≥ 30 | Score 30d + momentum |

Complementos obrigatórios:

- **Selo global "tracking since N days"** no dashboard, de `stats.trackingSinceDays`.
  Nos primeiros dias é o número mais honesto da tela e transforma uma
  limitação em transparência.
- **Trending e Hidden Gems podem voltar vazios.** Precisam de empty state real,
  com texto que explica *por que* está vazio.
- **Score parcial diz que é parcial.** `scoreComponents` traz quais componentes
  entraram — "based on star growth only" é obrigatório quando for o caso.

## 4. Regras dos gráficos

**Recharts só na página de detalhe.** Um Recharts por linha de tabela × 50
linhas trava. Sparkline em tabela é **SVG inline** — um `<path>`, sem
biblioteca.

**Trecho de backfill é visualmente distinto.** `history.hasBackfill === true`
significa que parte da série foi reconstruída de timestamps de stargazers, não
medida diariamente. Traço pontilhado, ou fundo levemente diferente, mais nota
de rodapé. Apresentar dado reconstruído como medido é desonesto.

**Não interpole sobre gap.** Dia sem snapshot não vem na resposta. Ligar os
pontos por cima do buraco inventa dado. Quebre a linha.

**Escala de eixo Y não começa em zero** em gráfico de stars: uma variação de 3%
num repo de 30k desaparece contra o zero. Comece perto do mínimo da janela.

**Rótulos que não podem mentir:**

| Onde | Rótulo obrigatório | Por quê |
|---|---|---|
| Language Radar | `Languages in our tracked set (n=X)` | Mede a curadoria, não o ecossistema |
| Contagem de issues | `Open issues + PRs` | `open_issues_count` inclui PRs |
| Contributors | `~345 contributors` (com til ou tooltip) | O GitHub só resolve ~500 e conta por e-mail |
| Growth Score | `Grows faster than X% of tracked projects` | O score é **relativo ao conjunto**, não absoluto |
| Janela | `+3.0% over 32 days` quando `actualDays` for 32 | Gap no cron muda a janela real |

A página `/methodology` é onde tudo isso é explicado por extenso. Ela existe
para o produto poder ser honesto sem poluir cada tela.

---

## 5. Identidade visual

### O conceito

Radar de verdade: instrumento de detecção de sinal em meio a ruído, num campo
escuro, com um traço que varre e faz sinais fracos piscarem. Isso não é um
tema decorativo por cima do produto — é literalmente o que o Growth Score faz
(separar sinal de crescimento do ruído de popularidade absoluta, ADR-0007). O
hero da home usa essa cena como visual principal, com dados reais (§5.4).

A referência concreta é o console de radar/osciloscópio CRT — fósforo âmbar
sobre vidro escuro, não a estética "hacker verde-sobre-preto" que já virou
piso genérico de ferramenta de dev. Âmbar também é a cor de terminal Wang/DEC
vintage, o que mantém a legibilidade da referência "terminal" dos mockups
originais sem cair no clichê mais óbvio.

**Por que não é só "dark mode com um acento"**: a escolha inteira nasce de uma
metáfora específica deste produto (instrumento de detecção), não de "dashboard
dev = tema escuro". O teste: se a mesma paleta serviria para qualquer SaaS
genérico, ela está errada. Âmbar-fósforo + anéis concêntricos + varredura não
serve para outra coisa.

### Cor

| Token | Dark (padrão) | Light | Uso |
|---|---|---|---|
| `--bg` | `#0A0E12` | `#EEF1F4` | Fundo. Nem preto puro nem cream — ambos são o default genérico que este projeto evita |
| `--surface` | `#12171D` | `#FFFFFF` | Painéis, linha de tabela em hover |
| `--border` | `#1F2731` | `#D8DEE6` | Hairline. Divisórias vêm de borda, nunca de sombra |
| `--text` | `#E8E6E1` | `#14181D` | Texto primário |
| `--text-muted` | `#8B92A0` | `#5B6472` | Labels, timestamps, texto secundário |
| `--signal-amber` | `#FFB454` | `#C97A1A` | **Crescimento/positivo.** Score bar, sweep, blip "quente" |
| `--signal-cyan` | `#67E8F9` | `#0891A8` | Momentum negativo (desacelerando), estado secundário |
| `--signal-danger` | `#F87171` | `#DC2626` | Raro: falha de coleta, erro. Nunca para dado normal |

Seis tokens nomeados + 1 de estado. **Dark é a experiência primária e
totalmente desenhada** — a metáfora (fósforo brilhando no escuro) é
inerentemente noturna. **Light é adaptação honesta dos mesmos tokens via CSS
custom properties**, não um segundo desenho — dito explicitamente aqui em vez
de fingir paridade que não existe.

Âmbar carrega o significado de "crescendo" em todo o produto: score bar,
delta positivo, o sweep do radar, o blip que pisca. Cyan é reservado para
"esfriando" (momentum negativo) — a única situação no domínio em que negativo
é uma leitura frequente e válida, não um erro (crescimento raramente é
negativo; momentum sim). Vermelho fica de fora do vocabulário de dados por
inteiro — existe só para "o sistema falhou", nunca para "o número é ruim".

### Tipografia

| Papel | Fonte | Onde | Por quê |
|---|---|---|---|
| Display | **Instrument Serif** | Headline do hero, títulos de seção, pull-quotes em `/methodology` | Editorial, com caráter, usado com moderação. O nome é uma coincidência feliz para um produto chamado "radar" — vale mencionar no rodapé como easter egg, não como piada forçada na UI |
| Corpo | **Public Sans** | Parágrafos, descrições, texto de `/methodology`, empty states | Grotesca limpa, mais distinta que a escolha óbvia (Inter), sem sacrificar legibilidade |
| Dado | **IBM Plex Mono** | **Todo número**, `owner/name`, timestamps, badges | Herança "terminal IBM" apoia a metáfora de instrumento. Tabular figures nativas |

A distinção de papel carrega significado: **mono = medido, corpo = narrado**.
Quando o texto está relatando um fato bruto (uma contagem, uma data, um
score), está em mono. Quando está explicando ou contextualizando (por que o
score é assim, o que os dados não dizem), está em Public Sans. Essa troca de
registro reforça, tipograficamente, a mesma honestidade que `/methodology`
carrega em prosa.

Regra que já valia e continua valendo: **todo número em mono, com
`font-variant-numeric: tabular-nums`**. Coluna de números que dança na
horizontal a cada linha é ilegível numa tabela de ranking, e este produto é
quase todo tabela de ranking.

### Layout, forma e elevação

- **Densidade de instrumento, não cartão-de-SaaS.** Divisórias são hairline
  (`--border`), nunca sombra. Um painel "flutuando" com drop-shadow é o
  visual genérico que este produto evita — aqui, seções se separam por linha,
  como um schematic.
- **Raio quase zero** (2px) em painéis e tabelas — mantém a leitura
  "instrumento", não "app consumer". **Raio maior** (6px, pill) só em
  badges/tags (`HistoryBadge`, categorias) — aí a forma de pílula é o que
  sinaliza "isto é uma etiqueta", uma exceção deliberada, não inconsistência.
- **Sem elevação por sombra em nenhum lugar.** Hover de linha/card muda
  `border-color` para o acento e clareia o `--surface` ligeiramente. É mais
  barato, mais consistente com a metáfora, e evita o "card genérico" que a
  skill de design aponta como piso comum de UI gerada por IA.
- **Faixa de instrumento persistente no topo**: uma linha fina, em mono,
  mostrando `135 tracked · 18d history · last sweep 3m ago` — não é
  decoração, é o mesmo dado de `GET /api/stats` (§3), só sempre visível. Volta
  o produto "vivo" em vez de estático.
- **Marcadores numerados (`01 02 03`)** continuam nas tabelas de ranking —
  aqui são justificados: a ordem *é* a informação (posição no ranking), não
  decoração. Não usar esse padrão em nada que não seja sequência real.

### O elemento de assinatura — a cena de radar

Um único momento memorável, no hero de `/` (e reduzido, como motivo de fundo,
em `/methodology`): anéis concêntricos, uma linha de varredura girando devagar
(6–10s por volta, nunca rápida/chamativa), e blips posicionados por **dado
real**:

```
raio do blip     = percentil inverso do growthScore (mais forte = mais perto do centro)
tamanho/brilho    = growthScore
ângulo            = hash do repositoryId (dispersão visual, sem significado próprio)
"ping"            = pulso de brilho quando a varredura cruza o blip
```

Isso não é enfeite: é o Growth Score renderizado como o instrumento que ele
já é. Sem dado (`historyQuality: BUILDING` em todo o conjunto, ou coleta
zerada), a cena continua — anéis e varredura seguem rodando — com a legenda
*"Calibrating — no signal yet. Check back once the radar has tracked a few
days of history."* Transforma o estado vazio (§3) num momento de marca em vez
de tela quebrada.

Implementação em §7.4. Só este elemento usa Three.js — o resto do produto é
2D disciplinado.

## 6. Motion language

**Um momento orquestrado vale mais que efeitos espalhados.** A varredura do
radar é esse momento. Tudo o resto é funcional e reage a dado real — nunca
decoração por decoração.

### O que anima

| O quê | Gatilho | Reforça |
|---|---|---|
| Sweep + ping do radar | Ambiente, contínuo | O elemento de assinatura (§5.4) |
| Preenchimento da `ScoreBar` | Mount / atualização de valor | Score é o número **primário** — ganha o motion mais visível |
| Count-up do delta (`+912`) | Mount | Delta é **secundário** — ganha motion mais discreto que o score |
| Path-draw do `Sparkline` | Mount | Já é SVG inline (§4) — o desenho é grátis |
| Reordenação de lista (Trending) | Nova coleta muda o ranking | Mostra *quem* subiu/desceu — funcional, não estético |
| Hover de linha/card | Interação | Micro-feedback, `border-color` + leve clareamento — nunca sombra |

### O que não anima — e por quê

- **O percentual (`+3.0%`) nunca ganha motion.** É o nível **terciário** da
  hierarquia (§1). Animá-lo (count-up, pulso, o que for) contradiz a própria
  razão de ele ser pequeno e quieto — motion é peso visual, e o percentual não
  pode pesar.
- **Sem fade-in genérico por scroll em cada seção.** É o efeito mais comum em
  landing pages geradas por IA hoje, e não carrega nenhum significado aqui —
  cada seção do dashboard já é densa e útil no primeiro frame.
  Explicitamente rejeitado, não esquecido.
- **Sem confete, sem wipe de transição de página, sem parallax decorativo.**
  Nenhum reforça um número ou uma decisão de produto.

### Guardas obrigatórias

- `prefers-reduced-motion: reduce` → desliga toda animação ambiente
  (sweep vira anéis estáticos) e reduz as funcionais ao mínimo (sem
  count-up; valor aparece direto).
- Nenhuma informação existe **só** dentro de uma animação. `historyQuality`,
  `scoreComponents` etc. sempre têm uma forma estática equivalente (o texto,
  o número final) — motion ilustra, não substitui.
- Duração curta para motion funcional (150–400ms). O sweep ambiente é a
  única animação de ciclo longo do produto.

## 7. Bibliotecas premium — o que vem de onde

**shadcn/ui é a base obrigatória.** Todo o resto é polimento sobre essa base,
escolhido para não empilhar ecossistemas visuais incoerentes — cada biblioteca
tem um trabalho, e nenhum trabalho se repete em duas bibliotecas.

| Biblioteca | Papel neste produto | Custo | Instalação |
|---|---|---|---|
| **shadcn/ui** | Primitivas estruturais: `Table`, `Dialog`, `Tooltip`, `Badge`, `Command` (busca do Explore), `Select`, `Tabs` (7d/30d), `Skeleton` | Grátis, MIT | CLI copia o source para o repo |
| **Skiper UI** | Polimento *sobre* shadcn nos poucos lugares "de vitrine": stat tiles animados do dashboard, hover de `RepoCard` | **Só componentes free.** Pro é $129 (lifetime) / $549 (+ Figma) — pagamento é decisão sua, não uso nada pago sem confirmar | `npx shadcn add @skiper-ui/skiperNN` — plugra direto no shadcn, zero dependência extra |
| **React Bits** | Contador numérico (stat tiles, delta), reveal de texto do hero, fundo animado leve (fallback de reduced-motion) | Free/MIT (core). Pro tier existe, não necessário aqui | CLI (shadcn/jsrepo) ou copy-paste. Zero dependência nova |
| **Origin Kit** | **Não entra por padrão.** Referência de fallback só se um componente específico não existir em shadcn/Skiper/React Bits | Grátis | — |
| **Motion** (ex-Framer Motion) | Toda transição React orientada a estado: preenchimento de barra, count-up, reordenação de lista, hover | Grátis, MIT (core) | `pnpm add motion` |
| **GSAP** | Só a cena do radar: timeline de rotação + ping. 100% grátis desde abr/2025 (Webflow), inclusive plugins que eram pagos | Grátis | `pnpm add gsap` |
| **Three.js** via `@react-three/fiber` + `@react-three/drei` | Só a cena de radar do hero (§5.4) | Grátis, MIT | `pnpm add three @react-three/fiber @react-three/drei` |

### Por que Origin Kit fica de fora por padrão

Quatro ecossistemas de componente animado (Skiper + React Bits + Origin Kit +
uma quarta coisa) numa dashboard de ranking é o oposto de "sem
over-engineering" (ver docs/ROADMAP.md, Fora de escopo). Skiper cobre o polimento shadcn-nativo; React
Bits cobre o efeito solto (contador, texto, fundo). Entre os dois, a
superfície de necessidade do produto está coberta. Origin Kit some da lista
por padrão — mantido como nota, não como dependência.

### Por que Three.js só na cena do radar

Boldness gasta num lugar só. Um app de tabela densa de dados **não** deve ter
WebGL em linha de tabela, filtro ou card — perf e legibilidade perdem. A cena
inteira é:

- Um **Client Component** isolado, importado via `next/dynamic({ ssr: false })`
  — nunca bloqueia o RSC/SSR do dado real.
- Desligada sob `prefers-reduced-motion` (vira SVG estático de anéis).
- Substituída por versão CSS/SVG estática abaixo de ~768px — 3D em mobile
  custa bateria sem ganho perceptível numa tela pequena.
- Pausada via `IntersectionObserver` quando a cena sai da viewport (rolar
  para Trending não deveria manter o WebGL rodando escondido).

### GSAP vs. Motion — por que os dois, sem sobreposição

**Motion** cobre transição disparada por estado do React (dado mudou → UI
reage): preenchimento de score, count-up, reordenação. **GSAP** cobre a
única animação de timeline/loop contínuo do produto: o sweep do radar,
que não nasce de uma mudança de estado do React, e sim de um clock próprio.
Cada biblioteca faz o trabalho para o qual foi desenhada; nenhuma faz o
trabalho da outra em paralelo.

## 8. Responsivo

Breakpoints: **375** (mobile), **768** (tablet), **1440** (desktop).

O problema real é a tabela densa. `#`, nome, linguagem, stars, delta, score,
sparkline não cabem em 375px.

**Decidido: opção (a), colapso em linha de duas alturas.** Implementado em
`RepoRow` (`apps/web/src/components/data/repo-row.tsx`) — abaixo de 768px,
language/stars/delta colapsam numa segunda linha muda; acima, cada um vira
coluna própria via CSS Grid (`grid-cols-[...] grid-rows-2` → `md:grid-rows-1`).
Aplicado em toda tabela do produto (home, Trending, Explore) porque
`RepoRow` é o único componente de linha — não existe uma segunda
implementação para divergir.

```
┌──────────────────────────────┐
│ 01  hono                  87 │
│     TypeScript · 31.7k · +912│
└──────────────────────────────┘
```

A opção (b) (scroll horizontal com primeira coluna fixa) foi descartada: esconde
dado atrás de gesto, e o produto já rejeita scroll horizontal como padrão de
interação (abaixo). Não use scroll horizontal na página inteira. Se algo
precisa transbordar, o container transborda, nunca o `body`.

## 9. Inventário de componentes

Cada um precisa tratar **todos** os estados listados. Coluna "Motion" diz o
que se anima — em branco significa sem animação própria além do hover padrão.

| Componente | Estados obrigatórios | Motion |
|---|---|---|
| `ScoreBar` | valor · `null` (history building) · parcial (com nota de componentes) | Preenchimento anima (Motion) |
| `GrowthDelta` | positivo · zero · negativo · `null` | Count-up no valor absoluto. **Percentual nunca anima** (§6) |
| `RepoRow` | normal · arquivado · descoberto sem categoria · 375px colapsado | Reordena com layout animation quando o rank muda |
| `RepoCard` (gems) | normal · score parcial | Hover: borda + clareamento (Skiper) |
| `Sparkline` | ≥2 pontos · 1 ponto · 0 pontos · com gap | Path-draw no mount |
| `HistoryChart` | só LIVE · misto LIVE+BACKFILL · com gap · janela sem dado | — |
| `LanguageBar` | com mediana · sem mediana (< 3 repos, não renderiza) | — |
| `EmptyState` | Trending vazio · Gems vazio · busca sem resultado | — |
| `HistoryBadge` | BUILDING · PARTIAL · FULL | — |
| `RadarScene` (novo) | com blips · `BUILDING` total ("calibrating") · reduced-motion · < 768px · fora da viewport | Sweep + ping contínuos (GSAP); é a própria animação |
| `StatCounter` (novo) | valor · `null` | Count-up (React Bits) |
| `MethodologyToc` (novo) | seção ativa conforme rolagem | Scroll-spy funcional via `IntersectionObserver` — nunca fade-in, só destaque de navegação (§6) |
| `.scroll-progress` (novo, CSS puro) | `/methodology` apenas | Barra de progresso de leitura via `animation-timeline: scroll()` nativo — sem JS, degrada pra traço estático sem suporte |

## 10. Páginas

| Rota | Conteúdo |
|---|---|
| `/` | `RadarScene` no hero + stats · selo tracking-since · Trending top 5 · Hidden Gems · Languages |
| `/trending` | Tabela densa + sparkline · toggle de janela 7d/30d |
| `/languages` | Tracked set (rotulado) + crescimento mediano |
| `/explore` | Busca + filtros + tabela paginada. Filtros em `searchParams` |
| `/repo/[owner]/[name]` | Detalhe · breakdown de `scoreComponents` · gráfico |
| `/methodology` | Como o score funciona e o que os dados **não** dizem · `RadarScene` reduzida como fundo |

`/methodology` não é enfeite: é o que separa este projeto de mais um consumidor
da API do GitHub. Conteúdo sai direto de
[REGRAS-DE-NEGOCIO.md](REGRAS-DE-NEGOCIO.md).

Filtros do Explore vivem em `searchParams`, não em `useState` — server-rendered,
URL compartilhável, funciona com back/forward do browser.
