import { z } from 'zod';

/**
 * Validação de ambiente na borda do processo. Falha rápido e com mensagem
 * clara — o alternativo é um erro obscuro 10 camadas depois (ou pior,
 * corrupção silenciosa de dado, caso do TZ abaixo).
 */
const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatório'),

  /**
   * Sem token: 60 req/hora, insuficiente para 135 repos × 3 requests, e
   * paginação profunda de stargazers responde "Requires authentication"
   * (verificado — ver docs/COLETA-DE-DADOS.md). Falha no boot, não na
   * primeira chamada à API do GitHub.
   */
  GITHUB_TOKEN: z.string().min(1, 'GITHUB_TOKEN é obrigatório — ver .env.example'),

  API_PORT: z.coerce.number().int().positive().default(3001),

  COLLECT_CRON: z.string().optional(),
  DISCOVERY_CRON: z.string().optional(),
  GITHUB_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(15000),
  GITHUB_RATE_RESERVE: z.coerce.number().int().min(50).max(1000).default(100),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function loadEnv(): Env {
  if (cached) return cached;

  /**
   * Invariante TZ=UTC (docs/ARQUITETURA.md): em todo processo. Snapshot é chaveado por
   * data UTC — um processo em outro fuso grava a data errada de madrugada e
   * cria gap fantasma. Isto é lido pelo runtime ANTES do nosso código rodar,
   * então só podemos detectar e recusar continuar, não corrigir.
   */
  if (process.env.TZ !== 'UTC') {
    throw new Error(
      `TZ deve ser "UTC", recebido "${process.env.TZ ?? '(vazio)'}". ` +
        'Defina TZ=UTC no .env — ver docs/ARQUITETURA.md.',
    );
  }

  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configuração de ambiente inválida:\n${issues}`);
  }

  cached = parsed.data;
  return cached;
}
