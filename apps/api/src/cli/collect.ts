import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { loadEnv } from '../config/env';
import { AppModule } from '../app.module';
import { CollectorService } from '../collector/collector.service';

/**
 * `pnpm collect` ou `pnpm collect -- --dry-run` (docs/COLETA-DE-DADOS.md).
 *
 * `console.*` aqui, não `Logger` do Nest: `createApplicationContext(...,
 * { logger: false })` desativa o Logger do Nest **no processo inteiro**
 * (é estático), então `new Logger(...).log(...)` some silenciosamente —
 * o resumo da coleta e qualquer erro nunca apareceriam no cron real.
 */
async function main() {
  loadEnv();
  const dryRun = process.argv.includes('--dry-run');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const collector = app.get(CollectorService);

  const summary = await collector.collectDaily({ dryRun });
  console.log(JSON.stringify(summary, null, 2));

  await app.close();
  process.exit(summary.reposOk === 0 && summary.reposFailed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? (err.stack ?? err.message) : String(err));
  process.exit(1);
});
