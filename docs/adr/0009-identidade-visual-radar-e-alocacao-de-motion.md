# ADR-0009 — Identidade visual "radar instrumento" e alocação de motion

**Status:** aceito

## Contexto

`docs/DESIGN.md § 5` deixava paleta, tipografia e motion como `TODO`
explícito, com a nota de que a direção terminal/ASCII dos mockups originais
era "defensável, mas vale comprometer ou descartar de propósito". Também foi
pedido explicitamente: animações e "funcionalidades bonitas" coerentes com o
produto, e o uso de componentes premium de Skiper UI, React Bits, Origin Kit e
Three.js, além do shadcn/ui (mandatório).

Quatro ecossistemas de componente animado numa dashboard de ranking de dados é
exatamente o tipo de acúmulo que o escopo negativo do projeto (CLAUDE.md,
"sem over-engineering") existe para evitar. E dark-mode-com-um-acento é,
segundo a própria orientação de design usada aqui, um dos três clichês em que
UI gerada por IA cai por padrão — junto com fundo cream+serif e layout
jornal-com-hairlines. O risco era entregar "tema escuro genérico" com um verbo
a mais de bibliotecas por cima.

## Decisão

### Conceito: instrumento de radar, não "dev tool escura"

A identidade nasce de uma metáfora específica deste produto — um instrumento
que separa sinal de ruído — e não de "dashboard de desenvolvedor = tema
escuro". Paleta em fósforo âmbar sobre fundo azul-ardósia quase preto
(referência: console CRT de radar/osciloscópio, terminal Wang/DEC vintage),
deliberadamente **não** a dupla preto+verde-neon que já é o piso comum de
ferramenta de dev.

Tipografia em três papéis com significado, não só hierarquia visual:
Instrument Serif (display, editorial, usado com moderação), Public Sans
(corpo, narrado), IBM Plex Mono (todo número — medido). A troca mono↔serif
carrega a mesma distinção que `/methodology` já faz em prosa: fato bruto vs.
explicação.

Elemento de assinatura: uma cena de radar (anéis + varredura + blips) no hero
de `/`, renderizada com dado real — raio do blip é o percentil do
`growthScore`, não posição arbitrária. É o Growth Score (ADR-0007) tornado
visual, não decoração emprestada de outro domínio. Estado sem dado
(`historyQuality: BUILDING` total) mantém a cena rodando com legenda
"calibrating" — o estado vazio (`DESIGN.md § 3`) vira momento de marca em vez
de tela quebrada.

### Alocação de biblioteca — uma função por biblioteca, sem sobreposição

| Biblioteca | Função | Por que só ela faz isso |
|---|---|---|
| shadcn/ui | Primitivas estruturais | Mandatório; base de tudo |
| Skiper UI | Polimento sobre shadcn (stat tiles, hover de card) | Instala pelo próprio CLI do shadcn — zero atrito, zero dependência nova |
| React Bits | Contador, reveal de texto, fundo leve | Zero dependência adicionada; cobre o "efeito solto" que shadcn não tem |
| Origin Kit | **Fora por padrão** — só fallback de referência | Um quarto ecossistema de componente animado não tem função que as três primeiras não cubram |
| Motion | Toda transição disparada por estado do React | Já é o padrão de fato para animação declarativa em React |
| GSAP | Só o timeline contínuo da cena de radar | Sweep não nasce de mudança de estado — nasce de um clock próprio. Motion não cobre bem esse caso |
| Three.js + R3F/drei | Só a cena de radar do hero | Único lugar do produto onde 3D agrega — o resto é tabela densa, onde WebGL atrapalha |

Cada biblioteca tem exatamente um trabalho. Nenhuma duplica o trabalho de
outra — é o que torna a lista de sete bibliotecas defensável em vez de
acúmulo.

### Guarda de hierarquia

O percentual (`starsPct30`, nível terciário em `DESIGN.md § 1`) **nunca
recebe motion**. Score (primário) ganha a animação mais visível
(preenchimento de barra); delta absoluto (secundário) ganha count-up
discreto. Animação segue a mesma hierarquia que já governa tamanho de fonte e
posição — não a contradiz.

## Consequências

- `apps/web/package.json` ganha `motion`, `gsap`, `three` +
  `@react-three/fiber` + `@react-three/drei` + `@types/three` +
  `class-variance-authority` + `tailwindcss-animate`, versões confirmadas no
  registry do npm em 2026-08-17 (não a memória do modelo).
- Skiper UI tem tiers pagos ($129 lifetime / $549 com Figma). **Só os
  componentes free entram no projeto.** Comprar um tier é decisão do usuário,
  não algo executado nesta sessão.
- Light mode é adaptação honesta dos mesmos tokens via CSS custom properties,
  não um segundo desenho — dito explicitamente em vez de fingir paridade.
  Dark é a experiência primária porque a metáfora (fósforo no escuro) é
  inerentemente noturna.
- A cena de radar é o único WebGL do produto: Client Component isolado,
  `next/dynamic({ ssr: false })`, desligada em `prefers-reduced-motion`,
  trocada por SVG estático abaixo de 768px, pausada por `IntersectionObserver`
  fora da viewport.
- Nenhuma informação vive só dentro de animação — todo valor animado tem
  forma estática equivalente por trás.

## Alternativas rejeitadas

**Usar as quatro bibliotecas de componente igualmente.** Rejeitado no corpo
desta decisão — over-engineering direto, quatro linguagens visuais
competindo.

**Comprar Skiper UI Pro para acelerar.** Decisão de gasto que cabe ao usuário,
não a esta sessão. Os componentes free cobrem o que o MVP precisa.

**Manter dark-mode-com-acento genérico (verde ou azul sobre preto), sem
metáfora.** É o clichê que a própria orientação de design usada aqui nomeia
como piso comum de UI gerada por IA. Rejeitado por não ser específico a este
produto.

**Fazer o hero só com CSS/SVG, sem Three.js**, para eliminar o risco de
performance por completo. Consideração séria — mas o usuário pediu Three.js
explicitamente, e um único uso, bem isolado e com fallback, é diferente de
espalhar WebGL pelo produto. Mantido, escopo estreito.
