# ADR-0004 — Language Radar tem rótulo defensivo

**Status:** aceito

## Contexto

A especificação inicial pedia um gráfico "Most tracked languages":

```
TypeScript  █████████████████
Python      ██████████████
Rust        █████████
```

Esse gráfico mede **quantos repos de cada linguagem foram escolhidos para a
lista**. Ou seja: mede a opinião de quem curou. Apresentado sem rótulo, lê como
dado de mercado — "TypeScript é a linguagem que mais cresce" — o que o dado não
sustenta.

Segundo problema: o campo `language` da GitHub API é **uma** linguagem,
decidida por contagem de bytes. Verificado: `oven-sh/bun` reporta hoje
**Rust**, apesar de ser conhecido como projeto Zig. Um repo poliglota aparece
sob um rótulo só, e esse rótulo muda com o tempo sem que nada tenha acontecido
no projeto.

## Decisão

1. `trackedCount` continua no gráfico, obrigatoriamente rotulado
   **"Languages in our tracked set (n=X)"**.
2. O destaque visual vai para **crescimento mediano por linguagem** — a métrica
   que de fato diz algo, porque não depende de quantos repos foram escolhidos.
3. **Mediana, não média:** um repo explodindo não sequestra a barra de uma
   linguagem inteira.
4. Linguagem aparece só com **≥ 3 repos** monitorados. Com 1 ou 2, mediana é
   anedota.
5. A limitação de linguagem única fica num tooltip, e por extenso em
   `/methodology`.

## Consequências

- O rótulo é mais verboso do que um designer gostaria. É o preço de o gráfico
  não mentir.
- Linguagens de nicho podem não aparecer. Correto: não há amostra.
- Quem quiser conclusão sobre o ecossistema tem que ler o rótulo primeiro —
  que é exatamente a intenção.

## Não faça

**Não troque o rótulo por "Most popular languages"** ou qualquer variação que
sugira dado de mercado. É a diferença entre um gráfico honesto e um enganoso.

Se algum dia o dado precisar suportar essa afirmação, o caminho é
`GET /repos/{o}/{r}/languages` (bytes por linguagem, +1 request/repo) sobre uma
amostra grande e escolhida sem viés — não é o que temos.
