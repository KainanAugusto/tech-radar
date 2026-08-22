# ADR-0001 — `categories` como array de enum

**Status:** aceito

## Contexto

A especificação inicial modelava `category` como um campo `String` único em
`Repository`. Os próprios exemplos dela contradiziam isso:

```
hono     → Backend, Web
Next.js  → Frontend, Fullstack
```

Um repo tem N categorias. O campo único não cabe.

Restrições reais do domínio:
- São **10 valores fixos**, definidos por curadoria humana.
- Nunca viram dado de usuário: ninguém cria categoria pela UI.
- Não têm atributo próprio (sem descrição, sem ícone, sem ordem).
- O conjunto muda raramente, e quando muda é migration + revisão do `repos.yaml`.

## Decisão

Enum `Category` do Postgres + coluna array:

```prisma
categories Category[]
```

## Consequências

- Filtro por categoria é `{ categories: { has: 'BACKEND' } }`. Sem join.
- Tipado ponta a ponta: Prisma gera a união, `@tech-radar/shared` reexporta,
  o web ganha autocomplete.
- Valor inválido é erro de banco, não linha órfã.
- Adicionar categoria é migration de enum. Aceitável na frequência esperada.
- Preso ao Postgres (array de enum não é portável). Já estamos.

## Alternativas rejeitadas

**Tabela `Category` + join implícito m2m.** Duas tabelas e um join a mais para
representar 10 constantes. Ganharia significado se categoria tivesse atributos
próprios ou fosse editável por usuário — nenhum dos dois é verdade aqui, e o
roadmap não prevê que passe a ser.

**`String[]` livre.** Sem validação. Um `"backend"` minúsculo entra e some dos
filtros silenciosamente.

**Tabela de tags genérica.** Resolve um problema que não temos.
