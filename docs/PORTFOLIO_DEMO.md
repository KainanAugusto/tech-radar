# Demonstração histórica de leitura

Este modo exporta o frontend real como arquivos estáticos. Usa apenas DTOs públicos de evidências já persistidas: não coleta dados por visitante, não inicia API/worker, não instala infraestrutura e não altera a fórmula de scoring. A aplicação normal conserva seu backend e seus fluxos próprios.

## Capturar, revisar e exportar

1. Instale dependências pelo lockfile: `pnpm install --frozen-lockfile`.
2. Compile os packages e a API (não inicialize serviços nem execute migrations). Para o Tech Radar: `pnpm --filter @tech-radar/shared build && pnpm --filter @tech-radar/api build`. Para o Scout: `pnpm --filter @open-source-scout/api... build`.
3. Com `DATABASE_URL` de uma base **existente** no ambiente, execute `pnpm demo:capture /caminho/public-snapshot.json`. O comando força `default_transaction_read_only=on`, só invoca métodos de leitura e não chama provedores externos. Não imprima credenciais na linha de comando. A pasta de saída precisa existir. Uma base sem schema não é preparada automaticamente.
4. Revise o JSON público e guarde a versão da aplicação/lockfile junto do snapshot. Não forneça dumps, fixtures ou payloads brutos de provedores a este export.
5. Execute `pnpm demo:export --snapshot /caminho/public-snapshot.json --base-path /portfolio/tech-radar`.
6. Publique o conteúdo de `apps/web/out/` no prefixo escolhido. Preserve arquivos `.txt` do Next para navegação client e retorne 404 para assets ausentes. `basePath` é definido no build; mude-o reconstruindo o export.

O snapshot e os arquivos gerados em `.portfolio/` e `apps/web/public/` ficam fora do Git. O comando de export não acessa PostgreSQL nem APIs; fontes do Next são baixadas apenas no build e servidas localmente. No servidor estático, aplique CSP que permita scripts e estilos do Next (`self` e inline), `connect-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `X-Content-Type-Options: nosniff` e Referrer-Policy. Headers/rewrites de Next não são aplicados pelo modo export.

## Limites verificáveis

- Tech Radar: Explore usa URL como fonte de verdade para busca, linguagem, categoria, mínimo de stars, ordenação e paginação; Trending alterna janelas capturadas. Detalhes exibem todo o histórico capturado, explicitamente rotulado. BUILDING/PARTIAL, scores e componentes persistidos são preservados. O dashboard distingue dias UTC efetivamente coletados do intervalo de datas e da idade do cadastro.

A data de captura do arquivo não substitui a data em que cada fonte foi coletada. Não interprete resultado concluído, ausência de findings ou score alto como garantia de segurança atual. Evidência ausente mantém seu estado ausente e sua confiança; não vira sinal de valor zero. Para atualizar a demonstração, capture novamente dados reais já existentes e publique um novo artifact. Se ligar PostgreSQL temporariamente, devolva-o ao estado anterior ao terminar.
