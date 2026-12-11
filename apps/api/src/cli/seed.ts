import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { loadEnv } from '../config/env';
import { AppModule } from '../app.module';
import { GithubService } from '../github/github.service';
import { PrismaService } from '../prisma/prisma.service';
import { parseReposYaml } from '../repos-config/repos-yaml';
import { GithubGoneError, GithubNotFoundError } from '../github/github.errors';

/**
 * Aplica data/repos.yaml no banco. Idempotente: upsert por githubId. Rodar
 * duas vezes não duplica — só reafirma os valores atuais.
 *
 * Categoria SÓ vem do yaml, nunca da API (curadoria é humana — MODELO-DE-DADOS.md).
 * Todo o resto do Repository vem da API a cada seed, então rodar de novo
 * também resincroniza description/stars/language se mudaram.
 *
 * `console.*` aqui, não `Logger` do Nest: `createApplicationContext(...,
 * { logger: false })` desativa o Logger do Nest **no processo inteiro**
 * (é estático), então `new Logger(...).log(...)` some silenciosamente.
 */
async function main() {
  loadEnv();

  const yamlPath = resolve(process.cwd(), '../../data/repos.yaml');
  const entries = parseReposYaml(readFileSync(yamlPath, 'utf-8'));
  console.log(`${entries.length} entradas em data/repos.yaml`);

  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const github = app.get(GithubService);
  const prisma = app.get(PrismaService);

  let ok = 0;
  const failed: { repo: string; reason: string }[] = [];
  const renamed: { from: string; to: string }[] = [];

  for (const entry of entries) {
    try {
      const data = await github.getRepositoryByOwnerName(entry.owner, entry.name);
      const currentFullName = `${data.owner}/${data.name}`;
      if (currentFullName.toLowerCase() !== entry.repo.toLowerCase()) {
        renamed.push({ from: entry.repo, to: currentFullName });
      }

      await prisma.repository.upsert({
        where: { githubId: data.githubId },
        create: {
          githubId: data.githubId,
          owner: data.owner,
          name: data.name,
          description: data.description,
          url: data.url,
          homepage: data.homepage,
          language: data.language,
          categories: entry.categories,
          source: 'SEED',
          archived: data.archived,
          active: true,
          pushedAt: data.pushedAt ? new Date(data.pushedAt) : null,
          githubCreatedAt: data.githubCreatedAt ? new Date(data.githubCreatedAt) : null,
        },
        update: {
          owner: data.owner,
          name: data.name,
          description: data.description,
          url: data.url,
          homepage: data.homepage,
          language: data.language,
          categories: entry.categories,
          archived: data.archived,
          active: true,
          pushedAt: data.pushedAt ? new Date(data.pushedAt) : null,
          githubCreatedAt: data.githubCreatedAt ? new Date(data.githubCreatedAt) : null,
        },
      });

      ok++;
      // Cortesia com a API — nada no rate limit exige isto, mas não há
      // motivo para martelar 135 requests o mais rápido possível.
      await new Promise((r) => setTimeout(r, 100));
    } catch (err) {
      if (err instanceof GithubNotFoundError) {
        failed.push({ repo: entry.repo, reason: '404 — não existe mais nesse endereço' });
      } else if (err instanceof GithubGoneError) {
        failed.push({ repo: entry.repo, reason: '451 — indisponível por motivo legal' });
      } else {
        failed.push({ repo: entry.repo, reason: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  console.log(`OK: ${ok}/${entries.length}`);

  if (renamed.length > 0) {
    console.warn(`${renamed.length} entrada(s) resolveram para um nome diferente do yaml:`);
    for (const r of renamed) console.warn(`  ${r.from} -> ${r.to}`);
  }

  if (failed.length > 0) {
    console.error(`${failed.length} entrada(s) falharam:`);
    for (const f of failed) console.error(`  ${f.repo}: ${f.reason}`);
  }

  await app.close();
  process.exit(failed.length > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack ?? err.message : String(err));
  process.exit(1);
});
