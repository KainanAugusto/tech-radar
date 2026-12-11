import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { CATEGORIES } from '@tech-radar/shared';

const repoEntrySchema = z.object({
  repo: z.string().regex(/^[^/\s]+\/[^/\s]+$/, 'repo deve ser exatamente "owner/name"'),
  categories: z.array(z.enum(CATEGORIES)).min(1, 'ao menos 1 categoria'),
});

const repoConfigSchema = z.object({
  version: z.literal(1),
  repositories: z.array(repoEntrySchema),
});

export interface RepoConfigEntry {
  owner: string;
  name: string;
  /** `owner/name` como escrito no yaml — usado em log, não em coleta (MODELO-DE-DADOS.md, githubId). */
  repo: string;
  categories: (typeof CATEGORIES)[number][];
}

/**
 * Função pura: recebe o CONTEÚDO do yaml (string), não o caminho do arquivo
 * — testável com fixture literal, sem tocar disco. Quem lê o arquivo é o
 * chamador (src/cli/seed.ts).
 */
export function parseReposYaml(content: string): RepoConfigEntry[] {
  const raw: unknown = parseYaml(content);
  const parsed = repoConfigSchema.parse(raw);

  const seen = new Set<string>();
  const entries: RepoConfigEntry[] = [];

  for (const item of parsed.repositories) {
    const key = item.repo.toLowerCase();
    if (seen.has(key)) {
      throw new Error(`Entrada duplicada em repos.yaml: "${item.repo}"`);
    }
    seen.add(key);

    const [owner = '', name = ''] = item.repo.split('/');
    entries.push({ owner, name, repo: item.repo, categories: item.categories });
  }

  return entries;
}
